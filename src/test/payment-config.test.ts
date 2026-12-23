import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getPaymentGatewayConfig,
  getPaymentGatewaysStatus,
  getProviderConfig,
  setRuntimePaymentProviderOverride,
  validateGatewayBaseUrl,
} from "@/lib/payment-config";
import {
  clearLiberPayStateForTests,
  extractLiberPayErrorDetails,
  getLiberPayDiagnostics,
  getTrackedLiberPayStatus,
  inspectLiberPayDepositResponse,
  isValidPixEmvCode,
  liberPayAuthHeaders,
  liberPayHeaders,
  liberPayPixBody,
  liberPayStatusUrl,
  mapLiberPayWebhookEventToStatus,
  parseLiberPayPixResponse,
  parseLiberPayStatusResponse,
  recordLiberPayWebhookDelivery,
  registerLiberPayTransaction,
  sanitizeDiagnosticText,
  shouldApplyLiberPayStatusTransition,
  verifyLiberPayWebhookSignature,
} from "@/lib/liberpay";
import { clearPaidSideEffectsCacheForTests, handlePaymentRouter } from "@/lib/payment-router";
import type { ChargeInput, PricedOrder } from "@/lib/vizzionpay";

function signLiberPayBody(rawBody: string, secret: string, ts?: string) {
  const payload = ts ? `${ts}.${rawBody}` : rawBody;
  const sig = createHmac("sha256", secret).update(payload).digest("hex");
  return `sha256=${sig}`;
}

const VALID_CHECKOUT_PAYLOAD = {
  method: "pix",
  shippingMethod: "correios-gratis",
  items: [{ id: "lacre-leite", qty: 1 }],
  customer: {
    name: "Maria Teste",
    email: "cliente@exemplo.com",
    document: "52998224725",
    phone: "11999998888",
  },
  address: {
    zipcode: "01310100",
    street: "Av. Paulista",
    number: "1000",
    complement: "",
    district: "Bela Vista",
    city: "São Paulo",
    state: "SP",
  },
};

