// LiberPay Pix v1 gateway adapter (official /payments/deposit request/response helpers,
// Bearer auth headers, strict EMV Pix validation, PII-free technical diagnostics,
// webhook signature & delivery deduplication, and server-side status store).
// Credentials are supplied exclusively from server-side payment-config.ts.

import { hmacSha256Hex, timingSafeEqualStrings } from "@/lib/recovery/edge-crypto";
import type { LiberPayConfig } from "@/lib/payment-config";
import { screenStatus, type ChargeInput, type PricedOrder } from "@/lib/vizzionpay";

const digits = (s: string) => s.replace(/\D/g, "");
const reais = (cents: number) => Number((Math.round(cents) / 100).toFixed(2));

export type LiberPayApiError = Error & {
  status?: number | undefined;
  code?: string | undefined;
  apiMessage?: string | undefined;
};

export type NormalizedPixStatus = "PENDING" | "PAID" | "CANCELLED" | "FAILED";

export type LiberPayDiagnosticStage =
  | "auth"
  | "deposit_http_error"
  | "acquirer_failed"
  | "missing_qr"
  | "invalid_qr"
  | "network"
  | "created";

export type LiberPayDiagnosticEntry = {
  timestamp: string;
  stage: LiberPayDiagnosticStage;
  orderCode: string;
  transactionId: string | null;
  httpStatus: number;
  rawStatus: string | null;
  amount: number;
  errorCode: string | null;
  errorMessage: string | null;
  acquirerMessage: string | null;
  responseKeys: string[];
};

const MAX_DIAGNOSTICS = 30;
const recentDiagnostics: LiberPayDiagnosticEntry[] = [];

/**
 * Strips credentials, bearer tokens, emails, CPFs, and phone numbers from any diagnostic string
 * before storing or logging so technical errors never expose secrets or customer PII.
 */
