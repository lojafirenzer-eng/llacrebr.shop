// SyncPay Pix adapter: token Bearer (1 h, em cache), criação de cobrança, consulta de status e webhook assinado.
// Credenciais vêm só do servidor (payment-config.ts). Nunca logar client_secret, token ou segredo do webhook.

import { createHmac, timingSafeEqual } from "node:crypto";
import type { SyncPayConfig } from "@/lib/payment-config";
import type { ChargeInput, PricedOrder } from "@/lib/vizzionpay";
import type { NormalizedPixStatus } from "@/lib/liberpay";

const digits = (s: string) => s.replace(/\D/g, "");

let cachedToken: { value: string; expiresAt: number; key: string } | null = null;

export async function getSyncPayToken(cfg: SyncPayConfig, fetchImpl: typeof fetch = fetch): Promise<string> {
  const key = `${cfg.clientId}:${cfg.apiBaseUrl}`;
  const now = Date.now();
  if (cachedToken && cachedToken.key === key && cachedToken.expiresAt - 120_000 > now) return cachedToken.value;
  const res = await fetchImpl(`${cfg.apiBaseUrl}/auth-token`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ client_id: cfg.clientId, client_secret: cfg.clientSecret }),
  });
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok || typeof data?.access_token !== "string") {
    const err = new Error(`SyncPay auth ${res.status}`);
    (err as any).status = res.status;
    throw err;
  }
  const ttl = Number(data.expires_in) > 0 ? Number(data.expires_in) * 1000 : 3_600_000;
  cachedToken = { value: data.access_token, expiresAt: now + ttl, key };
  return cachedToken.value;
}

export function clearSyncPayTokenCache(): void {
  cachedToken = null;
}

export async function syncPayAuthHeaders(cfg: SyncPayConfig, fetchImpl: typeof fetch = fetch): Promise<Record<string, string>> {
  return { authorization: `Bearer ${await getSyncPayToken(cfg, fetchImpl)}` };
}

export function syncPayPixBody(order: PricedOrder, input: ChargeInput, code: string) {
  const { customer } = input;
  const phone = digits(customer.phone || "");
  const normalizedPhone = phone.length > 11 && phone.startsWith("55") ? phone.slice(2) : phone;
  const doc = digits(customer.document || "");
  return {
    amount: Math.round(order.totals.total) / 100,
    description: `Pedido ${code}`.slice(0, 120),
    client: {
      name: customer.name.trim(),
      email: customer.email.trim(),
      ...(doc ? { document: doc } : {}),
      ...(normalizedPhone.length === 10 || normalizedPhone.length === 11 ? { phone: normalizedPhone } : {}),
    },
  };
}

export type ParsedSyncPayPix = { transactionId: string; pixCode: string; status: NormalizedPixStatus };

export function parseSyncPayPixResponse(raw: unknown): ParsedSyncPayPix | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const pixCode = typeof r["pix_code"] === "string" ? r["pix_code"].trim() : "";
  const id = typeof r["identifier"] === "string" ? r["identifier"].trim() : "";
  if (!pixCode || !id || !/^[A-Za-z0-9_-]{4,120}$/.test(id)) return null;
  return { transactionId: id, pixCode, status: "PENDING" };
}

export function mapSyncPayStatus(raw: unknown): NormalizedPixStatus {
  const s = String(raw ?? "").toLowerCase();
  if (s === "completed" || s === "paid" || s === "approved") return "PAID";
  if (s === "failed" || s === "refused" || s === "expired" || s === "processing_error" || s === "anti_fraud_blocked") return "FAILED";
  if (s === "refunded" || s === "chargeback" || s === "cancelled" || s === "canceled") return "CANCELLED";
  return "PENDING"; // pending, med, refunding, pending_approval...
}

export function parseSyncPayStatusResponse(raw: unknown): NormalizedPixStatus {
  const r = raw as any;
  const inner = r && typeof r === "object" && r.data && typeof r.data === "object" ? r.data : r;
  return mapSyncPayStatus(inner?.status);
}

/** Valida "t=<unix>,v1=<hex>" = HMAC-SHA256("{t}.{corpo bruto}"), tolerância de 300 s. */
export function verifySyncPaySignature(header: string | null, rawBody: string, secret: string, nowMs = Date.now()): boolean {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(",").map((p) => p.trim().split("=") as [string, string]));
  const t = Number(parts["t"]);
  const v1 = parts["v1"] || "";
  if (!Number.isFinite(t) || !/^[0-9a-f]{64}$/i.test(v1)) return false;
  if (Math.abs(nowMs / 1000 - t) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest();
  const given = Buffer.from(v1, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// A SyncPay aceita no máximo 5 consultas de status por transação: limitamos aqui (o webhook confirma o pagamento).
const statusPolls = new Map<string, { n: number; last: number }>();
export function allowSyncPayStatusPoll(id: string, now = Date.now()): boolean {
  const cur = statusPolls.get(id) ?? { n: 0, last: 0 };
  if (cur.n >= 3 || now - cur.last < 60_000) return false;
  if (statusPolls.size >= 1000) {
    const oldest = statusPolls.keys().next().value;
    if (oldest) statusPolls.delete(oldest);
  }
  statusPolls.set(id, { n: cur.n + 1, last: now });
  return true;
}
