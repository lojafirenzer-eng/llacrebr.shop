// HideFy Pagamentos API v1 adapter (https://app.hidefypagamentos.com/documentacao).
// Server-only module: reads credentials via HideFyConfig, builds cent-accurate Pix charges,
// parses authenticated status lookups, and verifies HMAC-SHA256 webhook signatures.

import { createHmac, timingSafeEqual } from "node:crypto";
import type { HideFyConfig } from "@/lib/payment-config";
import type { ChargeInput, PricedOrder } from "@/lib/vizzionpay";
import type { NormalizedPixStatus } from "@/lib/liberpay";

const digits = (s: string) => s.replace(/\D/g, "");

const HIDEFY_ALLOWED_TRACK_KEYS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "fbclid",
  "gclid",
  "gbraid",
  "wbraid",
  "ttclid",
  "msclkid",
  "twclid",
  "li_fat_id",
  "epik",
  "irclickid",
  "kwai_click_id",
  "sck",
  "src",
  "xcod",
  "ref",
  "referrer",
  "affiliate_id",
]);

export type HideFyChargeItem = {
  id?: string;
  name: string;
  quantity: number;
  unit_price_cents: number;
};

export type HideFyPixBody = {
  amount_cents: number;
  items?: HideFyChargeItem[];
  shipping_fee_cents?: number;
  discount_cents?: number;
  description: string;
  external_id: string;
  expires_in_sec: number;
  customer: {
    name: string;
    email: string;
    phone?: string;
    document?: string;
    address?: {
      zipcode: string;
      street: string;
      number: string;
      complement?: string;
      district: string;
      city: string;
      state: string;
    };
  };
  metadata: Record<string, string>;
  track?: Record<string, string>;
  client_ip?: string;
  client_ua?: string;
  store_url?: string;
};