describe("payment-config", () => {
  afterEach(() => {
    setRuntimePaymentProviderOverride(null);
  });

  it("returns null when no LiberPay credentials are configured", () => {
    expect(getPaymentGatewayConfig({})).toBeNull();
  });

  it("selects LiberPay exclusively and keeps VizzionPay, vtxpag, SyncPay, and HideFy disabled", () => {
    const lpEnv = {
      LIBERPAY_CLIENT_ID: "test_client_id",
      LIBERPAY_CLIENT_SECRET: "test_client_secret",
      LIBERPAY_WEBHOOK_SECRET: "whsec_lp_123",
    };
    const expectedLp = {
      provider: "liberpay",
      clientId: "test_client_id",
      clientSecret: "test_client_secret",
      apiBaseUrl: "https://api.liberpay.pro",
      pixCreatePath: "/payments/deposit",
      statusPathTemplate: "/payments/transactions/{id}/status?type=deposit",
      authMode: "bearer",
      webhookSecret: "whsec_lp_123",
    };
    expect(getPaymentGatewayConfig(lpEnv)).toEqual(expectedLp);
    expect(getProviderConfig("liberpay", lpEnv)).toEqual(expectedLp);

    const legacyEnv = {
      PAYMENT_PROVIDER: "vtxpag",
      FLUXA_API_KEY: "sk_live_vtxpag_old",
      VIZZIONPAY_PUBLIC_KEY: "vizz_pub",
      VIZZIONPAY_SECRET_KEY: "vizz_sec",
      SYNCPAY_CLIENT_ID: "sp_id",
      SYNCPAY_CLIENT_SECRET: "sp_sec",
      HIDEFY_API_KEY: "sk_live_hidefy",
    };
    // Without LiberPay credentials, must return null — never fall back to legacy providers
    expect(getPaymentGatewayConfig(legacyEnv)).toBeNull();
    expect(getPaymentGatewayConfig(legacyEnv, { overrideProvider: "vtxpag" })).toBeNull();
    expect(getPaymentGatewayConfig(legacyEnv, { overrideProvider: "vizzionpay" })).toBeNull();

    // With LiberPay + legacy env vars present, always resolves to LiberPay
    const mixed = { ...legacyEnv, ...lpEnv };
    expect(getPaymentGatewayConfig(mixed, { overrideProvider: "vtxpag" })?.provider).toBe("liberpay");
    expect(getProviderConfig("vizzionpay", legacyEnv)).toEqual({
      provider: "vizzionpay",
      publicKey: "vizz_pub",
      secretKey: "vizz_sec",
    });
  });

  it("validates allowed HTTPS LiberPay base URLs and blocks unsafe URLs", () => {
    expect(validateGatewayBaseUrl("https://api.liberpay.pro/")).toBe("https://api.liberpay.pro");
    expect(validateGatewayBaseUrl("https://app.liberpay.pro/api")).toBe("https://app.liberpay.pro/api");
    expect(validateGatewayBaseUrl("https://api.liberpay.com.br/")).toBe("https://api.liberpay.com.br");

    expect(() => validateGatewayBaseUrl("http://api.liberpay.pro")).toThrow();
    expect(() => validateGatewayBaseUrl("https://localhost:3000")).toThrow();
    expect(() => validateGatewayBaseUrl("https://127.0.0.1")).toThrow();
    expect(() => validateGatewayBaseUrl("https://169.254.169.254/latest")).toThrow();
    expect(() => validateGatewayBaseUrl("https://10.0.0.1")).toThrow();
    expect(() => validateGatewayBaseUrl("https://evil.example.com")).toThrow();
  });

  it("reports LiberPay as sole active gateway in status and never leaks secrets", () => {
    const dualEnv = {
      LIBERPAY_CLIENT_ID: "lp_client_sensitive_123",
      LIBERPAY_CLIENT_SECRET: "lp_sk_super_secret_456",
      LIBERPAY_WEBHOOK_SECRET: "lp_whsec_super_secret_999",
      FLUXA_API_KEY: "sk_vtxpag_sensitive_111",
      VIZZIONPAY_PUBLIC_KEY: "vizz_pub_sensitive_789",
      VIZZIONPAY_SECRET_KEY: "vizz_sec_super_secret_000",
    };

    const status = getPaymentGatewaysStatus(dualEnv, "vtxpag");
    expect(status.activeProvider).toBe("liberpay");
    expect(status.selectionSource).toBe("auto");
    expect(status.providers.liberpay.configured).toBe(true);
    expect(status.providers.liberpay.webhookSecretConfigured).toBe(true);
    expect(status.providers.vtxpag.configured).toBe(false);
    expect(status.providers.vizzionpay.configured).toBe(false);
    expect(status.providers.syncpay.configured).toBe(false);
    expect(status.providers.hidefy.configured).toBe(false);

    const serialized = JSON.stringify(status);
    expect(serialized).not.toContain("lp_client_sensitive_123");
    expect(serialized).not.toContain("lp_sk_super_secret_456");
    expect(serialized).not.toContain("lp_whsec_super_secret_999");
    expect(serialized).not.toContain("sk_vtxpag_sensitive_111");
    expect(serialized).not.toContain("vizz_pub_sensitive_789");
    expect(serialized).not.toContain("vizz_sec_super_secret_000");
  });

  it("rejects path traversal or protocol injection in configured paths", () => {
    expect(() =>
      getProviderConfig("liberpay", {
        LIBERPAY_CLIENT_ID: "id",
        LIBERPAY_CLIENT_SECRET: "sec",
        LIBERPAY_PIX_PATH: "/payments/../secret",
      }),
    ).toThrow();
    expect(() =>
      getProviderConfig("liberpay", {
        LIBERPAY_CLIENT_ID: "id",
        LIBERPAY_CLIENT_SECRET: "sec",
        LIBERPAY_PIX_PATH: "https://evil.example.com/pay",
      }),
    ).toThrow();
  });
});