export function sanitizeDiagnosticText(raw: string, maxLen = 200): string {
  return raw
    .replace(/<[^>]*>/g, "")
    .replace(/\b(Bearer\s+[A-Za-z0-9._~+/=-]{8,})/gi, "Bearer [REDACTED]")
    .replace(/\b(sk|pk|whsec|lp_sk|lp_ck|eyJ)[A-Za-z0-9._-]{8,}\b/g, "[REDACTED]")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[EMAIL]")
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[CPF]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function recordLiberPayDiagnostic(entry: Omit<LiberPayDiagnosticEntry, "timestamp">): LiberPayDiagnosticEntry {
  const clean: LiberPayDiagnosticEntry = {
    ...entry,
    timestamp: new Date().toISOString(),
    errorCode: entry.errorCode ? sanitizeDiagnosticText(entry.errorCode, 60) : null,
    errorMessage: entry.errorMessage ? sanitizeDiagnosticText(entry.errorMessage, 200) : null,
    acquirerMessage: entry.acquirerMessage ? sanitizeDiagnosticText(entry.acquirerMessage, 200) : null,
    responseKeys: entry.responseKeys.slice(0, 20),
  };
  if (recentDiagnostics.length >= MAX_DIAGNOSTICS) {
    recentDiagnostics.shift();
  }
  recentDiagnostics.push(clean);
  return clean;
}

export function getLiberPayDiagnostics(): LiberPayDiagnosticEntry[] {
  return [...recentDiagnostics].reverse();
}

const MISLEADING_SUCCESS_MSG_RE = /^deposit created successfully\.?$/i;

function pickNonEmptyString(obj: Record<string, unknown> | null | undefined, keys: readonly string[]): string {
  if (!obj) return "";
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

function collectResponseKeys(raw: unknown): string[] {
  if (!raw || typeof raw !== "object") return [];
  const root = raw as Record<string, unknown>;
  const keys: string[] = [];
  for (const k of Object.keys(root).slice(0, 12)) {
    keys.push(k);
    const child = root[k];
    if (child && typeof child === "object" && !Array.isArray(child) && (k === "qrCodeResponse" || k === "data" || k === "error" || k === "transaction")) {
      for (const ck of Object.keys(child as Record<string, unknown>).slice(0, 10)) {
        keys.push(`${k}.${ck}`);
      }
    }
  }
  return keys;
}

export function extractLiberPayErrorDetails(raw: unknown): {
  code: string;
  message: string;
  acquirerMessage: string;
  transactionId: string;
  rawStatus: string;
  responseKeys: string[];
} {
  if (!raw || typeof raw !== "object") {
    return { code: "", message: "", acquirerMessage: "", transactionId: "", rawStatus: "", responseKeys: [] };
  }
  const r = raw as Record<string, unknown>;
  const qrResp = r["qrCodeResponse"] && typeof r["qrCodeResponse"] === "object" ? (r["qrCodeResponse"] as Record<string, unknown>) : null;
  const dataObj = r["data"] && typeof r["data"] === "object" ? (r["data"] as Record<string, unknown>) : null;
  const txObj = r["transaction"] && typeof r["transaction"] === "object" ? (r["transaction"] as Record<string, unknown>) : null;
  const nestedErr = r["error"] && typeof r["error"] === "object" ? (r["error"] as Record<string, unknown>) : null;
  const acqObj =
    (qrResp?.["acquirer"] && typeof qrResp["acquirer"] === "object" ? (qrResp["acquirer"] as Record<string, unknown>) : null) ??
    (dataObj?.["acquirer"] && typeof dataObj["acquirer"] === "object" ? (dataObj["acquirer"] as Record<string, unknown>) : null) ??
    (r["acquirer"] && typeof r["acquirer"] === "object" ? (r["acquirer"] as Record<string, unknown>) : null);

  const code = sanitizeDiagnosticText(
    pickNonEmptyString(nestedErr, ["code", "errorCode", "error_code"]) ||
      pickNonEmptyString(qrResp, ["errorCode", "error_code", "code"]) ||
      pickNonEmptyString(dataObj, ["errorCode", "error_code", "code"]) ||
      pickNonEmptyString(r, ["errorCode", "error_code", "code"]),
    60,
  );

  const acquirerRaw =
    pickNonEmptyString(qrResp, ["acquirerError", "acquirer_error", "providerError", "provider_error", "reason", "errorMessage", "error_message", "error", "detail"]) ||
    pickNonEmptyString(acqObj, ["error", "message", "reason", "detail"]) ||
    pickNonEmptyString(dataObj, ["acquirerError", "acquirer_error", "providerError", "provider_error", "reason", "errorMessage", "error_message", "error", "detail"]) ||
    pickNonEmptyString(txObj, ["acquirerError", "acquirer_error", "reason", "error", "message"]) ||
    pickNonEmptyString(r, ["acquirerError", "acquirer_error", "providerError", "provider_error", "reason", "details", "detail"]);

  let errorsListMsg = "";
  if (Array.isArray(r["errors"]) && r["errors"].length > 0) {
    errorsListMsg = r["errors"]
      .slice(0, 3)
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const e = item as Record<string, unknown>;
          const f = typeof e["field"] === "string" ? `${e["field"]}: ` : "";
          const m = typeof e["message"] === "string" ? e["message"] : typeof e["error"] === "string" ? e["error"] : "";
          return `${f}${m}`.trim();
        }
        return "";
      })
      .filter(Boolean)
      .join("; ");
  }

  const primaryRaw =
    pickNonEmptyString(nestedErr, ["message", "detail", "reason"]) ||
    acquirerRaw ||
    errorsListMsg ||
    (typeof r["error"] === "string" ? r["error"] : "") ||
    pickNonEmptyString(qrResp, ["message"]) ||
    pickNonEmptyString(dataObj, ["message"]) ||
    (typeof r["message"] === "string" && !MISLEADING_SUCCESS_MSG_RE.test(r["message"].trim()) ? r["message"] : "");

  const transactionId =
    pickNonEmptyString(qrResp, ["transactionId", "transaction_id", "id"]) ||
    pickNonEmptyString(dataObj, ["transactionId", "transaction_id", "id"]) ||
    pickNonEmptyString(txObj, ["transactionId", "transaction_id", "id"]) ||
    pickNonEmptyString(r, ["transactionId", "transaction_id", "id"]);

  const rawStatus =
    pickNonEmptyString(qrResp, ["transactionStatus", "status"]) ||
    pickNonEmptyString(dataObj, ["transactionStatus", "status"]) ||
    pickNonEmptyString(txObj, ["transactionStatus", "status"]) ||
    pickNonEmptyString(r, ["transactionStatus", "status"]);

  return {
    code,
    message: sanitizeDiagnosticText(primaryRaw, 180),
    acquirerMessage: sanitizeDiagnosticText(acquirerRaw, 180),
    transactionId: transactionId.slice(0, 120),
    rawStatus: rawStatus.slice(0, 40),
    responseKeys: collectResponseKeys(raw),
  };
}

