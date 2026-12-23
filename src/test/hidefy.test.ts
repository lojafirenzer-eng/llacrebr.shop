import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_HIDEFY_API_BASE,
  getPaymentGatewayConfig,
  getPaymentGatewaysStatus,
  getProviderConfig,
  setRuntimePaymentProviderOverride,
  validateHideFyBaseUrl,
} from "@/lib/payment-config";
import {
  claimHideFyDeliveryId,
  clearHideFyDeliveryCacheForTests,
  hideFyAuthHeaders,
  hideFyChargeUrl,
  hideFyPixBody,
  mapHideFyStatus,
  mapHideFyWebhookEventToStatus,
  parseHideFyChargeResponse,
  parseHideFyStatusResponse,
  shouldApplyHideFyStatusTransition,
  verifyHideFySignature,
} from "@/lib/hidefy";
import { getTrackedLiberPayStatus, registerLiberPayTransaction } from "@/lib/liberpay";
import { handlePaymentRouter } from "@/lib/payment-router";
import type { ChargeInput, PricedOrder } from "@/lib/vizzionpay";

function signHideFyPayload(rawBody: string, secret: string, unixTs = Math.floor(Date.now() / 1000)): string {
  const sig = createHmac("sha256", secret).update(`${unixTs}.${rawBody}`).digest("hex");
  return `t=${unixTs},v1=${sig}`;
}

describe("HideFy payment-config", () => {
  afterEach(() => {
    setRuntimePaymentProviderOverride(null);
  });

  it("parses HIDEFY_SECRET_KEY + HIDEFY_BASE_URL via getProviderConfig while active gateway ignores HideFy", () => {
    const liveEnv = {
      HIDEFY_SECRET_KEY: "sk_live_abc123",
      HIDEFY_WEBHOOK_SECRET: "whsec_secret_xyz",
      HIDEFY_BASE_URL: "https://app.hidefypagamentos.com",
    };
    expect(getPaymentGatewayConfig(liveEnv)).toBeNull();
    const liveCfg = getProviderConfig("hidefy", liveEnv);
    expect(liveCfg).toEqual({
      provider: "hidefy",
      apiKey: "sk_live_abc123",
      apiBaseUrl: DEFAULT_HIDEFY_API_BASE,
      webhookSecret: "whsec_secret_xyz",
      mode: "live",
    });

    const testCfg = getProviderConfig("hidefy", {
      HIDEFY_API_KEY: "sk_test_sandbox999",
    });
    expect(testCfg).toEqual({
      provider: "hidefy",
      apiKey: "sk_test_sandbox999",
      apiBaseUrl: DEFAULT_HIDEFY_API_BASE,
      mode: "test",
    });
  });

  it("marks HideFy disabled in gateway status and never leaks secrets", () => {
    const multiEnv = {
      HIDEFY_API_KEY: "sk_live_ultra_secret_hidefy_key",
      HIDEFY_WEBHOOK_SECRET: "whsec_ultra_secret_hidefy_wh",
      VIZZIONPAY_PUBLIC_KEY: "vizz_pub_1",
      VIZZIONPAY_SECRET_KEY: "vizz_sec_1",
    };

    expect(getPaymentGatewayConfig(multiEnv)).toBeNull();
    expect(getPaymentGatewayConfig({ ...multiEnv, PAYMENT_PROVIDER: "hidefy" }, { overrideProvider: "hidefy" })).toBeNull();

    const status = getPaymentGatewaysStatus(multiEnv, "hidefy");
    expect(status.activeProvider).toBeNull();
    expect(status.providers.hidefy.configured).toBe(false);

    const serialized = JSON.stringify(status);
    expect(serialized).not.toContain("sk_live_ultra_secret_hidefy_key");
    expect(serialized).not.toContain("whsec_ultra_secret_hidefy_wh");
  });

  it("enforces HTTPS allowlisted hosts on HIDEFY_API_BASE_URL to prevent SSRF", () => {
    expect(validateHideFyBaseUrl("https://app.hidefypagamentos.com/api/v1/")).toBe(
      "https://app.hidefypagamentos.com/api/v1",
    );
    expect(validateHideFyBaseUrl("https://api.hidefypagamentos.com/api/v1")).toBe(
      "https://api.hidefypagamentos.com/api/v1",
    );
    expect(() => validateHideFyBaseUrl("http://app.hidefypagamentos.com/api/v1")).toThrow();
    expect(() => validateHideFyBaseUrl("https://localhost:3000/api/v1")).toThrow();
    expect(() => validateHideFyBaseUrl("https://169.254.169.254/latest/meta-data")).toThrow();
    expect(() => validateHideFyBaseUrl("https://evil.example.com/api/v1")).toThrow();
  });
});