describe("liberpay adapter", () => {
  beforeEach(() => {
    clearLiberPayStateForTests();
  });

  it("builds Bearer, Basic, public/secret header, and client-id/secret auth headers", () => {
    const bearer = liberPayHeaders({ clientId: "user_1", clientSecret: "sec_1", authMode: "bearer" });
    expect(bearer).toEqual({ Authorization: "Bearer sec_1" });

    const basic = liberPayHeaders({ clientId: "user_1", clientSecret: "sec_1", authMode: "basic" });
    expect(basic["Authorization"]).toBe(`Basic ${Buffer.from("user_1:sec_1", "utf8").toString("base64")}`);

    const pubSec = liberPayHeaders({ clientId: "user_1", clientSecret: "sec_1", authMode: "headers" });
    expect(pubSec).toEqual({ "x-public-key": "user_1", "x-secret-key": "sec_1" });

    const clientHdrs = liberPayHeaders({ clientId: "user_1", clientSecret: "sec_1", authMode: "client-headers" });
    expect(clientHdrs).toEqual({ "x-client-id": "user_1", "x-client-secret": "sec_1" });
  });

  it("builds the official POST /payments/deposit Pix body from server-priced order", () => {
    const order: PricedOrder = {
      products: [{ code: "lacre-leite", name: "Lacrê Ao Leite 250g", unit_price: 3589, quantity: 2 }],
      totals: { products: 7178, shipping: 0, discount: 0, total: 7178, currency: "BRL" },
    };
    const input: ChargeInput = {
      customer: {
        name: "Maria Silva",
        email: "maria@example.com",
        document: "123.456.789-01",
        phone: "(11) 99999-8888",
      },
      address: {
        zipcode: "01310-100",
        street: "Av. Paulista",
        number: "1000",
        complement: "Apto 42",
        district: "Bela Vista",
        city: "São Paulo",
        state: "sp",
      },
      tracking: { utm_source: "tiktok", ignored_key: "nope" },
    };

    const body = liberPayPixBody(order, input, "PS12345", "https://loja.lacre.com.br");
    expect(body).toEqual({
      amount: 71.78,
      external_id: "PS12345",
      payment_method: "pix",
      payer: {
        name: "Maria Silva",
        document: "12345678901",
        email: "maria@example.com",
        phone: "11999998888",
      },
      metadata: {
        provider: "Lacre",
        user_email: "maria@example.com",
        order_id: "PS12345",
        checkout_url: "https://loja.lacre.com.br/checkout",
        shop_url: "https://loja.lacre.com.br",
        utm_source: "tiktok",
      },
    });
  });

  it("parses official LiberPay 201 Created qrCodeResponse and rejects Failed or non-EMV payloads", () => {
    const validEmv =
      "00020126870014br.gov.bcb.pix2565pix.liberpay.pro/qr/v2/d92411404bd04e77bf925204000053039865802BR5910LACRE6009SAO PAULO62070503***6304ABCD";
    expect(isValidPixEmvCode(validEmv)).toBe(true);
    expect(isValidPixEmvCode("not-a-pix-code")).toBe(false);
    expect(isValidPixEmvCode("https://evil.example.com")).toBe(false);

    expect(
      parseLiberPayPixResponse({
        message: "Deposit created successfully.",
        qrCodeResponse: {
          transactionId: "d9241140-4bd0-4e77-bf92-189c5f815450",
          status: "pending",
          qrcode: validEmv,
          amount: 150,
        },
      }),
    ).toEqual({
      transactionId: "d9241140-4bd0-4e77-bf92-189c5f815450",
      pixCode: validEmv,
      status: "PENDING",
      expiresAt: null,
    });

    // Missing QR code or Failed acquirer status MUST return null and never be treated as pending
    expect(parseLiberPayPixResponse({ id: "tx_missing_code" })).toBeNull();
    expect(
      parseLiberPayPixResponse({
        message: "Deposit created successfully.",
        qrCodeResponse: {
          transactionId: "tx_failed_n2",
          status: "failed",
          qrcode: validEmv,
        },
      }),
    ).toBeNull();

    const failedInsp = inspectLiberPayDepositResponse(201, {
      message: "Deposit created successfully.",
      qrCodeResponse: {
        transactionId: "tx_failed_n2",
        status: "failed",
        acquirerError: "Adquirente N2 indisponivel para a conta",
        qrcode: "",
      },
    });
    expect(failedInsp.ok).toBe(false);
    if (!failedInsp.ok) {
      expect(failedInsp.reason).toBe("acquirer_failed");
      expect(failedInsp.transactionId).toBe("tx_failed_n2");
      expect(failedInsp.acquirerMessage).toContain("Adquirente N2");
      // Must NOT leak misleading "Deposit created successfully."
      expect(failedInsp.errorMessage).not.toContain("Deposit created successfully");
    }

    const details = extractLiberPayErrorDetails({
      message: "Deposit created successfully.",
      qrCodeResponse: { status: "failed", providerError: "CPF irregular no adquirente" },
    });
    expect(details.acquirerMessage).toBe("CPF irregular no adquirente");

    // Diagnostic sanitizer redacts PII and secrets
    const safe = sanitizeDiagnosticText("Erro para ana@exemplo.com CPF 529.982.247-25 Bearer eyJhbGciOiJIUzI1NiJ9.abc");
    expect(safe).not.toContain("ana@exemplo.com");
    expect(safe).not.toContain("529.982.247-25");
    expect(safe).not.toContain("eyJhbGciOiJIUzI1NiJ9");
  });

  it("builds safe URL-encoded status URLs", () => {
    const cfg = getProviderConfig("liberpay", {
      LIBERPAY_CLIENT_ID: "id",
      LIBERPAY_CLIENT_SECRET: "sec",
    });
    if (!cfg || cfg.provider !== "liberpay") throw new Error("expected liberpay");
    expect(liberPayStatusUrl(cfg, "d9241140-4bd0-4e77-bf92-189c5f815450")).toBe(
      "https://api.liberpay.pro/payments/transactions/d9241140-4bd0-4e77-bf92-189c5f815450/status?type=deposit",
    );
  });

  it("normalizes LiberPay status responses, webhook signatures, monotonic transitions, and delivery idempotency", async () => {
    expect(parseLiberPayStatusResponse({ qrCodeResponse: { status: "paid" } })).toBe("PAID");
    expect(parseLiberPayStatusResponse({ data: { status: "approved" } })).toBe("PAID");
    expect(parseLiberPayStatusResponse({ transaction: { status: "waiting_payment" } })).toBe("PENDING");
    expect(parseLiberPayStatusResponse({ status: "expired" })).toBe("CANCELLED");
    expect(parseLiberPayStatusResponse({ status: "refused" })).toBe("FAILED");
    expect(parseLiberPayStatusResponse(null)).toBe("PENDING");

    expect(mapLiberPayWebhookEventToStatus("payment.paid")).toBe("PAID");
    expect(mapLiberPayWebhookEventToStatus("payment.cancelled")).toBe("CANCELLED");
    expect(mapLiberPayWebhookEventToStatus("payment.failed")).toBe("FAILED");
    expect(mapLiberPayWebhookEventToStatus("payment.created")).toBe("PENDING");

    expect(shouldApplyLiberPayStatusTransition("PENDING", "PAID", "payment.paid")).toBe(true);
    expect(shouldApplyLiberPayStatusTransition("PAID", "PENDING", "payment.created")).toBe(false);
    expect(shouldApplyLiberPayStatusTransition("PAID", "FAILED", "payment.refunded")).toBe(true);

    const secret = "whsec_lp_test_secret";
    const rawBody = JSON.stringify({ event: "payment.paid", id: "tx-1" });
    const nowMs = 1_787_059_500_000;
    const ts = String(Math.floor(nowMs / 1000) - 10);
    expect(
      verifyLiberPayWebhookSignature(signLiberPayBody(rawBody, secret), null, rawBody, secret, 300, nowMs),
    ).toBe(true);
    expect(
      verifyLiberPayWebhookSignature(signLiberPayBody(rawBody, secret, ts), ts, rawBody, secret, 300, nowMs),
    ).toBe(true);
    expect(
      verifyLiberPayWebhookSignature(signLiberPayBody(rawBody, "wrong"), null, rawBody, secret, 300, nowMs),
    ).toBe(false);
    const expiredTs = String(Math.floor(nowMs / 1000) - 600);
    expect(
      verifyLiberPayWebhookSignature(
        signLiberPayBody(rawBody, secret, expiredTs),
        expiredTs,
        rawBody,
        secret,
        300,
        nowMs,
      ),
    ).toBe(false);

    // Unknown transactions are ignored by webhook recording
    expect(recordLiberPayWebhookDelivery("deliv-unknown", "unknown-tx-id", "PAID")).toEqual({
      duplicate: false,
      updated: false,
    });

    // Known transactions update cleanly and deduplicate repeated delivery IDs
    const txId = "d9241140-4bd0-4e77-bf92-189c5f815450";
    registerLiberPayTransaction(txId, "PENDING");
    expect(getTrackedLiberPayStatus(txId)).toBe("PENDING");

    expect(recordLiberPayWebhookDelivery("deliv-001", txId, "PAID")).toEqual({
      duplicate: false,
      updated: true,
    });
    expect(getTrackedLiberPayStatus(txId)).toBe("PAID");

    expect(recordLiberPayWebhookDelivery("deliv-001", txId, "FAILED")).toEqual({
      duplicate: true,
      updated: false,
    });
    expect(getTrackedLiberPayStatus(txId)).toBe("PAID");
  });

  it("exchanges client credentials for a token before calling LiberPay (bearer mode)", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ token: "tok_abc", expires_in: "10m", token_type: "Bearer" }), { status: 200 }));
    const headers = await liberPayAuthHeaders(
      { clientId: "cid", clientSecret: "lp_sk_x", authMode: "bearer", apiBaseUrl: "https://api.liberpay.pro" },
      fetchMock as unknown as typeof fetch,
    );
    expect(headers).toEqual({ Authorization: "Bearer tok_abc" });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.liberpay.pro/auth/token");
    expect(JSON.parse((init as RequestInit).body as string)).toEqual({ client_id: "cid", client_secret: "lp_sk_x" });
  });

  it("throws with the HTTP status when LiberPay refuses the credentials", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ error: "Credenciais invalidas" }), { status: 401 }));
    await expect(
      liberPayAuthHeaders(
        { clientId: "cid", clientSecret: "bad", authMode: "bearer", apiBaseUrl: "https://api.liberpay.pro" },
        fetchMock as unknown as typeof fetch,
      ),
    ).rejects.toMatchObject({ status: 401, apiMessage: "Credenciais invalidas" });
  });

  it("sends traffic through the fixed-IP relay when LIBERPAY_PROXY_URL and secret are set", async () => {
    const cfg = getProviderConfig("liberpay", {
      LIBERPAY_CLIENT_ID: "cid",
      LIBERPAY_CLIENT_SECRET: "sec",
      LIBERPAY_PROXY_URL: "https://pix.lacre.shop/",
      LIBERPAY_PROXY_SECRET: "relay-secret",
    });
    if (!cfg || cfg.provider !== "liberpay") throw new Error("expected liberpay");
    expect(cfg.apiBaseUrl).toBe("https://pix.lacre.shop");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ token: "tok" }), { status: 200 }));
    const headers = await liberPayAuthHeaders(cfg, fetchMock as unknown as typeof fetch);
    expect(headers).toEqual({ Authorization: "Bearer tok", "x-proxy-secret": "relay-secret" });
    expect(fetchMock.mock.calls[0]![0]).toBe("https://pix.lacre.shop/auth/token");
    expect(() =>
      getProviderConfig("liberpay", {
        LIBERPAY_CLIENT_ID: "c",
        LIBERPAY_CLIENT_SECRET: "s",
        LIBERPAY_PROXY_URL: "http://10.0.0.5",
        LIBERPAY_PROXY_SECRET: "x",
      }),
    ).toThrow();
  });
});

