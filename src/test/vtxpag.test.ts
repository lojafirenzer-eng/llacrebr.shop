import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_VTXPAG_API_BASE,
  getPaymentGatewayConfig,
  getPaymentGatewaysStatus,
  getProviderConfig,
  parseVtxPagSplitsEnv,
  setRuntimePaymentProviderOverride,
  validateVtxPagBaseUrl,
} from "@/lib/payment-config";
import {
  claimVtxPagDeliveryId,
  clearVtxPagDeliveryCacheForTests,
  clearVtxPagProductCacheForTests,
  formatVtxPagValidationError,
  inspectVtxPagProducts,
  mapVtxPagStatus,
  mapVtxPagWebhookEventToStatus,
  parseVtxPagStatusResponse,
  parseVtxPagTransactionResponse,
  resolveVtxPagProductCode,
  shouldApplyVtxPagStatusTransition,
  verifyVtxPagSignature,
  vtxPagAuthHeaders,
  vtxPagPixBody,
  vtxPagTransactionUrl,
} from "@/lib/vtxpag";
import { getTrackedLiberPayStatus, registerLiberPayTransaction } from "@/lib/liberpay";
import { clearPaidSideEffectsCacheForTests, handlePaymentRouter } from "@/lib/payment-router";
import { bindRuntimeEnv } from "@/lib/recovery/edge-crypto";
import type { ChargeInput, PricedOrder } from "@/lib/vizzionpay";

function signVtxPagPayload(rawBody: string, secret: string, ts = String(Math.floor(Date.now() / 1000))) {
  const sig = createHmac("sha256", secret).update(`${ts}.${rawBody}`).digest("hex");
  return { timestamp: ts, signature: `sha256=${sig}` };
}