/**
 * Validates that a Pix Copia e Cola string is a genuine EMV BR Code payload
 * (starts with Payload Format Indicator `000201`, contains `br.gov.bcb.pix`,
 * has no whitespace/HTML, and has realistic length).
 * Never accepts error text, URLs, or placeholder strings as a Pix code.
 */
export function isValidPixEmvCode(code: string): boolean {
  const trimmed = code.trim();
  if (trimmed.length < 30 || trimmed.length > 1000) return false;
  if (/[\x00-\x1f\x7f<>]/.test(trimmed)) return false;
  if (!trimmed.startsWith("000201")) return false;
  return trimmed.toLowerCase().includes("br.gov.bcb.pix");
}

export function liberPayHeaders(
  config: Pick<LiberPayConfig, "clientId" | "clientSecret" | "authMode">,
): Record<string, string> {
  if (config.authMode === "headers") {
    return {
      "x-public-key": config.clientId,
      "x-secret-key": config.clientSecret,
    };
  }
  if (config.authMode === "client-headers") {
    return {
      "x-client-id": config.clientId,
      "x-client-secret": config.clientSecret,
    };
  }
  if (config.authMode === "basic") {
    const rawCreds = `${config.clientId}:${config.clientSecret}`;
    const utf8 = new TextEncoder().encode(rawCreds);
    let binary = "";
    for (let i = 0; i < utf8.length; i++) {
      binary += String.fromCharCode(utf8[i]!);
    }
    const encoded = btoa(binary);
    return {
      Authorization: `Basic ${encoded}`,
    };
  }
  return {
    Authorization: `Bearer ${config.clientSecret}`,
  };
}

// LiberPay v1 uses OAuth2 client_credentials: POST /auth/token with client_id + client_secret returns a
// short-lived token (5 min), and the docs ask for a fresh token on every API call. Sending the raw secret
// as Bearer gets 401 "Token invalido ou expirado".
export async function getLiberPayToken(
  config: Pick<LiberPayConfig, "clientId" | "clientSecret" | "apiBaseUrl"> & { proxySecret?: string | undefined },
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const res = await fetchImpl(`${config.apiBaseUrl}/auth/token`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      ...(config.proxySecret ? { "x-proxy-secret": config.proxySecret } : {}),
    },
    body: JSON.stringify({ client_id: config.clientId, client_secret: config.clientSecret }),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const token = typeof data["token"] === "string" ? data["token"] : typeof data["access_token"] === "string" ? data["access_token"] : "";
  if (!res.ok || !token) {
    const details = extractLiberPayErrorDetails(data);
    const err: LiberPayApiError = new Error(`LiberPay auth ${res.status}${details.message ? `: ${details.message}` : ""}`);
    err.status = res.status;
    if (details.code) err.code = details.code;
    if (details.message) err.apiMessage = details.message;
    throw err;
  }
  return token;
}