export function hideFyAuthHeaders(cfg: HideFyConfig, idempotencyKey?: string): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${cfg.apiKey}`,
    Accept: "application/json",
  };
  if (idempotencyKey && idempotencyKey.trim()) {
    // Docs: Idempotency-Key max 120 chars; never silently reuse across different orders.
    headers["Idempotency-Key"] = idempotencyKey.trim().slice(0, 120);
  }
  return headers;
}

export function hideFyChargeUrl(cfg: HideFyConfig, chargeIdOrExternalId: string): string {
  const safeId = encodeURIComponent(chargeIdOrExternalId.trim());
  return `${cfg.apiBaseUrl}/charges/${safeId}`;
}

export function hideFyPixBody(
  order: PricedOrder,
  input: ChargeInput,
  code: string,
  origin: string,
): HideFyPixBody {
  const { customer, address, tracking = {}, buyer } = input;
  const amountCents = Math.max(100, Math.round(order.totals.total));
  const shippingCents = Math.max(0, Math.round(order.totals.shipping));
  const discountCents = Math.max(0, Math.round(order.totals.discount));

  const items: HideFyChargeItem[] = order.products
    .filter((p) => p.quantity >= 1 && Math.round(p.unit_price) >= 0)
    .slice(0, 200)
    .map((p) => ({
      id: p.code.slice(0, 64),
      name: p.name.trim().slice(0, 120) || "Produto Lacrê",
      quantity: Math.max(1, Math.round(p.quantity)),
      unit_price_cents: Math.max(0, Math.round(p.unit_price)),
    }));

  const itemsTotalCents = items.reduce((sum, item) => sum + item.quantity * item.unit_price_cents, 0);
  // HideFy strictly validates: amount_cents = sum(items) + shipping_fee_cents + extra_fee_cents - discount_cents.
  // Only include composition fields when they sum to the exact server-priced total.
  const compositionMatches =
    items.length > 0 && itemsTotalCents + shippingCents - discountCents === amountCents;

  const rawPhone = digits(customer.phone || "");
  const normalizedPhone = rawPhone.length > 11 && rawPhone.startsWith("55") ? rawPhone.slice(2) : rawPhone;
  const doc = digits(customer.document || "");
  const zip = digits(address.zipcode || "");

  const trackEntries: [string, string][] = [];
  for (const [k, v] of Object.entries(tracking)) {
    if (trackEntries.length >= 20) break;
    if (!HIDEFY_ALLOWED_TRACK_KEYS.has(k)) continue;
    const trimmed = typeof v === "string" ? v.trim().slice(0, 300) : "";
    if (trimmed) trackEntries.push([k, trimmed]);
  }
  if (buyer?.twclid && !trackEntries.some(([k]) => k === "twclid") && trackEntries.length < 20) {
    const cleanTw = buyer.twclid.trim().slice(0, 300);
    if (cleanTw) trackEntries.push(["twclid", cleanTw]);
  }

  const isPublicHttps = /^https:\/\//.test(origin) && !/localhost|127\.0\.0\.1/.test(origin);
  const metadata: Record<string, string> = {
    provider: "Lacre",
    order_id: code.slice(0, 120),
    ...(isPublicHttps ? { return_url: `${origin}/obrigado` } : {}),
  };

  const clientIp = buyer?.ip?.trim().slice(0, 60);
  const clientUa = buyer?.ua?.trim().slice(0, 300);

  return {
    amount_cents: amountCents,
    ...(compositionMatches
      ? {
          items,
          ...(shippingCents > 0 ? { shipping_fee_cents: shippingCents } : {}),
          ...(discountCents > 0 ? { discount_cents: discountCents } : {}),
        }
      : {}),
    description: `Pedido ${code} — Lacrê`.slice(0, 200),
    external_id: code.slice(0, 120),
    expires_in_sec: 1800,
    customer: {
      name: customer.name.trim().slice(0, 120),
      email: customer.email.trim().slice(0, 160),
      ...(normalizedPhone.length >= 10 && normalizedPhone.length <= 15 ? { phone: normalizedPhone } : {}),
      ...(doc.length >= 11 && doc.length <= 14 ? { document: doc } : {}),
      address: {
        zipcode: zip,
        street: address.street.trim().slice(0, 160),
        number: address.number.trim().slice(0, 20),
        ...(address.complement?.trim() ? { complement: address.complement.trim().slice(0, 80) } : {}),
        district: address.district.trim().slice(0, 100),
        city: address.city.trim().slice(0, 100),
        state: address.state.trim().toUpperCase().slice(0, 2),
      },
    },
    metadata,
    ...(trackEntries.length > 0 ? { track: Object.fromEntries(trackEntries) } : {}),
    ...(clientIp ? { client_ip: clientIp } : {}),
    ...(clientUa ? { client_ua: clientUa } : {}),
    ...(isPublicHttps ? { store_url: origin.slice(0, 500) } : {}),
  };
}

export type ParsedHideFyCharge = {
  transactionId: string;
  pixCode: string;
  qrUrl: string | null;
  checkoutUrl: string | null;
  status: NormalizedPixStatus;
  expiresAt: string | null;
};

export function mapHideFyStatus(raw: unknown): NormalizedPixStatus {
  const s = String(raw ?? "").trim().toLowerCase();
  if (s === "paid") return "PAID";
  if (s === "expired" || s === "refunded") return "CANCELLED";
  if (s === "failed") return "FAILED";
  return "PENDING";
}

export function mapHideFyWebhookEventToStatus(
  eventType: string,
  rawStatus?: unknown,
): NormalizedPixStatus | null {
  const ev = eventType.trim().toLowerCase();
  if (ev === "charge.paid") return "PAID";
  if (ev === "charge.expired" || ev === "charge.refunded") return "CANCELLED";
  if (ev === "charge.failed") return "FAILED";
  // test.ping, charge.med, withdrawal.paid, withdrawal.failed do NOT change charge payment status.
  if (ev === "test.ping" || ev === "charge.med" || ev.startsWith("withdrawal.")) {
    return null;
  }
  if (rawStatus !== undefined && rawStatus !== null && String(rawStatus).trim()) {
    return mapHideFyStatus(rawStatus);
  }
  return null;
}

export function parseHideFyChargeResponse(raw: unknown): ParsedHideFyCharge | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r["id"] === "string" ? r["id"].trim() : "";
  const pixObj = r["pix"] && typeof r["pix"] === "object" ? (r["pix"] as Record<string, unknown>) : null;
  const pixCode = typeof pixObj?.["code"] === "string" ? pixObj["code"].trim() : "";
  if (!id || !/^[A-Za-z0-9_-]{4,120}$/.test(id) || !pixCode) return null;

  const qrUrl = typeof pixObj?.["qr_url"] === "string" ? pixObj["qr_url"].trim() || null : null;
  const checkoutUrl = typeof r["checkout_url"] === "string" ? r["checkout_url"].trim() || null : null;
  const expiresAt = typeof r["expires_at"] === "string" ? r["expires_at"].trim() || null : null;

  return {
    transactionId: id,
    pixCode,
    qrUrl,
    checkoutUrl,
    status: mapHideFyStatus(r["status"]),
    expiresAt,
  };
}

export function parseHideFyStatusResponse(raw: unknown): NormalizedPixStatus {
  if (!raw || typeof raw !== "object") return "PENDING";
  const r = raw as Record<string, unknown>;
  return mapHideFyStatus(r["status"]);
}

/**
 * Verifies HideFy's `X-HideFy-Signature` header (`t=<unix>,v1=<hmac-sha256 hex>`)
 * calculated over `${t}.${rawBody}`, with replay-protection tolerance (default 300s).
 */
export function verifyHideFySignature(
  header: string | null,
  rawBody: string,
  secret: string,
  toleranceSec = 300,
  nowMs = Date.now(),
): boolean {
  if (!header || !secret) return false;
  const parts: Record<string, string> = {};
  for (const segment of header.split(",")) {
    const eq = segment.indexOf("=");
    if (eq <= 0) continue;
    const key = segment.slice(0, eq).trim();
    const val = segment.slice(eq + 1).trim();
    if (key && val) parts[key] = val;
  }

  const t = Number(parts["t"]);
  const v1 = parts["v1"] || "";
  if (!Number.isFinite(t) || t <= 0 || !/^[0-9a-f]{64}$/i.test(v1)) return false;
  if (Math.abs(nowMs / 1000 - t) > toleranceSec) return false;

  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest();
  const given = Buffer.from(v1, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// Track HideFy webhook deliveries (X-HideFy-Delivery-Id) with bounded memory for idempotency.
const MAX_HIDEFY_DELIVERIES = 1000;
const processedHideFyDeliveries = new Set<string>();

export function claimHideFyDeliveryId(deliveryId: string | null): boolean {
  if (!deliveryId) return true;
  if (processedHideFyDeliveries.has(deliveryId)) return false;
  if (processedHideFyDeliveries.size >= MAX_HIDEFY_DELIVERIES) {
    const oldest = processedHideFyDeliveries.values().next().value;
    if (oldest) processedHideFyDeliveries.delete(oldest);
  }
  processedHideFyDeliveries.add(deliveryId);
  return true;
}

export function clearHideFyDeliveryCacheForTests(): void {
  processedHideFyDeliveries.clear();
}

/**
 * Enforces HideFy charge lifecycle monotonicity:
 * Once a charge is PAID, late out-of-order `expired` or `failed` webhooks must NOT revert it.
 * Only `refunded` (explicit refund event) can transition a PAID charge to CANCELLED.
 */
export function shouldApplyHideFyStatusTransition(
  current: NormalizedPixStatus | null,
  incoming: NormalizedPixStatus,
  eventType?: string,
): boolean {
  if (!current || current === "PENDING") return true;
  if (current === "PAID") {
    return eventType?.trim().toLowerCase() === "charge.refunded" && incoming === "CANCELLED";
  }
  // HideFy docs: expired or failed can still become paid if acquirer confirms late.
  if ((current === "CANCELLED" || current === "FAILED") && incoming === "PAID") {
    return true;
  }
  return false;
}