describe("vtxpag payment-config (disabled for new charges)", () => {
  afterEach(() => {
    setRuntimePaymentProviderOverride(null);
  });

  it("parses vtxpag config via getProviderConfig while active checkout keeps vtxpag disabled and never leaks secrets", () => {
    const env = {
      FLUXA_API_KEY: "sk_ultra_secret_vtxpag_key_123",
      VTXPAG_WEBHOOK_SECRET: "whsec_ultra_secret_vtxpag_456",
      VTXPAG_PRODUCT_CODE: "aB3dE9",
      VTXPAG_SPLITS_JSON: JSON.stringify([
        { account_id: "589753b3-7b6b-4343-8560-9ec0bb129450", amount_cents: 2000 },
        { account_id: "11111111-2222-3333-4444-555555555555", percent: 12.5 },
      ]),
    };

    // Active checkout is LiberPay-only, so vtxpag env alone returns null
    expect(getPaymentGatewayConfig(env)).toBeNull();
    expect(getPaymentGatewayConfig(env, { overrideProvider: "vtxpag" })).toBeNull();

    // Direct provider parser still reads historical vtxpag config accurately
    const cfg = getProviderConfig("vtxpag", env);
    expect(cfg).toEqual({
      provider: "vtxpag",
      apiKey: "sk_ultra_secret_vtxpag_key_123",
      apiBaseUrl: DEFAULT_VTXPAG_API_BASE,
      productCode: "aB3dE9",
      webhookSecret: "whsec_ultra_secret_vtxpag_456",
      splits: [
        { account_id: "589753b3-7b6b-4343-8560-9ec0bb129450", amount_cents: 2000 },
        { account_id: "11111111-2222-3333-4444-555555555555", percent: 12.5 },
      ],
    });

    const status = getPaymentGatewaysStatus(env, "vtxpag");
    expect(status.activeProvider).toBeNull();
    expect(status.providers.vtxpag.configured).toBe(false);

    const serialized = JSON.stringify(status);
    expect(serialized).not.toContain("sk_ultra_secret_vtxpag_key_123");
    expect(serialized).not.toContain("whsec_ultra_secret_vtxpag_456");
  });

  it("validates allowed vtxpag HTTPS hosts and blocks SSRF targets", () => {
    expect(validateVtxPagBaseUrl("https://vtxpag.com")).toBe("https://vtxpag.com/api/v1");
    expect(validateVtxPagBaseUrl("https://vtxpag.com/api/v1/")).toBe("https://vtxpag.com/api/v1");
    expect(validateVtxPagBaseUrl("https://api.vtxpag.com/api/v1")).toBe("https://api.vtxpag.com/api/v1");
    expect(() => validateVtxPagBaseUrl("http://vtxpag.com/api/v1")).toThrow();
    expect(() => validateVtxPagBaseUrl("https://127.0.0.1/api/v1")).toThrow();
    expect(() => validateVtxPagBaseUrl("https://169.254.169.254/latest")).toThrow();
    expect(() => validateVtxPagBaseUrl("https://evil.example.com/api/v1")).toThrow();
  });

  it("validates VTXPAG_SPLITS_JSON strictly according to vtxpag rules", () => {
    const uuid1 = "589753b3-7b6b-4343-8560-9ec0bb129450";
    const uuid2 = "11111111-2222-3333-4444-555555555555";
    expect(parseVtxPagSplitsEnv(undefined)).toBeUndefined();
    expect(parseVtxPagSplitsEnv(JSON.stringify([{ account_id: uuid1, percent: 15.25 }]))).toEqual([
      { account_id: uuid1, percent: 15.25 },
    ]);
    expect(() => parseVtxPagSplitsEnv("{bad")).toThrow();
    expect(() => parseVtxPagSplitsEnv(JSON.stringify([{ account_id: "not-a-uuid", amount_cents: 100 }]))).toThrow();
    expect(() =>
      parseVtxPagSplitsEnv(
        JSON.stringify([
          { account_id: uuid1, amount_cents: 100 },
          { account_id: uuid1, amount_cents: 200 },
        ]),
      ),
    ).toThrow();
    expect(() =>
      parseVtxPagSplitsEnv(JSON.stringify([{ account_id: uuid1, amount_cents: 100, percent: 10 }])),
    ).toThrow();
    expect(() => parseVtxPagSplitsEnv(JSON.stringify([{ account_id: uuid2, percent: 10.123 }]))).toThrow();
  });

  it("ignores PAYMENT_PROVIDER=vtxpag and FLUXA_API_KEY so only LiberPay can run", () => {
    const pollutedEnv = {
      PAYMENT_PROVIDER: "vtxpag",
      FLUXA_API_KEY: "sk_live_vtxpag_only",
      VIZZIONPAY_PUBLIC_KEY: "vizz_pub",
      VIZZIONPAY_SECRET_KEY: "vizz_sec",
      SYNCPAY_CLIENT_ID: "sp_id",
      SYNCPAY_CLIENT_SECRET: "sp_sec",
      HIDEFY_SECRET_KEY: "sk_live_hidefy",
    };

    expect(getPaymentGatewayConfig(pollutedEnv)).toBeNull();
    expect(getPaymentGatewayConfig(pollutedEnv, { overrideProvider: "vtxpag" })).toBeNull();

    const active = getPaymentGatewayConfig(
      { ...pollutedEnv, LIBERPAY_CLIENT_ID: "lp_id", LIBERPAY_CLIENT_SECRET: "lp_secret" },
      { overrideProvider: "vtxpag" },
    );
    expect(active?.provider).toBe("liberpay");

    const status = getPaymentGatewaysStatus(
      { ...pollutedEnv, LIBERPAY_CLIENT_ID: "lp_id", LIBERPAY_CLIENT_SECRET: "lp_secret" },
      "vtxpag",
    );
    expect(status.activeProvider).toBe("liberpay");
    expect(status.providers.liberpay.configured).toBe(true);
    expect(status.providers.vtxpag.configured).toBe(false);
    expect(status.providers.vizzionpay.configured).toBe(false);
    expect(status.providers.syncpay.configured).toBe(false);
    expect(status.providers.hidefy.configured).toBe(false);
  });

  it("supports Cloudflare Worker env bindings and common vtxpag secret key aliases in getProviderConfig", () => {
    const prev = process.env["FLUXA_API_KEY"];
    delete process.env["FLUXA_API_KEY"];
    try {
      bindRuntimeEnv({ VTXPAG_SECRET_KEY: "sk_worker_alias_123", VTXPAG_PRODUCT: "https://vtxpag.com/c/WkR42" });
      const cfg = getProviderConfig("vtxpag");
      expect(cfg?.provider).toBe("vtxpag");
      if (cfg?.provider === "vtxpag") {
        expect(cfg.apiKey).toBe("sk_worker_alias_123");
        expect(cfg.productCode).toBe("WkR42");
      }
    } finally {
      bindRuntimeEnv({});
      if (prev !== undefined) process.env["FLUXA_API_KEY"] = prev;
    }

    const fromCaseInsensitive = getProviderConfig("vtxpag", {
      " fluxa_api_key ": "  custom_vtxpag_key_999  ",
    });
    expect(fromCaseInsensitive?.provider === "vtxpag" && fromCaseInsensitive.apiKey).toBe("custom_vtxpag_key_999");

    // Public-key env names must NOT be treated as the secret API key
    expect(getProviderConfig("vtxpag", { VTXPAG_PUBLIC_KEY: "pk_live_123" })).toBeNull();
  });
});