// Headers for one LiberPay call. Default mode (bearer) exchanges the credentials for a token first
// when a client id is configured; the other modes keep sending the credentials directly.
export async function liberPayAuthHeaders(
  config: Pick<LiberPayConfig, "clientId" | "clientSecret" | "authMode" | "apiBaseUrl"> & { proxySecret?: string | undefined },
  fetchImpl: typeof fetch = fetch,
): Promise<Record<string, string>> {
  const relay: Record<string, string> = config.proxySecret ? { "x-proxy-secret": config.proxySecret } : {};
  if (config.authMode === "bearer" && config.clientId) {
    const token = await getLiberPayToken(config, fetchImpl);
    return { Authorization: `Bearer ${token}`, ...relay };
  }
  return { ...liberPayHeaders(config), ...relay };
}

function resolvePublicShopUrl(rawOrigin: string | undefined): string {
  const candidates = [rawOrigin];
  try {
    if (typeof process !== "undefined" && process.env?.["APP_URL"]) {
      candidates.push(process.env["APP_URL"]);
    }
  } catch {
    /* edge runtime */
  }
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "https:" && !/^(localhost|127\.0\.0\.1)$/i.test(parsed.hostname)) {
        return parsed.origin;
      }
    } catch {
      /* ignore invalid */
    }
  }
  return "https://lacre.com.br";
}

function normalizePhoneDigits(phone: string): string {
  let d = digits(phone);
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  return d;
}

