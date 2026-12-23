import { readEnv } from "@/lib/recovery/edge-crypto";
import type { ParsedSyncPayOrder } from "./syncpay-parser";
import {
  computeTrackingView,
  generateSimulatedTrackingCode,
  getNextDueEmailEtapa,
  normalizeTrackingCodeInput,
  type EmailEtapa,
  type EmailLogRow,
  type PedidoRow,
  type StatusEnvio,
} from "./tracking";

export class SupabaseConfigError extends Error {
  constructor(message = "Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY nas variáveis de ambiente.") {
    super(message);
    this.name = "SupabaseConfigError";
  }
}

interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
}

export function isSupabaseConfigured(): boolean {
  const url = (readEnv("SUPABASE_URL") || "").trim();
  const key = (readEnv("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  return Boolean(url && key && /^https?:\/\//i.test(url));
}

function getSupabaseConfig(): SupabaseConfig {
  const url = (readEnv("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
  const serviceRoleKey = (readEnv("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  if (!url || !serviceRoleKey || !/^https?:\/\//i.test(url)) {
    throw new SupabaseConfigError();
  }
  return { url, serviceRoleKey };
}

async function supabaseFetch<T>(
  pathWithQuery: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    prefer?: string;
  } = {},
): Promise<T> {
  const { url, serviceRoleKey } = getSupabaseConfig();
  const headers: Record<string, string> = {
    apikey: serviceRoleKey,
    authorization: `Bearer ${serviceRoleKey}`,
    accept: "application/json",
  };
  if (options.body !== undefined) {
    headers["content-type"] = "application/json";
  }
  if (options.prefer) {
    headers["prefer"] = options.prefer;
  }

  const fetchInit: RequestInit = {
    method: options.method ?? "GET",
    headers,
  };
  if (options.body !== undefined) {
    fetchInit.body = JSON.stringify(options.body);
  }
  const res = await fetch(`${url}/rest/v1/${pathWithQuery}`, fetchInit);

  const rawText = await res.text().catch(() => "");
  let data: unknown = null;
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = rawText;
    }
  }

  if (!res.ok) {
    const errMsg =
      data && typeof data === "object" && "message" in data
        ? String((data as Record<string, unknown>)["message"])
        : rawText.slice(0, 260) || `HTTP ${res.status}`;
    throw new Error(`Supabase (${res.status}): ${errMsg}`);
  }

  return data as T;
}

function normalizePedidoRow(raw: Record<string, unknown>): PedidoRow {
  const logsRaw = Array.isArray(raw["email_logs"]) ? raw["email_logs"] : [];
  const email_logs: EmailLogRow[] = logsRaw
    .map((entry): EmailLogRow => {
      const l = entry as Record<string, unknown>;
      return {
        id: String(l["id"] ?? ""),
        pedido_id: String(l["pedido_id"] ?? raw["id"] ?? ""),
        etapa: String(l["etapa"] ?? "confirmacao") as EmailEtapa,
        email_destino: String(l["email_destino"] ?? ""),
        resend_id: typeof l["resend_id"] === "string" ? l["resend_id"] : null,
        status: l["status"] === "erro" ? "erro" : "enviado",
        erro_detalhe: typeof l["erro_detalhe"] === "string" ? l["erro_detalhe"] : null,
        enviado_em: String(l["enviado_em"] ?? new Date().toISOString()),
      };
    })
    .sort((a, b) => Date.parse(a.enviado_em) - Date.parse(b.enviado_em));

  return {
    id: String(raw["id"] ?? ""),
    external_order_id: String(raw["external_order_id"] ?? ""),
    cliente_nome: String(raw["cliente_nome"] ?? "Cliente Lacrê"),
    cliente_email: String(raw["cliente_email"] ?? "").toLowerCase(),
    cliente_telefone: typeof raw["cliente_telefone"] === "string" ? raw["cliente_telefone"] : null,
    amount: Number(raw["amount"] ?? 0),
    status_pagamento: raw["status_pagamento"] === "Pago" ? "Pago" : "Pendente",
    data_pagamento: typeof raw["data_pagamento"] === "string" ? raw["data_pagamento"] : null,
    codigo_rastreio: String(
      raw["codigo_rastreio"] || generateSimulatedTrackingCode(String(raw["external_order_id"] ?? "")),
    ),
    codigo_rastreio_real: Boolean(raw["codigo_rastreio_real"]),
    status_envio: (String(raw["status_envio"] || "Aguardando postagem") as StatusEnvio),
    status_manual: Boolean(raw["status_manual"]),
    updated_at: String(raw["updated_at"] ?? new Date().toISOString()),
    email_logs,
  };
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function listPedidosWithLogs(): Promise<PedidoRow[]> {
  const params = new URLSearchParams({
    select: "*,email_logs(*)",
    order: "data_pagamento.desc.nullslast,updated_at.desc",
  });
  const rows = await supabaseFetch<Record<string, unknown>[]>(`pedidos?${params.toString()}`);
  return (rows ?? []).map(normalizePedidoRow);
}

export async function findPedidoByIdentifier(identifier: string): Promise<PedidoRow | null> {
  const clean = String(identifier || "").trim();
  if (!clean) return null;

  // Query by external_order_id, codigo_rastreio, or id (if UUID) using safe PostgREST filter values
  const escaped = clean.replace(/[(),"]/g, "");
  if (!escaped) return null;

  const filters = [
    `external_order_id.ilike.${escaped}`,
    `codigo_rastreio.ilike.${escaped}`,
  ];
  if (UUID_RE.test(escaped)) {
    filters.push(`id.eq.${escaped}`);
  }

  const params = new URLSearchParams({
    select: "*,email_logs(*)",
    or: `(${filters.join(",")})`,
    limit: "1",
  });
  const rows = await supabaseFetch<Record<string, unknown>[]>(`pedidos?${params.toString()}`);
  return rows?.[0] ? normalizePedidoRow(rows[0]) : null;
}

export async function findPedidosByEmail(email: string): Promise<PedidoRow[]> {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean || !clean.includes("@")) return [];
  const params = new URLSearchParams({
    select: "*,email_logs(*)",
    cliente_email: `ilike.${clean}`,
    order: "data_pagamento.desc.nullslast,updated_at.desc",
  });
  const rows = await supabaseFetch<Record<string, unknown>[]>(`pedidos?${params.toString()}`);
  return (rows ?? []).map(normalizePedidoRow);
}

const VALID_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function rowTimestampMs(row: PedidoRow): number {
  const paidMs = row.data_pagamento ? Date.parse(row.data_pagamento) : NaN;
  if (Number.isFinite(paidMs)) return paidMs;
  const updMs = row.updated_at ? Date.parse(row.updated_at) : NaN;
  return Number.isFinite(updMs) ? updMs : 0;
}

/**
 * Matches a webhook payment notification to an existing checkout order (e.g. PS...)
 * even when VizzionPay omits client.email or identifier and only returns CMX... + amount.
 */
export async function findPendingPedidoMatchForWebhook(params: {
  orderCodeHint?: string | undefined;
  customerEmail?: string | undefined;
  amount: number;
  nowMs?: number | undefined;
}): Promise<PedidoRow | null> {
  const nowMs = params.nowMs ?? Date.now();
  const hint = (params.orderCodeHint || "").trim().toUpperCase();
  if (hint && !hint.startsWith("CMX")) {
    const direct = await findPedidoByIdentifier(hint);
    if (direct) return direct;
  }

  const all = await listPedidosWithLogs();
  const cleanEmail = (params.customerEmail || "").trim().toLowerCase();
  const hasValidEmail = VALID_EMAIL_RE.test(cleanEmail);

  // 1. Exact email match against a recent pending order (within 4 hours)
  if (hasValidEmail) {
    const emailCandidates = all
      .filter(
        (p) =>
          p.status_pagamento === "Pendente" &&
          p.cliente_email.toLowerCase() === cleanEmail &&
          Math.abs(nowMs - rowTimestampMs(p)) <= 4 * 60 * 60 * 1000,
      )
      .sort((a, b) => Math.abs(nowMs - rowTimestampMs(a)) - Math.abs(nowMs - rowTimestampMs(b)));
    if (emailCandidates[0]) return emailCandidates[0];
  }

  // 2. Fallback: exact amount match (±R$ 0.05) against a recent pending checkout order (within 90 min)
  if (Number.isFinite(params.amount) && params.amount > 0) {
    const amountCandidates = all
      .filter(
        (p) =>
          p.status_pagamento === "Pendente" &&
          VALID_EMAIL_RE.test(p.cliente_email) &&
          Math.abs(p.amount - params.amount) <= 0.05 &&
          Math.abs(nowMs - rowTimestampMs(p)) <= 90 * 60 * 1000,
      )
      .sort((a, b) => Math.abs(nowMs - rowTimestampMs(a)) - Math.abs(nowMs - rowTimestampMs(b)));
    if (amountCandidates[0]) return amountCandidates[0];
  }

  return null;
}

export interface UpsertCheckoutOrderInput {
  externalOrderId: string;
  clienteNome?: string | undefined;
  clienteEmail?: string | undefined;
  clienteTelefone?: string | null | undefined;
  amount: number;
  statusPagamento: "Pago" | "Pendente";
  dataPagamentoIso?: string | null | undefined;
}

export async function upsertPedidoFromCheckout(input: UpsertCheckoutOrderInput): Promise<PedidoRow> {
  const cleanExternalId = String(input.externalOrderId || "").trim().toUpperCase().slice(0, 80);
  const existing = await findPedidoByIdentifier(cleanExternalId);
  const nowIso = new Date().toISOString();

  if (existing) {
    const patchBody: Record<string, unknown> = {
      status_pagamento: input.statusPagamento,
      updated_at: nowIso,
    };
    if (input.clienteNome?.trim()) patchBody["cliente_nome"] = input.clienteNome.trim().slice(0, 120);
    if (input.clienteEmail?.trim()) {
      patchBody["cliente_email"] = input.clienteEmail.trim().toLowerCase().slice(0, 160);
    }
    if (input.clienteTelefone?.trim()) {
      patchBody["cliente_telefone"] = input.clienteTelefone.replace(/\D/g, "").slice(0, 20);
    }
    if (Number.isFinite(input.amount) && input.amount > 0) {
      patchBody["amount"] = Number(input.amount.toFixed(2));
    }
    if (input.statusPagamento === "Pago" && !existing.data_pagamento) {
      patchBody["data_pagamento"] = input.dataPagamentoIso || nowIso;
    }

    const params = new URLSearchParams({
      id: `eq.${existing.id}`,
      select: "*,email_logs(*)",
    });
    const updated = await supabaseFetch<Record<string, unknown>[]>(`pedidos?${params.toString()}`, {
      method: "PATCH",
      body: patchBody,
      prefer: "return=representation",
    });
    return updated?.[0] ? normalizePedidoRow(updated[0]) : existing;
  }

  const insertBody = {
    external_order_id: cleanExternalId,
    cliente_nome: (input.clienteNome || "Cliente Lacrê").trim().slice(0, 120),
    cliente_email: (input.clienteEmail || "").trim().toLowerCase().slice(0, 160),
    cliente_telefone: input.clienteTelefone ? input.clienteTelefone.replace(/\D/g, "").slice(0, 20) : null,
    amount: Number.isFinite(input.amount) ? Number(input.amount.toFixed(2)) : 0,
    status_pagamento: input.statusPagamento,
    data_pagamento: input.statusPagamento === "Pago" ? input.dataPagamentoIso || nowIso : null,
    codigo_rastreio: generateSimulatedTrackingCode(cleanExternalId),
    codigo_rastreio_real: false,
    status_envio: "Aguardando postagem" as StatusEnvio,
    updated_at: nowIso,
  };

  const params = new URLSearchParams({
    on_conflict: "external_order_id",
    select: "*,email_logs(*)",
  });
  const created = await supabaseFetch<Record<string, unknown>[]>(`pedidos?${params.toString()}`, {
    method: "POST",
    body: insertBody,
    prefer: "resolution=merge-duplicates,return=representation",
  });
  if (!created?.[0]) {
    throw new Error("Supabase não retornou o pedido salvo.");
  }
  return normalizePedidoRow(created[0]);
}

function minuteKeyFromIso(iso: string | null | undefined): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  return new Date(ms).toISOString().slice(0, 16); // YYYY-MM-DDTHH:mm
}

export interface ImportOrdersOutcome {
  novos: number;
  atualizados: number;
  ignorados: number;
  pedidosProcessados: PedidoRow[];
}

/**
 * Saves ONLY paid orders into Supabase using UPSERT without duplicating by external_order_id
 * or (cliente_email + data_pagamento). Never overwrites existing real tracking codes or email_logs.
 */
export async function importPaidOrdersToSupabase(
  paidOrders: ParsedSyncPayOrder[],
  ignoredPendingCount = 0,
): Promise<ImportOrdersOutcome> {
  const existingAll = await listPedidosWithLogs();
  const byExternalId = new Map<string, PedidoRow>();
  const byEmailMinute = new Map<string, PedidoRow>();

  for (const row of existingAll) {
    byExternalId.set(row.external_order_id.toUpperCase(), row);
    const mKey = `${row.cliente_email.toLowerCase()}|${minuteKeyFromIso(row.data_pagamento)}`;
    if (row.cliente_email && row.data_pagamento) {
      byEmailMinute.set(mKey, row);
    }
  }

  let novos = 0;
  let atualizados = 0;
  const processed: PedidoRow[] = [];
  const nowIso = new Date().toISOString();

  for (const item of paidOrders) {
    if (item.status_pagamento !== "Pago") continue;
    const extKey = item.external_order_id.toUpperCase();
    const emailLower = item.cliente_email.toLowerCase();
    const emailMinKey = `${emailLower}|${minuteKeyFromIso(item.data_pagamento)}`;
    const itemMs = Date.parse(item.data_pagamento);

    // Also match an existing Pending checkout order (PS...) for the same email within ±90 minutes
    // so pasting from Sync Pay / VizzionPay promotes the real PS... order instead of creating a duplicate SP... row.
    let pendingMatch: PedidoRow | null = null;
    if (VALID_EMAIL_RE.test(emailLower) && Number.isFinite(itemMs)) {
      const candidates = [...byExternalId.values()]
        .filter(
          (row) =>
            row.status_pagamento === "Pendente" &&
            row.cliente_email.toLowerCase() === emailLower &&
            Math.abs(itemMs - rowTimestampMs(row)) <= 90 * 60 * 1000,
        )
        .sort((a, b) => Math.abs(itemMs - rowTimestampMs(a)) - Math.abs(itemMs - rowTimestampMs(b)));
      pendingMatch = candidates[0] ?? null;
    }

    const existing = byExternalId.get(extKey) ?? byEmailMinute.get(emailMinKey) ?? pendingMatch ?? null;

    if (existing) {
      // Update safe metadata only; NEVER overwrite codigo_rastreio when codigo_rastreio_real is true, and never touch email_logs.
      const keepGrossCheckoutAmount =
        existing.external_order_id.toUpperCase().startsWith("PS") && existing.amount > 0;
      const patchBody: Record<string, unknown> = {
        cliente_nome:
          existing.cliente_nome && existing.cliente_nome !== "Cliente Lacrê"
            ? existing.cliente_nome
            : item.cliente_nome || existing.cliente_nome,
        cliente_email: item.cliente_email || existing.cliente_email,
        cliente_telefone: existing.cliente_telefone ?? item.cliente_telefone,
        amount: keepGrossCheckoutAmount
          ? existing.amount
          : item.amount > 0
            ? item.amount
            : existing.amount,
        status_pagamento: "Pago",
        data_pagamento: existing.data_pagamento || item.data_pagamento,
        updated_at: nowIso,
      };
      if (!existing.codigo_rastreio) {
        patchBody["codigo_rastreio"] = generateSimulatedTrackingCode(existing.external_order_id);
        patchBody["codigo_rastreio_real"] = false;
      }

      const params = new URLSearchParams({
        id: `eq.${existing.id}`,
        select: "*,email_logs(*)",
      });
      const updated = await supabaseFetch<Record<string, unknown>[]>(`pedidos?${params.toString()}`, {
        method: "PATCH",
        body: patchBody,
        prefer: "return=representation",
      });
      const norm = updated?.[0] ? normalizePedidoRow(updated[0]) : existing;
      byExternalId.set(norm.external_order_id.toUpperCase(), norm);
      byEmailMinute.set(emailMinKey, norm);
      processed.push(norm);
      atualizados += 1;
    } else {
      const insertBody = {
        external_order_id: item.external_order_id,
        cliente_nome: item.cliente_nome,
        cliente_email: item.cliente_email.toLowerCase(),
        cliente_telefone: item.cliente_telefone,
        amount: item.amount,
        status_pagamento: "Pago",
        data_pagamento: item.data_pagamento,
        codigo_rastreio: generateSimulatedTrackingCode(item.external_order_id),
        codigo_rastreio_real: false,
        status_envio: "Aguardando postagem" as StatusEnvio,
        updated_at: nowIso,
      };
      const params = new URLSearchParams({
        on_conflict: "external_order_id",
        select: "*,email_logs(*)",
      });
      const inserted = await supabaseFetch<Record<string, unknown>[]>(`pedidos?${params.toString()}`, {
        method: "POST",
        body: insertBody,
        prefer: "resolution=merge-duplicates,return=representation",
      });
      if (inserted?.[0]) {
        const norm = normalizePedidoRow(inserted[0]);
        byExternalId.set(norm.external_order_id.toUpperCase(), norm);
        byEmailMinute.set(emailMinKey, norm);
        processed.push(norm);
        novos += 1;
      }
    }
  }

  return {
    novos,
    atualizados,
    ignorados: ignoredPendingCount,
    pedidosProcessados: processed,
  };
}

export async function updatePedidoTrackingCode(
  idOrExternalId: string,
  rawRealCode: string | null,
  alsoMarkPosted = false,
): Promise<PedidoRow | null> {
  const existing = await findPedidoByIdentifier(idOrExternalId);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  const patchBody: Record<string, unknown> = { updated_at: nowIso };

  if (rawRealCode === null || rawRealCode.trim() === "") {
    patchBody["codigo_rastreio"] = generateSimulatedTrackingCode(existing.external_order_id);
    patchBody["codigo_rastreio_real"] = false;
  } else {
    const normalized = normalizeTrackingCodeInput(rawRealCode);
    if (!normalized) return null;
    patchBody["codigo_rastreio"] = normalized;
    patchBody["codigo_rastreio_real"] = true;
  }

  if (alsoMarkPosted) {
    patchBody["status_envio"] = "Objeto postado no centro logístico";
    patchBody["status_manual"] = true;
  }

  const params = new URLSearchParams({
    id: `eq.${existing.id}`,
    select: "*,email_logs(*)",
  });

  try {
    const updated = await supabaseFetch<Record<string, unknown>[]>(`pedidos?${params.toString()}`, {
      method: "PATCH",
      body: patchBody,
      prefer: "return=representation",
    });
    return updated?.[0] ? normalizePedidoRow(updated[0]) : existing;
  } catch (err) {
    // Graceful fallback if user created table without status_manual column
    if (err instanceof Error && err.message.includes("status_manual")) {
      delete patchBody["status_manual"];
      const updated = await supabaseFetch<Record<string, unknown>[]>(`pedidos?${params.toString()}`, {
        method: "PATCH",
        body: patchBody,
        prefer: "return=representation",
      });
      return updated?.[0] ? normalizePedidoRow(updated[0]) : existing;
    }
    throw err;
  }
}

export async function updatePedidoStatusEnvio(
  idOrExternalId: string,
  statusEnvio: StatusEnvio | null,
): Promise<PedidoRow | null> {
  const existing = await findPedidoByIdentifier(idOrExternalId);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  const patchBody: Record<string, unknown> = {
    updated_at: nowIso,
    status_envio: statusEnvio ?? "Aguardando postagem",
    status_manual: statusEnvio !== null,
  };

  const params = new URLSearchParams({
    id: `eq.${existing.id}`,
    select: "*,email_logs(*)",
  });

  try {
    const updated = await supabaseFetch<Record<string, unknown>[]>(`pedidos?${params.toString()}`, {
      method: "PATCH",
      body: patchBody,
      prefer: "return=representation",
    });
    return updated?.[0] ? normalizePedidoRow(updated[0]) : existing;
  } catch (err) {
    if (err instanceof Error && err.message.includes("status_manual")) {
      delete patchBody["status_manual"];
      const updated = await supabaseFetch<Record<string, unknown>[]>(`pedidos?${params.toString()}`, {
        method: "PATCH",
        body: patchBody,
        prefer: "return=representation",
      });
      return updated?.[0] ? normalizePedidoRow(updated[0]) : existing;
    }
    throw err;
  }
}

/**
 * Syncs status_envio in Supabase to match the automatic Brasília schedule WITHOUT locking status_manual.
 */
export async function syncPedidoAutoStatusEnvio(
  pedidoId: string,
  nextStatus: StatusEnvio,
): Promise<PedidoRow | null> {
  const params = new URLSearchParams({
    id: `eq.${pedidoId}`,
    select: "*,email_logs(*)",
  });
  const updated = await supabaseFetch<Record<string, unknown>[]>(`pedidos?${params.toString()}`, {
    method: "PATCH",
    body: {
      status_envio: nextStatus,
      updated_at: new Date().toISOString(),
    },
    prefer: "return=representation",
  });
  return updated?.[0] ? normalizePedidoRow(updated[0]) : null;
}

/**
 * Updates the customer's email (and optional name) on an order in Supabase so admin can fix empty or mistyped emails.
 */
export async function updatePedidoClienteEmail(
  idOrExternalId: string,
  clienteEmail: string,
  clienteNome?: string | undefined,
): Promise<PedidoRow | null> {
  const existing = await findPedidoByIdentifier(idOrExternalId);
  if (!existing) return null;

  const cleanEmail = clienteEmail.trim().toLowerCase();
  if (!VALID_EMAIL_RE.test(cleanEmail)) return null;

  const patchBody: Record<string, unknown> = {
    cliente_email: cleanEmail.slice(0, 160),
    updated_at: new Date().toISOString(),
  };
  if (clienteNome && clienteNome.trim().length >= 2) {
    patchBody["cliente_nome"] = clienteNome.trim().slice(0, 120);
  }

  const params = new URLSearchParams({
    id: `eq.${existing.id}`,
    select: "*,email_logs(*)",
  });
  const updated = await supabaseFetch<Record<string, unknown>[]>(`pedidos?${params.toString()}`, {
    method: "PATCH",
    body: patchBody,
    prefer: "return=representation",
  });
  return updated?.[0] ? normalizePedidoRow(updated[0]) : existing;
}

export interface DuplicatePedidoGroup {
  primary: PedidoRow;
  duplicates: PedidoRow[];
  reason: string;
}

function isGhostCmxRow(row: PedidoRow): boolean {
  const ext = row.external_order_id.toUpperCase();
  return ext.startsWith("CMX") && (!VALID_EMAIL_RE.test(row.cliente_email) || row.cliente_nome === "Cliente Lacrê");
}

function primaryOrderScore(row: PedidoRow): number {
  let score = 0;
  if (row.codigo_rastreio_real) score += 100;
  if (row.email_logs.some((l) => l.status === "enviado")) score += 50;
  if (VALID_EMAIL_RE.test(row.cliente_email)) score += 30;
  if (row.external_order_id.toUpperCase().startsWith("PS")) score += 20;
  if (row.external_order_id.toUpperCase().startsWith("CRC")) score += 18;
  if (row.cliente_telefone) score += 10;
  if (row.cliente_nome && row.cliente_nome !== "Cliente Lacrê") score += 8;
  if (row.status_pagamento === "Pago") score += 5;
  return score;
}

/**
 * Pure detector for duplicate order groups in Supabase:
 * 1) Ghost CMX... paid row without email matched to PS... checkout row (same amount ±0.05 within 90 min)
 * 2) Imported SP... row matched to PS... checkout row (same email within 90 min)
 * 3) Exact same email + exact same data_pagamento minute
 */
export function detectDuplicatePedidoGroups(pedidos: PedidoRow[]): DuplicatePedidoGroup[] {
  const n = pedidos.length;
  if (n < 2) return [];

  const parent = Array.from({ length: n }, (_, i) => i);
  const reasons = new Map<number, Set<string>>();

  function find(i: number): number {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  }

  function union(a: number, b: number, reason: string) {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return;
    parent[rb] = ra;
    const set = reasons.get(ra) ?? new Set<string>();
    const other = reasons.get(rb);
    if (other) {
      for (const r of other) set.add(r);
      reasons.delete(rb);
    }
    set.add(reason);
    reasons.set(ra, set);
  }

  const WINDOW_MS = 90 * 60 * 1000;

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = pedidos[i]!;
      const b = pedidos[j]!;
      const ta = rowTimestampMs(a);
      const tb = rowTimestampMs(b);
      const timeDiff = Math.abs(ta - tb);

      // Rule 1: CMX ghost (no email) + PS checkout row with valid email, same amount within 90 min
      if (timeDiff <= WINDOW_MS && Math.abs(a.amount - b.amount) <= 0.05 && a.amount > 0) {
        const aGhost = isGhostCmxRow(a);
        const bGhost = isGhostCmxRow(b);
        if (aGhost && !bGhost && VALID_EMAIL_RE.test(b.cliente_email)) {
          union(i, j, "CMX sem e-mail + pedido do checkout");
          continue;
        }
        if (bGhost && !aGhost && VALID_EMAIL_RE.test(a.cliente_email)) {
          union(i, j, "CMX sem e-mail + pedido do checkout");
          continue;
        }
      }

      // Rule 2 & 3: Same valid email
      if (
        VALID_EMAIL_RE.test(a.cliente_email) &&
        VALID_EMAIL_RE.test(b.cliente_email) &&
        a.cliente_email.toLowerCase() === b.cliente_email.toLowerCase()
      ) {
        const extA = a.external_order_id.toUpperCase();
        const extB = b.external_order_id.toUpperCase();
        const minA = minuteKeyFromIso(a.data_pagamento);
        const minB = minuteKeyFromIso(b.data_pagamento);

        if (minA && minB && minA === minB) {
          union(i, j, "Mesmo e-mail e minuto de pagamento");
          continue;
        }

        const isSpAndPs =
          (extA.startsWith("SP") && (extB.startsWith("PS") || extB.startsWith("CRC"))) ||
          (extB.startsWith("SP") && (extA.startsWith("PS") || extA.startsWith("CRC")));
        if (isSpAndPs && timeDiff <= WINDOW_MS) {
          union(i, j, "Importação SP + pedido do checkout");
          continue;
        }
      }
    }
  }

  const buckets = new Map<number, PedidoRow[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    const list = buckets.get(root) ?? [];
    list.push(pedidos[i]!);
    buckets.set(root, list);
  }

  const groups: DuplicatePedidoGroup[] = [];
  for (const [root, members] of buckets.entries()) {
    if (members.length < 2) continue;
    const sorted = [...members].sort((a, b) => {
      const diff = primaryOrderScore(b) - primaryOrderScore(a);
      if (diff !== 0) return diff;
      return rowTimestampMs(a) - rowTimestampMs(b);
    });
    const [primary, ...duplicates] = sorted;
    if (!primary || duplicates.length === 0) continue;
    groups.push({
      primary,
      duplicates,
      reason: [...(reasons.get(root) ?? ["Duplicado"])].join(" · "),
    });
  }

  return groups;
}

export interface MergeDuplicatesOutcome {
  ok: boolean;
  groupsMerged: number;
  duplicatesRemoved: number;
  logsMigrated: number;
  promotedToPaid: number;
  details: Array<{
    keptOrderId: string;
    removedOrderIds: string[];
    reason: string;
  }>;
}

/**
 * Safely merges detected duplicate groups directly in Supabase:
 * promotes primary row to Pago with full customer data, migrates email_logs, and deletes redundant duplicates.
 */
export async function mergeDuplicatePedidosInSupabase(): Promise<MergeDuplicatesOutcome> {
  const all = await listPedidosWithLogs();
  const groups = detectDuplicatePedidoGroups(all);

  let groupsMerged = 0;
  let duplicatesRemoved = 0;
  let logsMigrated = 0;
  let promotedToPaid = 0;
  const details: MergeDuplicatesOutcome["details"] = [];
  const nowIso = new Date().toISOString();

  for (const group of groups) {
    const members = [group.primary, ...group.duplicates];
    const anyPaid = members.some((m) => m.status_pagamento === "Pago");
    const paidDates = members
      .map((m) => m.data_pagamento)
      .filter((d): d is string => Boolean(d && Number.isFinite(Date.parse(d))))
      .sort((a, b) => Date.parse(a) - Date.parse(b));
    const bestRealTracking = members.find((m) => m.codigo_rastreio_real && m.codigo_rastreio);
    const bestName =
      members.find((m) => m.cliente_nome && m.cliente_nome !== "Cliente Lacrê")?.cliente_nome ||
      group.primary.cliente_nome;
    const bestEmail =
      members.find((m) => VALID_EMAIL_RE.test(m.cliente_email))?.cliente_email ||
      group.primary.cliente_email;
    const bestPhone =
      members.find((m) => m.cliente_telefone && m.cliente_telefone.trim())?.cliente_telefone ||
      group.primary.cliente_telefone;
    const checkoutGross = members.find((m) => m.external_order_id.toUpperCase().startsWith("PS") && m.amount > 0)?.amount;
    const bestAmount = checkoutGross ?? Math.max(...members.map((m) => m.amount || 0));

    const patchBody: Record<string, unknown> = {
      cliente_nome: bestName,
      cliente_email: bestEmail.toLowerCase(),
      cliente_telefone: bestPhone,
      amount: Number(bestAmount.toFixed(2)),
      status_pagamento: anyPaid ? "Pago" : group.primary.status_pagamento,
      updated_at: nowIso,
    };
    if (anyPaid) {
      patchBody["data_pagamento"] =
        paidDates[0] || group.primary.data_pagamento || new Date(rowTimestampMs(group.primary) || Date.now()).toISOString();
    }
    if (bestRealTracking && !group.primary.codigo_rastreio_real) {
      patchBody["codigo_rastreio"] = bestRealTracking.codigo_rastreio;
      patchBody["codigo_rastreio_real"] = true;
    }

    const patchParams = new URLSearchParams({ id: `eq.${group.primary.id}` });
    await supabaseFetch<Record<string, unknown>[]>(`pedidos?${patchParams.toString()}`, {
      method: "PATCH",
      body: patchBody,
      prefer: "return=representation",
    });

    if (anyPaid && group.primary.status_pagamento !== "Pago") {
      promotedToPaid += 1;
    }

    // Migrate email_logs from duplicates to primary before deleting duplicates
    const existingPrimarySent = new Set(
      group.primary.email_logs
        .filter((l) => l.status === "enviado")
        .map((l) => `${l.etapa}|${l.resend_id || ""}`),
    );
    const removedOrderIds: string[] = [];

    for (const dup of group.duplicates) {
      for (const log of dup.email_logs) {
        // Skip empty-email error logs from ghost CMX rows once merged into a valid-email order
        if (log.status === "erro" && !VALID_EMAIL_RE.test(log.email_destino)) {
          continue;
        }
        const key = `${log.etapa}|${log.resend_id || ""}`;
        if (log.status === "enviado" && existingPrimarySent.has(key)) {
          continue;
        }
        if (log.id) {
          const logParams = new URLSearchParams({ id: `eq.${log.id}` });
          await supabaseFetch<Record<string, unknown>[]>(`email_logs?${logParams.toString()}`, {
            method: "PATCH",
            body: { pedido_id: group.primary.id },
          });
          logsMigrated += 1;
          if (log.status === "enviado") existingPrimarySent.add(key);
        }
      }

      const delParams = new URLSearchParams({ id: `eq.${dup.id}` });
      await supabaseFetch<unknown>(`pedidos?${delParams.toString()}`, {
        method: "DELETE",
      });
      duplicatesRemoved += 1;
      removedOrderIds.push(dup.external_order_id);
    }

    groupsMerged += 1;
    details.push({
      keptOrderId: group.primary.external_order_id,
      removedOrderIds,
      reason: group.reason,
    });
  }

  return {
    ok: true,
    groupsMerged,
    duplicatesRemoved,
    logsMigrated,
    promotedToPaid,
    details,
  };
}

export async function insertEmailLog(entry: {
  pedido_id: string;
  etapa: EmailEtapa;
  email_destino: string;
  resend_id: string | null;
  status: "enviado" | "erro";
  erro_detalhe: string | null;
  enviado_em?: string;
}): Promise<EmailLogRow> {
  const body = {
    pedido_id: entry.pedido_id,
    etapa: entry.etapa,
    email_destino: entry.email_destino.toLowerCase(),
    resend_id: entry.resend_id,
    status: entry.status,
    erro_detalhe: entry.erro_detalhe,
    enviado_em: entry.enviado_em || new Date().toISOString(),
  };

  const inserted = await supabaseFetch<Record<string, unknown>[]>("email_logs", {
    method: "POST",
    body,
    prefer: "return=representation",
  });
  const raw = inserted?.[0] ?? body;
  return {
    id: String((raw as Record<string, unknown>)["id"] ?? ""),
    pedido_id: String((raw as Record<string, unknown>)["pedido_id"] ?? entry.pedido_id),
    etapa: entry.etapa,
    email_destino: entry.email_destino.toLowerCase(),
    resend_id: entry.resend_id,
    status: entry.status,
    erro_detalhe: entry.erro_detalhe,
    enviado_em: String((raw as Record<string, unknown>)["enviado_em"] ?? body.enviado_em),
  };
}

export interface AdminOrdersSummary {
  totalOrders: number;
  paidOrders: number;
  awaitingPost: number;
  inTransit: number;
  delivered: number;
  emailErrors: number;
  withoutEmailSent: number;
  pendingDueEmails: number;
}

export function computeAdminOrdersSummary(pedidos: PedidoRow[], now = Date.now()): AdminOrdersSummary {
  let paidOrders = 0;
  let awaitingPost = 0;
  let inTransit = 0;
  let delivered = 0;
  let emailErrors = 0;
  let withoutEmailSent = 0;
  let pendingDueEmails = 0;

  for (const pedido of pedidos) {
    const logs = pedido.email_logs ?? [];
    const hasSentAny = logs.some((l) => l.status === "enviado");
    const hasError = logs.some((l) => l.status === "erro");
    if (hasError) emailErrors += 1;

    if (pedido.status_pagamento === "Pago") {
      paidOrders += 1;
      if (!hasSentAny) withoutEmailSent += 1;
      if (getNextDueEmailEtapa(pedido, now) !== null) pendingDueEmails += 1;

      const view = computeTrackingView(pedido, now);
      if (
        view.statusEnvio === "Pagamento confirmado" ||
        view.statusEnvio === "Aguardando postagem"
      ) {
        awaitingPost += 1;
      } else if (
        view.statusEnvio === "Objeto postado no centro logístico" ||
        view.statusEnvio === "Em trânsito" ||
        view.statusEnvio === "Saiu para entrega"
      ) {
        inTransit += 1;
      } else if (view.statusEnvio === "Entregue") {
        delivered += 1;
      }
    }
  }

  return {
    totalOrders: pedidos.length,
    paidOrders,
    awaitingPost,
    inTransit,
    delivered,
    emailErrors,
    withoutEmailSent,
    pendingDueEmails,
  };
}

export function serializeAdminOrder(pedido: PedidoRow, now = Date.now()) {
  const tracking = computeTrackingView(pedido, now);
  const logs = pedido.email_logs ?? [];
  const hasSentAny = logs.some((l) => l.status === "enviado");
  const hasEmailError = logs.some((l) => l.status === "erro");
  const latestEmailError = [...logs].reverse().find((l) => l.status === "erro")?.erro_detalhe ?? null;
  const nextDueEtapa = getNextDueEmailEtapa(pedido, now);

  return {
    ...pedido,
    tracking,
    hasSentAny,
    hasEmailError,
    latestEmailError,
    nextDueEtapa,
  };
}