describe("vtxpag adapter helpers", () => {
  const sampleOrder: PricedOrder = {
    products: [{ code: "lacre-leite", name: "Lacrê Ao Leite 250g", unit_price: 9700, quantity: 1 }],
    totals: { products: 9700, shipping: 0, discount: 0, total: 9700, currency: "BRL" },
  };

  const sampleInput: ChargeInput = {
    customer: {
      name: "Ana Souza",
      email: "ana@exemplo.com",
      document: "529.982.247-25",
      phone: "+55 (11) 91234-5678",
    },
    address: {
      zipcode: "01310-100",
      street: "Av. Paulista",
      number: "1000",
      complement: "",
      district: "Bela Vista",
      city: "São Paulo",
      state: "SP",
    },
    tracking: {
      utm_source: "x",
      utm_campaign: "natal",
      twclid: "tw_click_999",
    },
  };

  beforeEach(() => {
    clearVtxPagProductCacheForTests();
    clearVtxPagDeliveryCacheForTests();
  });

  it("builds POST /transactions body with cents, tracking click_id, and splits", () => {
    const body = vtxPagPixBody(sampleOrder, sampleInput, "PS1042", "aB3dE9", [
      { account_id: "589753b3-7b6b-4343-8560-9ec0bb129450", amount_cents: 2000 },
    ]);
    expect(body).toEqual({
      product: "aB3dE9",
      amount_cents: 9700,
      customer: {
        name: "Ana Souza",
        email: "ana@exemplo.com",
        phone: "11912345678",
        document: "52998224725",
      },
      external_id: "PS1042",
      tracking: {
        utm_source: "x",
        utm_campaign: "natal",
        click_id: "tw_click_999",
      },
      splits: [{ account_id: "589753b3-7b6b-4343-8560-9ec0bb129450", amount_cents: 2000 }],
    });
  });

  it("extracts /c/<code> from checkout_url instead of returning UUID id and normalizes full URLs", async () => {
    const cfg = {
      provider: "vtxpag" as const,
      apiKey: "sk_test_products",
      apiBaseUrl: DEFAULT_VTXPAG_API_BASE,
    };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          products: [
            { id: "11111111-1111-1111-1111-111111111111", active: true, billing_type: "subscription", checkout_url: "https://vtxpag.com/c/sub99" },
            { id: "589753b3-7b6b-4343-8560-9ec0bb129450", active: true, name: "Lacrê", checkout_url: "https://vtxpag.com/c/aB3dE9" },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    expect(await resolveVtxPagProductCode(cfg, fetchMock as unknown as typeof fetch)).toBe("aB3dE9");
    expect(await resolveVtxPagProductCode(cfg, fetchMock as unknown as typeof fetch)).toBe("aB3dE9");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const fromFullUrl = getProviderConfig("vtxpag", {
      FLUXA_API_KEY: "sk_live_test",
      VTXPAG_PRODUCT_CODE: "https://vtxpag.com/c/XyZ987?utm=1",
    });
    expect(fromFullUrl?.provider === "vtxpag" && fromFullUrl.productCode).toBe("XyZ987");

    expect(vtxPagAuthHeaders(cfg)).toEqual({ "X-Api-Key": "sk_test_products", Accept: "application/json" });
    expect(vtxPagTransactionUrl(cfg, "tx_123", true)).toBe("https://vtxpag.com/api/v1/transactions/tx_123?pix=1");
  });

  it("parses transaction responses and maps statuses & webhook events", () => {
    expect(
      parseVtxPagTransactionResponse({
        id: "tx_vtx_001",
        status: "pending",
        amount_cents: 9700,
        total_cents: 9990,
        pix: {
          code: "00020126580014br.gov.bcb.pix0136vtxpag-code",
          qr_svg: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
          expires_at: "2026-12-31T23:59:59.000Z",
        },
      }),
    ).toEqual({
      transactionId: "tx_vtx_001",
      pixCode: "00020126580014br.gov.bcb.pix0136vtxpag-code",
      qrImage: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
      status: "PENDING",
      expiresAt: "2026-12-31T23:59:59.000Z",
      totalCents: 9990,
    });
    expect(parseVtxPagTransactionResponse({ id: "tx_vtx_002", status: "pending", pix_error: "acquirer down" })).toBeNull();

    expect(mapVtxPagStatus("pending")).toBe("PENDING");
    expect(mapVtxPagStatus("paid")).toBe("PAID");
    expect(mapVtxPagStatus("canceled")).toBe("CANCELLED");
    expect(mapVtxPagStatus("refunded")).toBe("CANCELLED");
    expect(parseVtxPagStatusResponse({ status: "paid" })).toBe("PAID");

    expect(mapVtxPagWebhookEventToStatus("sale.pending")).toBe("PENDING");
    expect(mapVtxPagWebhookEventToStatus("sale.paid")).toBe("PAID");
    expect(mapVtxPagWebhookEventToStatus("sale.refunded")).toBe("CANCELLED");
  });

  it("verifies X-vtxpag-Signature sha256=HMAC(secret, timestamp.rawBody) and blocks replays/tampering", () => {
    const secret = "whsec_vtxpag_test_secret";
    const rawBody = JSON.stringify({ id: "tx_99", status: "paid", external_id: "PS1042", amount: 97.0 });
    const nowMs = 1_787_059_500_000;
    const ts = String(Math.floor(nowMs / 1000) - 20);
    const { signature } = signVtxPagPayload(rawBody, secret, ts);

    expect(verifyVtxPagSignature(signature, ts, rawBody, secret, 300, nowMs)).toBe(true);
    expect(verifyVtxPagSignature(signature, ts, rawBody + " ", secret, 300, nowMs)).toBe(false);
    expect(verifyVtxPagSignature(signature, ts, rawBody, "wrong_secret", 300, nowMs)).toBe(false);
    expect(verifyVtxPagSignature(null, ts, rawBody, secret, 300, nowMs)).toBe(false);

    const oldTs = String(Math.floor(nowMs / 1000) - 600);
    const oldSig = signVtxPagPayload(rawBody, secret, oldTs).signature;
    expect(verifyVtxPagSignature(oldSig, oldTs, rawBody, secret, 300, nowMs)).toBe(false);
  });

  it("enforces delivery deduplication and monotonic transitions", () => {
    expect(claimVtxPagDeliveryId("vtx-deliv-1")).toBe(true);
    expect(claimVtxPagDeliveryId("vtx-deliv-1")).toBe(false);

    expect(shouldApplyVtxPagStatusTransition("PENDING", "PAID", "sale.paid")).toBe(true);
    expect(shouldApplyVtxPagStatusTransition("PAID", "PENDING", "sale.pending")).toBe(false);
    expect(shouldApplyVtxPagStatusTransition("PAID", "CANCELLED", "sale.refunded")).toBe(true);
  });

  it("formats safe Portuguese validation messages and inspects products accurately", async () => {
    expect(formatVtxPagValidationError({ error: { code: "invalid_param", fields: { product: "invalid" } } })).toContain(
      "VTXPAG_PRODUCT_CODE",
    );
    expect(formatVtxPagValidationError({ error: { code: "invalid_param", fields: ["amount_cents"] } })).toContain(
      "pagamento único",
    );
    expect(
      formatVtxPagValidationError({ error: { code: "invalid_param", fields: { "customer.document": "CPF inválido" } } }),
    ).toContain("CPF recusado");

    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          data: [
            { id: "p-sub", name: "Plano Mensal", active: true, billing_type: "recurring", checkout_url: "https://vtxpag.com/c/PlAn01" },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    const inspection = await inspectVtxPagProducts(
      {
        provider: "vtxpag",
        apiKey: "sk_test_inspect",
        apiBaseUrl: DEFAULT_VTXPAG_API_BASE,
        productCode: "sk_secret_pasted_by_mistake_1234567890",
      },
      fetchMock,
    );
    expect(inspection.ok).toBe(true);
    expect(inspection.ready).toBe(false);
    expect(inspection.eligibleProducts).toHaveLength(0);
    expect(inspection.ineligibleProducts).toHaveLength(1);
    expect(JSON.stringify(inspection)).not.toContain("sk_secret_pasted_by_mistake_1234567890");
    expect(inspection.message).toContain("chave de API");

    expect(() =>
      vtxPagPixBody(
        {
          products: [{ code: "mini", name: "Mini", unit_price: 50, quantity: 1 }],
          totals: { products: 50, shipping: 0, discount: 0, total: 50, currency: "BRL" },
        },
        sampleInput,
        "PS9999",
        "AcTiVe1",
      ),
    ).toThrow(/fora do limite oficial/);
  });
});

describe("vtxpag disabled in payment router", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    clearVtxPagDeliveryCacheForTests();
    clearVtxPagProductCacheForTests();
    clearPaidSideEffectsCacheForTests();
    setRuntimePaymentProviderOverride(null);
    delete process.env["LIBERPAY_CLIENT_ID"];
    delete process.env["LIBERPAY_CLIENT_SECRET"];
    process.env["FLUXA_API_KEY"] = "sk_test_vtxpag_router";
    process.env["VTXPAG_WEBHOOK_SECRET"] = "whsec_vtxpag_router";
    process.env["VTXPAG_PRODUCT_CODE"] = "aB3dE9";
    process.env["PAYMENT_PROVIDER"] = "vtxpag";
  });

  afterEach(() => {
    setRuntimePaymentProviderOverride(null);
    for (const k of Object.keys(process.env)) {
      if (!(k in originalEnv)) delete process.env[k];
    }
    Object.assign(process.env, originalEnv);
  });

  it("does not route checkout to vtxpag even when FLUXA_API_KEY and PAYMENT_PROVIDER=vtxpag are set", async () => {
    const res = await handlePaymentRouter(
      new Request("https://www.lacre.shop/api/public/payment", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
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
        }),
      }),
    );
    expect(res?.status).toBe(503);
    const body = (await res!.json()) as { error?: string };
    expect(body.error).toContain("LIBERPAY_CLIENT_ID");
  });

  it("returns 410 Gone for disabled /api/public/vtxpag-webhook", async () => {
    const txId = "vtx_wh_tx_9901";
    registerLiberPayTransaction(txId, "PENDING", {
      provider: "vtxpag",
      code: "PS8888",
      email: "ana@exemplo.com",
      name: "Ana",
      amount: 97,
      items: [],
    });

    const paidBody = JSON.stringify({ id: txId, status: "paid", external_id: "PS8888" });
    const sig = signVtxPagPayload(paidBody, "whsec_vtxpag_router");
    const res = await handlePaymentRouter(
      new Request("https://www.lacre.shop/api/public/vtxpag-webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-vtxpag-event": "sale.paid",
          "x-vtxpag-delivery": "vtx-deliv-disabled-1",
          "x-vtxpag-timestamp": sig.timestamp,
          "x-vtxpag-signature": sig.signature,
        },
        body: paidBody,
      }),
    );
    expect(res?.status).toBe(410);
    expect(getTrackedLiberPayStatus(txId)).toBe("PENDING");
  });
});