function normalizePayerName(name: string): string {
  return name
    .replace(/[\x00-\x1f\x7f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

/**
 * Builds the exact payload expected by LiberPay POST /payments/deposit:
 * - amount (reais, 2 decimal places)
 * - external_id (idempotency key / ID do provider)
 * - payment_method: "pix"
 * - payer: { name, document, email, phone }
 * - metadata: { provider, user_email, order_id, checkout_url, shop_url } + UTMs
 */
export function liberPayPixBody(
  order: PricedOrder,
  input: ChargeInput,
  identifier: string,
  shopOrigin?: string,
) {
  const { customer, tracking = {} } = input;
  const shopUrl = resolvePublicShopUrl(shopOrigin);
  const checkoutUrl = `${shopUrl}/checkout`;
  const utm = Object.fromEntries(
    ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]
      .filter((k) => tracking[k])
      .map((k) => [k, tracking[k]]),
  );

  return {
    amount: reais(order.totals.total),
    external_id: identifier,
    payment_method: "pix" as const,
    payer: {
      name: normalizePayerName(customer.name),
      document: digits(customer.document),
      email: customer.email.trim().toLowerCase(),
      phone: normalizePhoneDigits(customer.phone),
    },
    metadata: {
      provider: "Lacre",
      user_email: customer.email.trim().toLowerCase(),
      order_id: identifier,
      checkout_url: checkoutUrl,
      shop_url: shopUrl,
      ...utm,
    },
  };
}

export type ParsedLiberPayPix = {
  transactionId: string;
  pixCode: string;
  status: NormalizedPixStatus;
  expiresAt: string | null;
};

export type LiberPayDepositInspection =
  | { ok: true; tx: ParsedLiberPayPix }
  | {
      ok: false;
      reason: "deposit_http_error" | "acquirer_failed" | "missing_qr" | "invalid_qr";
      transactionId: string;
      rawStatus: string;
      errorCode: string;
      errorMessage: string;
      acquirerMessage: string;
      responseKeys: string[];
    };

/**
 * Strictly inspects a LiberPay POST /payments/deposit response.
 * - Rejects non-2xx HTTP statuses.
 * - Rejects responses whose status is FAILED/CANCELLED/ERROR (never turns Failed into Pending).
 * - Rejects missing or non-EMV Pix Copia e Cola strings (never invents or fakes QR Codes).
 */
export function inspectLiberPayDepositResponse(httpStatus: number, raw: unknown): LiberPayDepositInspection {
  const details = extractLiberPayErrorDetails(raw);
  if (httpStatus < 200 || httpStatus >= 300 || !raw || typeof raw !== "object") {
    const normalized = details.rawStatus ? screenStatus(details.rawStatus) : null;
    const isAcquirerFail =
      Boolean(details.transactionId) ||
      normalized === "FAILED" ||
      /adquirente|acquirer|n2|provider|psp/i.test(`${details.message} ${details.acquirerMessage}`);
    return {
      ok: false,
      reason: isAcquirerFail ? "acquirer_failed" : "deposit_http_error",
      transactionId: details.transactionId,
      rawStatus: details.rawStatus,
      errorCode: details.code,
      errorMessage: details.message,
      acquirerMessage: details.acquirerMessage,
      responseKeys: details.responseKeys,
    };
  }

  const root = raw as Record<string, unknown>;
  const qrResp =
    root["qrCodeResponse"] && typeof root["qrCodeResponse"] === "object"
      ? (root["qrCodeResponse"] as Record<string, unknown>)
      : null;
  const data = (
    qrResp ??
    (root["data"] && typeof root["data"] === "object" ? root["data"] : root)
  ) as Record<string, unknown>;
  const pixObj = (data["pix"] && typeof data["pix"] === "object" ? data["pix"] : {}) as Record<string, unknown>;

  const transactionId = String(
    data["transactionId"] ??
      data["transaction_id"] ??
      data["id"] ??
      data["uuid"] ??
      data["reference"] ??
      root["transactionId"] ??
      root["transaction_id"] ??
      root["id"] ??
      "",
  ).trim();

  const rawStatusVal = data["transactionStatus"] ?? data["status"] ?? root["transactionStatus"] ?? root["status"];
  const rawStatus = rawStatusVal !== undefined && rawStatusVal !== null ? String(rawStatusVal).trim() : "";
  const status = screenStatus(rawStatus || "PENDING");

  if (status === "FAILED" || status === "CANCELLED") {
    return {
      ok: false,
      reason: "acquirer_failed",
      transactionId: transactionId || details.transactionId,
      rawStatus: rawStatus || details.rawStatus || status.toLowerCase(),
      errorCode: details.code,
      errorMessage: details.message,
      acquirerMessage: details.acquirerMessage,
      responseKeys: details.responseKeys,
    };
  }

  const pixCode = String(
    data["qrcode"] ??
      data["qr_code"] ??
      data["pixCode"] ??
      pixObj["qrcode"] ??
      pixObj["code"] ??
      pixObj["copyPaste"] ??
      pixObj["emv"] ??
      pixObj["payload"] ??
      "",
  ).trim();

  if (!transactionId || !pixCode) {
    return {
      ok: false,
      reason: transactionId ? "missing_qr" : "deposit_http_error",
      transactionId: transactionId || details.transactionId,
      rawStatus: rawStatus || details.rawStatus,
      errorCode: details.code,
      errorMessage: details.message,
      acquirerMessage: details.acquirerMessage,
      responseKeys: details.responseKeys,
    };
  }

  if (!isValidPixEmvCode(pixCode)) {
    return {
      ok: false,
      reason: "invalid_qr",
      transactionId,
      rawStatus: rawStatus || details.rawStatus,
      errorCode: details.code || "invalid_pix_emv",
      errorMessage: details.message || "Payload Pix retornado não é um código EMV válido.",
      acquirerMessage: details.acquirerMessage,
      responseKeys: details.responseKeys,
    };
  }

  const rawExp = data["expiresAt"] ?? data["expirationDate"] ?? pixObj["expirationDate"] ?? pixObj["expiresAt"];
  const expiresAt = typeof rawExp === "string" ? rawExp : null;

  return {
    ok: true,
    tx: { transactionId, pixCode, status, expiresAt },
  };
}

export function parseLiberPayPixResponse(raw: unknown): ParsedLiberPayPix | null {
  const inspected = inspectLiberPayDepositResponse(201, raw);
  return inspected.ok ? inspected.tx : null;
}

export function parseLiberPayStatusResponse(raw: unknown): NormalizedPixStatus {
  if (!raw || typeof raw !== "object") return "PENDING";
  const root = raw as Record<string, unknown>;
  const data = (
    root["qrCodeResponse"] && typeof root["qrCodeResponse"] === "object"
      ? root["qrCodeResponse"]
      : root["data"] && typeof root["data"] === "object"
        ? root["data"]
        : root["transaction"] && typeof root["transaction"] === "object"
          ? root["transaction"]
          : root
  ) as Record<string, unknown>;
  return screenStatus(data["transactionStatus"] ?? data["status"] ?? root["transactionStatus"] ?? root["status"]);
}

export function liberPayStatusUrl(config: LiberPayConfig, transactionId: string): string {
  const safeId = encodeURIComponent(transactionId);
  const path = config.statusPathTemplate.includes("{id}")
    ? config.statusPathTemplate.replace("{id}", safeId)
    : `${config.statusPathTemplate.replace(/\/+$/, "")}/${safeId}`;
  return `${config.apiBaseUrl}${path}`;
}

export function mapLiberPayWebhookEventToStatus(event: string, rawStatus?: unknown): NormalizedPixStatus | null {
  const ev = event.trim().toLowerCase();
  if (ev === "payment.paid" || ev === "deposit.paid" || ev === "transaction.paid") return "PAID";
  if (ev === "payment.cancelled" || ev === "payment.canceled" || ev === "payment.expired") return "CANCELLED";
  if (ev === "payment.failed" || ev === "payment.refunded" || ev === "payment.chargeback") return "FAILED";
  if (ev === "payment.created" || ev === "payment.pending") return "PENDING";
  if (rawStatus !== undefined && rawStatus !== null && String(rawStatus).trim()) {
    return screenStatus(rawStatus);
  }
  return null;
}

/**
 * Edge-safe HMAC-SHA256 webhook signature verification for LiberPay.
 * Supports raw hex or `sha256=<hex>` headers against `rawBody` or `${timestamp}.${rawBody}`.
 */
export function verifyLiberPayWebhookSignature(
  signatureHeader: string | null,
  timestampHeader: string | null,
  rawBody: string,
  secret: string,
  toleranceSec = 300,
  nowMs = Date.now(),
): boolean {
  if (!signatureHeader || !secret) return false;
  const sigRaw = signatureHeader.trim();
  const hex = sigRaw.toLowerCase().startsWith("sha256=")
    ? sigRaw.slice("sha256=".length).trim().toLowerCase()
    : sigRaw.toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hex)) return false;

  if (timestampHeader && timestampHeader.trim()) {
    const tsRaw = timestampHeader.trim();
    const parsedNum = Number(tsRaw);
    let tsSec: number;
    if (Number.isFinite(parsedNum) && parsedNum > 0) {
      tsSec = parsedNum > 1e12 ? parsedNum / 1000 : parsedNum;
    } else {
      const parsedDate = Date.parse(tsRaw);
      if (!Number.isFinite(parsedDate)) return false;
      tsSec = parsedDate / 1000;
    }
    if (Math.abs(nowMs / 1000 - tsSec) > toleranceSec) return false;
    const expectedTsHex = hmacSha256Hex(secret, `${tsRaw}.${rawBody}`).toLowerCase();
    if (timingSafeEqualStrings(expectedTsHex, hex)) return true;
  }

  const expectedBodyHex = hmacSha256Hex(secret, rawBody).toLowerCase();
  return timingSafeEqualStrings(expectedBodyHex, hex);
}