describe("liberpay router end-to-end", () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearLiberPayStateForTests();
    clearPaidSideEffectsCacheForTests();
    setRuntimePaymentProviderOverride(null);
    process.env["LIBERPAY_CLIENT_ID"] = "lp_cid_test_router";
    process.env["LIBERPAY_CLIENT_SECRET"] = "lp_secret_test_router";
    process.env["LIBERPAY_WEBHOOK_SECRET"] = "whsec_lp_router";
    delete process.env["LIBERPAY_PROXY_URL"];
    delete process.env["LIBERPAY_PROXY_SECRET"];
    delete process.env["RESEND_API_KEY"];
    delete process.env["TIKTOK_ACCESS_TOKEN"];
    delete process.env["X_PIXEL_TOKEN"];
    delete process.env["SUPABASE_URL"];
    delete process.env["SUPABASE_SERVICE_ROLE_KEY"];
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setRuntimePaymentProviderOverride(null);
    for (const k of Object.keys(process.env)) {
      if (!(k in originalEnv)) delete process.env[k];
    }
    Object.assign(process.env, originalEnv);
  });

  it("authenticates via POST /auth/token, creates a Pix charge via POST /payments/deposit, and polls status", async () => {
    const txId = "d9241140-4bd0-4e77-bf92-189c5f815450";
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const target = String(input);
      if (target === "https://api.liberpay.pro/auth/token" && init?.method === "POST") {
        const body = JSON.parse(String(init.body));
        expect(body).toEqual({
          client_id: "lp_cid_test_router",
          client_secret: "lp_secret_test_router",
        });
        return new Response(JSON.stringify({ token: "jwt_live_token", expires_in: "10m", token_type: "Bearer" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (target === "https://api.liberpay.pro/payments/deposit" && init?.method === "POST") {
        const headers = init.headers as Record<string, string>;
        expect(headers["Authorization"]).toBe("Bearer jwt_live_token");
        const sent = JSON.parse(String(init.body));
        expect(sent.payment_method).toBe("pix");
        expect(sent.amount).toBeGreaterThan(0);
        expect(sent.payer.document).toBe("52998224725");
        return new Response(
          JSON.stringify({
            message: "Deposit created successfully.",
            qrCodeResponse: {
              transactionId: txId,
              status: "pending",
              qrcode: "00020126580014br.gov.bcb.pix0136liberpay-live-code",
              amount: sent.amount,
            },
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        );
      }
      if (target === `https://api.liberpay.pro/payments/transactions/${txId}/status?type=deposit`) {
        return new Response(
          JSON.stringify({
            id: txId,
            status: "paid",
            amount: 35.89,
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("unexpected", { status: 500 });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const createRes = await handlePaymentRouter(
      new Request("https://www.lacre.shop/api/public/payment", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
      }),
    );

    expect(createRes?.status).toBe(200);
    const created = (await createRes!.json()) as Record<string, unknown>;
    expect(created["provider"]).toBe("liberpay");
    expect(created["transaction"]).toBe(txId);
    expect(created["status"]).toBe("PENDING");
    expect(created["pix"]).toBe("00020126580014br.gov.bcb.pix0136liberpay-live-code");
    expect(String(created["qrSvg"])).toContain("<svg");
    expect(String(created["qrImage"])).toMatch(/^data:image\/svg\+xml;utf8,/);

    const pollRes = await handlePaymentRouter(
      new Request(`https://www.lacre.shop/api/public/payment-status?id=${txId}`),
    );
    expect(pollRes?.status).toBe(200);
    expect(await pollRes!.json()).toEqual({ status: "PAID" });
    expect(getTrackedLiberPayStatus(txId)).toBe("PAID");
  });

  it("never marks a newly created Pix charge as PAID even if upstream echoes paid", async () => {
    const txId = "lp_pending_guard_tx";
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/auth/token")) {
        return new Response(JSON.stringify({ token: "jwt_1" }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          qrCodeResponse: {
            transactionId: txId,
            status: "paid",
            qrcode: "00020126580014br.gov.bcb.pix0136pending-guard",
          },
        }),
        { status: 201, headers: { "content-type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const res = await handlePaymentRouter(
      new Request("https://www.lacre.shop/api/public/payment", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
      }),
    );
    expect(res?.status).toBe(200);
    const created = (await res!.json()) as Record<string, unknown>;
    expect(created["status"]).toBe("PENDING");
    expect(getTrackedLiberPayStatus(txId)).toBe("PENDING");
  });

  it("surfaces real LiberPay HTTP 401/403/409/429 errors without masking or falling back", async () => {
    // 401 at /auth/token
    globalThis.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ error: "Credenciais invalidas" }), { status: 401 }),
    ) as unknown as typeof fetch;
    const res401 = await handlePaymentRouter(
      new Request("https://www.lacre.shop/api/public/payment", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
      }),
    );
    expect(res401?.status).toBe(424);
    expect(((await res401!.json()) as { error?: string }).error).toContain("HTTP 401");

    // 403 at /auth/token (e.g. IP allowlist)
    clearLiberPayStateForTests();
    globalThis.fetch = vi.fn(async () =>
      new Response(JSON.stringify({ error: "IP nao autorizado" }), { status: 403 }),
    ) as unknown as typeof fetch;
    const res403 = await handlePaymentRouter(
      new Request("https://www.lacre.shop/api/public/payment", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
      }),
    );
    expect(res403?.status).toBe(424);
    const body403 = (await res403!.json()) as { error?: string };
    expect(body403.error).toContain("HTTP 403");
    expect(body403.error).toContain("IP");

    // 429 at /payments/deposit
    clearLiberPayStateForTests();
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/auth/token")) {
        return new Response(JSON.stringify({ token: "jwt_ok" }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: "Too many requests" }), { status: 429 });
    }) as unknown as typeof fetch;
    const res429 = await handlePaymentRouter(
      new Request("https://www.lacre.shop/api/public/payment", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
      }),
    );
    expect(res429?.status).toBe(429);
    expect(((await res429!.json()) as { error?: string }).error).toContain("HTTP 429");
  });

  it("verifies signed LiberPay webhooks, confirms status via LiberPay API, enforces idempotency, and fires email once", async () => {
    const txId = "lp_wh_tx_9901";
    process.env["RESEND_API_KEY"] = "re_test_key_once";
    const resendCalls: string[] = [];

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const target = String(input);
      if (target.includes("api.resend.com")) {
        resendCalls.push(target);
        return new Response(JSON.stringify({ id: "email_lp_1" }), { status: 200 });
      }
      if (target.endsWith("/auth/token")) {
        return new Response(JSON.stringify({ token: "jwt_wh" }), { status: 200 });
      }
      if (target.includes(`/payments/transactions/${txId}/status`)) {
        return new Response(JSON.stringify({ id: txId, status: "paid", amount: 97 }), { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    }) as unknown as typeof fetch;

    registerLiberPayTransaction(txId, "PENDING", {
      provider: "liberpay",
      code: "PS8888",
      email: "ana@exemplo.com",
      name: "Ana",
      amount: 97,
      items: [{ name: "Lacrê", quantity: 1, price: 97 }],
    });

    // Unsigned webhook rejected with 401
    const badRes = await handlePaymentRouter(
      new Request("https://www.lacre.shop/api/public/liberpay-webhook", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ event: "payment.paid", id: txId, status: "paid" }),
      }),
    );
    expect(badRes?.status).toBe(401);
    expect(getTrackedLiberPayStatus(txId)).toBe("PENDING");

    // Signed webhook accepted & verified against LiberPay status API
    const paidBody = JSON.stringify({
      event: "payment.paid",
      id: txId,
      external_id: "PS8888",
      status: "paid",
      amount: 97,
    });
    const sig = signLiberPayBody(paidBody, "whsec_lp_router");
    const paidRes = await handlePaymentRouter(
      new Request("https://www.lacre.shop/api/public/liberpay-webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-liberpay-event": "payment.paid",
          "x-liberpay-delivery-id": "lp-deliv-001",
          "x-liberpay-signature": sig,
        },
        body: paidBody,
      }),
    );
    expect(paidRes?.status).toBe(200);
    expect(getTrackedLiberPayStatus(txId)).toBe("PAID");

    // Duplicate delivery ID ignored idempotently
    const dupRes = await handlePaymentRouter(
      new Request("https://www.lacre.shop/api/public/liberpay-webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-liberpay-event": "payment.paid",
          "x-liberpay-delivery-id": "lp-deliv-001",
          "x-liberpay-signature": sig,
        },
        body: paidBody,
      }),
    );
    expect(dupRes?.status).toBe(200);

    // Late out-of-order payment.created must NOT downgrade PAID back to PENDING
    const lateCreatedBody = JSON.stringify({ event: "payment.created", id: txId, status: "pending" });
    const lateSig = signLiberPayBody(lateCreatedBody, "whsec_lp_router");
    const lateRes = await handlePaymentRouter(
      new Request("https://www.lacre.shop/api/public/liberpay-webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-liberpay-event": "payment.created",
          "x-liberpay-delivery-id": "lp-deliv-002",
          "x-liberpay-signature": lateSig,
        },
        body: lateCreatedBody,
      }),
    );
    expect(lateRes?.status).toBe(200);
    expect(getTrackedLiberPayStatus(txId)).toBe("PAID");

    // Subsequent status poll returns PAID without re-firing email
    const pollRes = await handlePaymentRouter(
      new Request(`https://www.lacre.shop/api/public/payment-status?id=${txId}`),
    );
    expect(pollRes?.status).toBe(200);
    expect(await pollRes!.json()).toEqual({ status: "PAID" });
    expect(resendCalls).toHaveLength(1);
  });

  it("fails closed on unverified webhooks when LIBERPAY_WEBHOOK_SECRET is unset and LiberPay API still says pending", async () => {
    delete process.env["LIBERPAY_WEBHOOK_SECRET"];
    const txId = "lp_forged_tx_01";
    registerLiberPayTransaction(txId, "PENDING", {
      provider: "liberpay",
      code: "PS4444",
      email: "ana@exemplo.com",
      name: "Ana",
      amount: 50,
      items: [],
    });

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/auth/token")) {
        return new Response(JSON.stringify({ token: "jwt_check" }), { status: 200 });
      }
      return new Response(JSON.stringify({ id: txId, status: "pending" }), { status: 200 });
    }) as unknown as typeof fetch;

    const forgedRes = await handlePaymentRouter(
      new Request("https://www.lacre.shop/api/public/liberpay-webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-liberpay-event": "payment.paid",
          "x-liberpay-delivery-id": "forged-deliv-1",
        },
        body: JSON.stringify({ event: "payment.paid", id: txId, status: "paid" }),
      }),
    );
    // API authoritatively returned pending, so forged PAID webhook is rejected (401) and status stays PENDING
    expect(forgedRes?.status).toBe(401);
    expect(getTrackedLiberPayStatus(txId)).toBe("PENDING");
  });

  it("never converts a LiberPay/N2 Failed deposit into PENDING, never invents a QR Code, and records PII-free diagnostics", async () => {
    const txId = "lp_n2_failed_01";
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).endsWith("/auth/token")) {
        return new Response(JSON.stringify({ token: "jwt_n2" }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          message: "Deposit created successfully.",
          qrCodeResponse: {
            transactionId: txId,
            status: "failed",
            acquirerError: "N2 rejected deposit for cliente@exemplo.com 52998224725",
            qrcode: null,
          },
        }),
        { status: 201, headers: { "content-type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const res = await handlePaymentRouter(
      new Request("https://www.lacre.shop/api/public/payment", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(VALID_CHECKOUT_PAYLOAD),
      }),
    );

    expect(res?.status).toBe(424);
    const body = (await res!.json()) as { error?: string; pix?: string };
    expect(body.pix).toBeUndefined();
    expect(body.error).toContain("adquirente");
    expect(body.error).not.toContain("cliente@exemplo.com");
    expect(body.error).not.toContain("52998224725");
    expect(getTrackedLiberPayStatus(txId)).toBeNull();

    const diags = getLiberPayDiagnostics();
    expect(diags.length).toBeGreaterThan(0);
    expect(diags[0]?.stage).toBe("acquirer_failed");
    expect(diags[0]?.transactionId).toBe(txId);
    expect(diags[0]?.httpStatus).toBe(201);
    expect(diags[0]?.rawStatus).toBe("failed");
    expect(JSON.stringify(diags[0])).not.toContain("cliente@exemplo.com");
    expect(JSON.stringify(diags[0])).not.toContain("52998224725");
  });

  it("returns 410 Gone for all disabled payment gateway webhooks (vtxpag, hidefy, syncpay, vizzionpay)", async () => {
    for (const path of [
      "/api/public/vtxpag-webhook",
      "/api/public/hidefy-webhook",
      "/api/public/syncpay-webhook",
      "/api/public/vizzionpay-webhook",
    ]) {
      const res = await handlePaymentRouter(
        new Request(`https://www.lacre.shop${path}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ event: "sale.paid" }),
        }),
      );
      expect(res?.status).toBe(410);
    }
  });
});