describe("HideFy adapter", () => {
  const sampleOrder: PricedOrder = {
    products: [
      { code: "lacre-leite", name: "Lacrê Ao Leite 250g", unit_price: 3589, quantity: 2 },
      { code: "bump-1", name: "Colher Dourada", unit_price: 990, quantity: 1 },
    ],
    totals: { products: 8168, shipping: 1500, discount: 500, total: 9168, currency: "BRL" },
  };

  const sampleInput: ChargeInput = {
    customer: {
      name: "Ana Souza",
      email: "ana@exemplo.com",
      document: "529.982.247-25",
      phone: "+55 (11) 99999-8888",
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
    tracking: {
      utm_source: "instagram",
      utm_campaign: "natal",
      fbclid: "fb.1.12345",
      ignored_custom_param: "skip-me",
    },
    buyer: {
      twclid: "tw_abc123",
      ip: "203.0.113.42",
      ua: "Mozilla/5.0 TestBrowser",
    },
  };

  it("builds cent-accurate POST /api/v1/charges body with exact composition and tracking", () => {
    const body = hideFyPixBody(sampleOrder, sampleInput, "PS9001", "https://www.lacre.shop");
    expect(body.amount_cents).toBe(9168);
    expect(body.shipping_fee_cents).toBe(1500);
    expect(body.discount_cents).toBe(500);
    expect(body.items).toEqual([
      { id: "lacre-leite", name: "Lacrê Ao Leite 250g", quantity: 2, unit_price_cents: 3589 },
      { id: "bump-1", name: "Colher Dourada", quantity: 1, unit_price_cents: 990 },
    ]);
    // Verify HideFy's strict formula: sum(items) + shipping - discount === amount_cents
    const computed =
      body.items!.reduce((s, i) => s + i.quantity * i.unit_price_cents, 0) +
      (body.shipping_fee_cents ?? 0) -
      (body.discount_cents ?? 0);
    expect(computed).toBe(body.amount_cents);

    expect(body.external_id).toBe("PS9001");
    expect(body.expires_in_sec).toBe(1800);
    expect(body.customer).toMatchObject({
      name: "Ana Souza",
      email: "ana@exemplo.com",
      phone: "11999998888",
      document: "52998224725",
    });
    expect(body.metadata).toEqual({
      provider: "Lacre",
      order_id: "PS9001",
      return_url: "https://www.lacre.shop/obrigado",
    });
    expect(body.track).toEqual({
      utm_source: "instagram",
      utm_campaign: "natal",
      fbclid: "fb.1.12345",
      twclid: "tw_abc123",
    });
    expect(body.client_ip).toBe("203.0.113.42");
    expect(body.client_ua).toBe("Mozilla/5.0 TestBrowser");
    expect(body.store_url).toBe("https://www.lacre.shop");
  });

  it("omits items composition if rounding ever mismatches total so amount_mismatch cannot occur", () => {
    const mismatchedOrder: PricedOrder = {
      products: [{ code: "lacre-leite", name: "Lacrê", unit_price: 5000, quantity: 1 }],
      totals: { products: 5000, shipping: 0, discount: 0, total: 4990, currency: "BRL" },
    };
    const body = hideFyPixBody(mismatchedOrder, sampleInput, "PS9002", "http://localhost:3000");
    expect(body.amount_cents).toBe(4990);
    expect(body.items).toBeUndefined();
    expect(body.store_url).toBeUndefined();
    expect(body.metadata["return_url"]).toBeUndefined();
  });

  it("builds Authorization Bearer + Idempotency-Key headers and safe charge lookup URLs", () => {
    const cfg = {
      provider: "hidefy" as const,
      apiKey: "sk_live_xyz",
      apiBaseUrl: DEFAULT_HIDEFY_API_BASE,
      mode: "live" as const,
    };
    expect(hideFyAuthHeaders(cfg, "PS1042")).toEqual({
      Authorization: "Bearer sk_live_xyz",
      Accept: "application/json",
      "Idempotency-Key": "PS1042",
    });
    expect(hideFyChargeUrl(cfg, "9c3a1f4e-7b21-4a0f-9f52-6f2a1c8b0d31")).toBe(
      "https://app.hidefypagamentos.com/api/v1/charges/9c3a1f4e-7b21-4a0f-9f52-6f2a1c8b0d31",
    );
  });

  it("parses HideFy charge responses and maps statuses & webhook events accurately", () => {
    const parsed = parseHideFyChargeResponse({
      id: "9c3a1f4e-7b21-4a0f-9f52-6f2a1c8b0d31",
      object: "charge",
      status: "pending",
      mode: "live",
      method: "pix",
      amount_cents: 1990,
      pix: {
        code: "00020126580014br.gov.bcb.pix0136f5a1...",
        qr_url: "https://app.hidefypagamentos.com/api/public/charges/9c3a1f4e/qr.png",
      },
      checkout_url: "https://app.hidefypagamentos.com/pay/9c3a1f4e-7b21-4a0f-9f52-6f2a1c8b0d31",
      expires_at: "2026-08-22T15:30:00.000Z",
    });
    expect(parsed).toEqual({
      transactionId: "9c3a1f4e-7b21-4a0f-9f52-6f2a1c8b0d31",
      pixCode: "00020126580014br.gov.bcb.pix0136f5a1...",
      qrUrl: "https://app.hidefypagamentos.com/api/public/charges/9c3a1f4e/qr.png",
      checkoutUrl: "https://app.hidefypagamentos.com/pay/9c3a1f4e-7b21-4a0f-9f52-6f2a1c8b0d31",
      status: "PENDING",
      expiresAt: "2026-08-22T15:30:00.000Z",
    });
    expect(parseHideFyChargeResponse({ id: "missing-pix" })).toBeNull();

    expect(mapHideFyStatus("pending")).toBe("PENDING");
    expect(mapHideFyStatus("paid")).toBe("PAID");
    expect(mapHideFyStatus("expired")).toBe("CANCELLED");
    expect(mapHideFyStatus("refunded")).toBe("CANCELLED");
    expect(mapHideFyStatus("failed")).toBe("FAILED");
    expect(parseHideFyStatusResponse({ status: "paid" })).toBe("PAID");

    expect(mapHideFyWebhookEventToStatus("charge.paid")).toBe("PAID");
    expect(mapHideFyWebhookEventToStatus("charge.expired")).toBe("CANCELLED");
    expect(mapHideFyWebhookEventToStatus("charge.refunded")).toBe("CANCELLED");
    expect(mapHideFyWebhookEventToStatus("charge.failed")).toBe("FAILED");
    expect(mapHideFyWebhookEventToStatus("test.ping")).toBeNull();
    expect(mapHideFyWebhookEventToStatus("charge.med")).toBeNull();
    expect(mapHideFyWebhookEventToStatus("withdrawal.paid")).toBeNull();
  });

  it("verifies X-HideFy-Signature HMAC-SHA256 and blocks tampered or expired requests", () => {
    const secret = "whsec_test_hidefy_987654321";
    const rawBody = JSON.stringify({ id: "evt_1", type: "charge.paid", data: { id: "chg_1", status: "paid" } });
    const nowMs = 1_787_059_500_000;
    const validTs = Math.floor(nowMs / 1000) - 30;
    const validHeader = signHideFyPayload(rawBody, secret, validTs);

    expect(verifyHideFySignature(validHeader, rawBody, secret, 300, nowMs)).toBe(true);
    expect(verifyHideFySignature(validHeader, rawBody + " ", secret, 300, nowMs)).toBe(false);
    expect(verifyHideFySignature(validHeader, rawBody, "wrong_secret", 300, nowMs)).toBe(false);
    expect(verifyHideFySignature(null, rawBody, secret, 300, nowMs)).toBe(false);

    const expiredTs = Math.floor(nowMs / 1000) - 600;
    const expiredHeader = signHideFyPayload(rawBody, secret, expiredTs);
    expect(verifyHideFySignature(expiredHeader, rawBody, secret, 300, nowMs)).toBe(false);
  });

  it("enforces delivery idempotency and monotonic status transitions", () => {
    clearHideFyDeliveryCacheForTests();
    expect(claimHideFyDeliveryId("deliv-1")).toBe(true);
    expect(claimHideFyDeliveryId("deliv-1")).toBe(false);
    expect(claimHideFyDeliveryId("deliv-2")).toBe(true);

    expect(shouldApplyHideFyStatusTransition("PENDING", "PAID", "charge.paid")).toBe(true);
    expect(shouldApplyHideFyStatusTransition("PAID", "CANCELLED", "charge.expired")).toBe(false);
    expect(shouldApplyHideFyStatusTransition("PAID", "FAILED", "charge.failed")).toBe(false);
    expect(shouldApplyHideFyStatusTransition("PAID", "CANCELLED", "charge.refunded")).toBe(true);
    expect(shouldApplyHideFyStatusTransition("CANCELLED", "PAID", "charge.paid")).toBe(true);
  });
});

describe("HideFy disabled in payment router", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    clearHideFyDeliveryCacheForTests();
    setRuntimePaymentProviderOverride(null);
    delete process.env["LIBERPAY_CLIENT_ID"];
    delete process.env["LIBERPAY_CLIENT_SECRET"];
    delete process.env["FLUXA_API_KEY"];
    delete process.env["VTXPAG_API_KEY"];
    process.env["HIDEFY_API_KEY"] = "sk_test_router_key";
    process.env["HIDEFY_WEBHOOK_SECRET"] = "whsec_router_secret";
    process.env["PAYMENT_PROVIDER"] = "hidefy";
  });

  afterEach(() => {
    setRuntimePaymentProviderOverride(null);
    for (const k of Object.keys(process.env)) {
      if (!(k in originalEnv)) delete process.env[k];
    }
    Object.assign(process.env, originalEnv);
  });

  it("does not route checkout to HideFy even when HIDEFY_API_KEY and PAYMENT_PROVIDER=hidefy are set", async () => {
    const createRes = await handlePaymentRouter(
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
    expect(createRes?.status).toBe(503);
    const body = (await createRes!.json()) as { error?: string };
    expect(body.error).toContain("LIBERPAY_CLIENT_ID");
  });

  it("returns 410 Gone for legacy /api/public/hidefy-webhook", async () => {
    const txId = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";
    registerLiberPayTransaction(txId, "PENDING", {
      provider: "hidefy",
      code: "PS7777",
      email: "maria@exemplo.com",
      name: "Maria",
      amount: 49.9,
      items: [],
    });

    const paidPayload = JSON.stringify({
      id: "deliv-paid-001",
      type: "charge.paid",
      data: { id: txId, status: "paid" },
    });
    const res = await handlePaymentRouter(
      new Request("https://www.lacre.shop/api/public/hidefy-webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-hidefy-signature": signHideFyPayload(paidPayload, "whsec_router_secret"),
        },
        body: paidPayload,
      }),
    );
    expect(res?.status).toBe(410);
    expect(getTrackedLiberPayStatus(txId)).toBe("PENDING");
  });
});