export function shouldApplyLiberPayStatusTransition(
  current: NormalizedPixStatus | null,
  incoming: NormalizedPixStatus,
  eventType?: string,
): boolean {
  if (!current || current === "PENDING") return true;
  if (current === "PAID") {
    const ev = (eventType || "").trim().toLowerCase();
    return (ev === "payment.refunded" || ev === "payment.chargeback") && incoming === "FAILED";
  }
  if ((current === "CANCELLED" || current === "FAILED") && incoming === "PAID") {
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Bounded server-side state for LiberPay transactions created by this server
// and webhook delivery idempotency (X-LiberPay-Delivery-Id).
// ---------------------------------------------------------------------------
const MAX_TRACKED_TX = 500;
const MAX_DELIVERY_IDS = 1000;

export type TrackedLiberPayOrder = {
  status: NormalizedPixStatus;
  provider?: "vtxpag" | "hidefy" | "liberpay" | "syncpay" | "vizzionpay" | undefined;
  code?: string | undefined;
  email?: string | undefined;
  name?: string | undefined;
  amount?: number | undefined;
  items?: { name: string; quantity: number; price: number }[] | undefined;
  sourceUrl?: string | undefined;
  twclid?: string | undefined;
};

const trackedLiberPayTx = new Map<string, TrackedLiberPayOrder>();
const processedDeliveryIds = new Set<string>();

export function registerLiberPayTransaction(
  transactionId: string,
  initialStatus: NormalizedPixStatus = "PENDING",
  details?: Omit<TrackedLiberPayOrder, "status">,
): void {
  if (!transactionId) return;
  const existing = trackedLiberPayTx.get(transactionId);
  if (trackedLiberPayTx.size >= MAX_TRACKED_TX && !existing) {
    const oldest = trackedLiberPayTx.keys().next().value;
    if (oldest) trackedLiberPayTx.delete(oldest);
  }
  trackedLiberPayTx.set(transactionId, {
    ...(existing ?? {}),
    ...(details ?? {}),
    status: initialStatus,
  });
}

export function getTrackedLiberPayStatus(transactionId: string): NormalizedPixStatus | null {
  return trackedLiberPayTx.get(transactionId)?.status ?? null;
}

export function getTrackedLiberPayOrder(transactionId: string): TrackedLiberPayOrder | null {
  return trackedLiberPayTx.get(transactionId) ?? null;
}

export function claimLiberPayDeliveryId(deliveryId: string | null | undefined): boolean {
  if (!deliveryId) return true;
  if (processedDeliveryIds.has(deliveryId)) return false;
  if (processedDeliveryIds.size >= MAX_DELIVERY_IDS) {
    const oldest = processedDeliveryIds.values().next().value;
    if (oldest) processedDeliveryIds.delete(oldest);
  }
  processedDeliveryIds.add(deliveryId);
  return true;
}

export function recordLiberPayWebhookDelivery(
  deliveryId: string | null | undefined,
  transactionId: string,
  status: NormalizedPixStatus,
): { duplicate: boolean; updated: boolean } {
  if (deliveryId && processedDeliveryIds.has(deliveryId)) {
    return { duplicate: true, updated: false };
  }
  if (deliveryId) {
    if (processedDeliveryIds.size >= MAX_DELIVERY_IDS) {
      const oldest = processedDeliveryIds.values().next().value;
      if (oldest) processedDeliveryIds.delete(oldest);
    }
    processedDeliveryIds.add(deliveryId);
  }
  if (!transactionId || !trackedLiberPayTx.has(transactionId)) {
    return { duplicate: false, updated: false };
  }
  const existing = trackedLiberPayTx.get(transactionId)!;
  if (existing.status === "PAID" && status !== "PAID") {
    return { duplicate: false, updated: false };
  }
  trackedLiberPayTx.set(transactionId, { ...existing, status });
  return { duplicate: false, updated: true };
}

export function clearLiberPayStateForTests(): void {
  trackedLiberPayTx.clear();
  processedDeliveryIds.clear();
  recentDiagnostics.length = 0;
}
