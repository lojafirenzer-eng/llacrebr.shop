// Webhook-first payment confirmation for VizzionPay.
// VizzionPay blocks repeated status queries ("polling bloqueado") and asks integrators to rely on the
// callbackUrl webhook, using GET /gateway/transactions only as an occasional fallback.
//
// - The webhook stores a *hint* per transaction (never trusted alone to mark an order as paid).
// - The status route answers from the cache; when a webhook hint says the status changed it confirms it
//   with ONE query to VizzionPay; otherwise it only queries on a slow, capped schedule.
// The cache is in memory (per server instance), so the paced fallback is what guarantees confirmation
// when the webhook lands on another instance.

export type ScreenStatus = "PENDING" | "PAID" | "FAILED" | "CANCELLED";

type Record_ = {
  status: ScreenStatus; // last status confirmed by a query to VizzionPay
  hint: ScreenStatus | null; // last status announced by a webhook, not yet confirmed
  firstSeenAt: number;
  lastCheckAt: number;
  checks: number;
};

// Fallback schedule: first query 60 s after the screen starts asking, then every 90 s, at most 8 queries.
export const VIZZION_FIRST_CHECK_MS = 60_000;
export const VIZZION_CHECK_EVERY_MS = 90_000;
export const VIZZION_MAX_CHECKS = 8;

const store = new Map<string, Record_>();

function rec(id: string, now: number): Record_ {
  let r = store.get(id);
  if (!r) {
    r = { status: "PENDING", hint: null, firstSeenAt: now, lastCheckAt: 0, checks: 0 };
    store.set(id, r);
    if (store.size > 5000) store.delete(store.keys().next().value as string);
  }
  return r;
}

export function vizzionScreenStatus(status: unknown): ScreenStatus {
  const s = String(status || "PENDING").toUpperCase();
  if (s === "COMPLETED" || s === "PAID" || s === "APPROVED") return "PAID";
  if (s === "EXPIRED" || s === "CANCELED" || s === "CANCELLED") return "CANCELLED";
  if (s === "FAILED" || s === "REJECTED" || s === "REFUNDED" || s === "CHARGED_BACK" || s === "ERROR") return "FAILED";
  return "PENDING";
}

export type WebhookResult = { ok: true; id: string; hint: ScreenStatus } | { ok: false; reason: "shape" | "token" };

/** Reads a VizzionPay payment webhook ({ event, token, transaction: { id, status } }). */
export function recordVizzionWebhook(body: unknown, expectedToken: string | undefined, now = Date.now()): WebhookResult {
  const b = body as { token?: unknown; transaction?: { id?: unknown; status?: unknown } } | null;
  const id = b?.transaction?.id;
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{4,80}$/.test(id)) return { ok: false, reason: "shape" };
  if (expectedToken && String(b?.token ?? "") !== expectedToken) return { ok: false, reason: "token" };
  const hint = vizzionScreenStatus(b?.transaction?.status);
  const r = rec(id, now);
  if (r.status === "PENDING") r.hint = hint;
  return { ok: true, id, hint };
}

export function recordVizzionCreated(id: string, status: ScreenStatus, now = Date.now()) {
  rec(id, now).status = status;
}

export type NextStep = { answer: ScreenStatus } | { query: true };

/** Decides whether the status route may ask VizzionPay now, or must answer from the cache. */
export function vizzionNextStep(id: string, now = Date.now()): NextStep {
  const r = rec(id, now);
  if (r.status !== "PENDING") return { answer: r.status };
  // A webhook announced a change: confirm it right away with one query.
  if (r.hint && r.hint !== "PENDING") return { query: true };
  if (r.checks >= VIZZION_MAX_CHECKS) return { answer: "PENDING" };
  const due = r.checks === 0 ? r.firstSeenAt + VIZZION_FIRST_CHECK_MS : r.lastCheckAt + VIZZION_CHECK_EVERY_MS;
  return now >= due ? { query: true } : { answer: "PENDING" };
}

/** Stores the outcome of a query to VizzionPay (null = query failed / rate limited). */
export function markVizzionChecked(id: string, status: ScreenStatus | null, now = Date.now()): ScreenStatus {
  const r = rec(id, now);
  r.checks += 1;
  r.lastCheckAt = now;
  r.hint = null;
  if (status) r.status = status;
  return r.status;
}

export function _resetVizzionStatusStore() {
  store.clear();
}
