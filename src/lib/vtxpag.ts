// vtxpag API v1 adapter (https://vtxpag.com/api/v1 — cobranças Pix e split).
// Server-only module: authenticates via X-Api-Key from FLUXA_API_KEY, creates Pix charges,
// resolves account product code when needed, checks status via GET /transactions/{id}?pix=1,
// and verifies HMAC-SHA256 webhook signatures with replay protection and delivery idempotency.
// Zero Node-only imports: uses edge-safe HMAC-SHA256 & constant-time compare so it runs
// identically in Node.js, Vercel Serverless, and Cloudflare Workers.

import { hmacSha256Hex, timingSafeEqualStrings } from "@/lib/recovery/edge-crypto";
import type { VtxPagConfig, VtxPagSplitConfig } from "@/lib/payment-config";
import type { ChargeInput, PricedOrder } from "@/lib/vizzionpay";
import type { NormalizedPixStatus } from "@/lib/liberpay";

const digits = (s: string) => s.replace(/\D/g, "");

export type VtxPagPixBody = {
  product: string;
  amount_cents: number;
  customer: {
    name: string;
    email: string;
    phone: string;
    document?: string;
  };
  external_id: string;
  tracking?: Record<string, string>;
  splits?: VtxPagSplitConfig[];
};

export type VtxPagApiError = Error & {
  status?: number | undefined;
  code?: string | undefined;
  apiMessage?: string | undefined;
  fields?: string[] | undefined;
};

export function vtxPagAuthHeaders(cfg: VtxPagConfig): Record<string, string> {
  return {
    "X-Api-Key": cfg.apiKey,
    Accept: "application/json",
  };
}

export function vtxPagTransactionUrl(cfg: VtxPagConfig, transactionId: string, includePix = true): string {
  const safeId = encodeURIComponent(transactionId.trim());
  return `${cfg.apiBaseUrl}/transactions/${safeId}${includePix ? "?pix=1" : ""}`;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function normalizeVtxPagProductCode(raw: string): string {
  const trimmed = raw.trim();
  const urlMatch = trimmed.match(/\/c\/([A-Za-z0-9_-]{2,80})/);
  return urlMatch?.[1] ?? trimmed;
}

export function looksLikeCredentialValue(value: string): boolean {
  const v = value.trim();
  return /^(sk_|pk_|whsec_|rk_|bearer\s)/i.test(v) || v.length > 32;
}

export function safeProductCodeLabel(value: string | null): string | null {
  if (!value) return null;
  return looksLikeCredentialValue(value) ? "[valor inválido — parece uma chave de API]" : value;
}

// Cache the resolved product code for 10 minutes per API base + key fingerprint so we only call GET /products
// when VTXPAG_PRODUCT_CODE is not explicitly provided in environment variables.
let cachedProduct: { cacheKey: string; code: string; expiresAt: number } | null = null;

function extractCodeFromCheckoutLink(value: unknown, depth = 0): string | null {
  if (depth > 4 || value === null || value === undefined) return null;
  if (typeof value === "string") {
    const m = value.match(/\/c\/([A-Za-z0-9_-]{2,80})/);
    return m?.[1] ?? null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = extractCodeFromCheckoutLink(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (typeof value === "object") {
    const r = value as Record<string, unknown>;
    const priorityUrlFields = ["checkout_url", "checkout_link", "payment_url", "payment_link", "short_url", "link", "url"];
    for (const field of priorityUrlFields) {
      const val = r[field];
      if (typeof val === "string") {
        const m = val.match(/\/c\/([A-Za-z0-9_-]{2,80})/);
        if (m?.[1]) return m[1];
      }
    }
    const priorityLinkCollections = ["checkout_links", "checkouts", "links", "offers", "checkout"];
    for (const field of priorityLinkCollections) {
      if (field in r) {
        const found = extractCodeFromCheckoutLink(r[field], depth + 1);
        if (found) return found;
        // Also check non-UUID code/slug inside nested checkout link objects
        const nested = r[field];
        const items = Array.isArray(nested) ? nested : nested && typeof nested === "object" ? [nested] : [];
        for (const entry of items) {
          if (entry && typeof entry === "object") {
            const er = entry as Record<string, unknown>;
            for (const cf of ["code", "short_code", "checkout_code", "slug"]) {
              const cv = er[cf];
              if (typeof cv === "string") {
                const cleaned = normalizeVtxPagProductCode(cv);
                if (/^[A-Za-z0-9_-]{2,80}$/.test(cleaned) && !UUID_RE.test(cleaned)) {
                  return cleaned;
                }
              }
            }
          }
        }
      }
    }
    for (const val of Object.values(r)) {
      const found = extractCodeFromCheckoutLink(val, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

export const VTXPAG_MIN_AMOUNT_CENTS = 100;
export const VTXPAG_MAX_AMOUNT_CENTS = 10_000_000;

export type VtxPagProductRecord = {
  code: string | null;
  id: string | null;
  name: string | null;
  status: string | null;
  active: boolean | null;
  billingType: string | null;
  priceCents: number | null;
  checkoutUrl: string | null;
  eligible: boolean;
  ineligibleReason: string | null;
  rawKeys: string[];
};

export type VtxPagProductsInspection = {
  ok: boolean;
  httpStatus: number;
  topLevelKeys: string[];
  sampleItemKeys: string[];
  totalCount: number;
  eligibleProducts: VtxPagProductRecord[];
  ineligibleProducts: VtxPagProductRecord[];
  configuredProductCode: string | null;
  configuredProductStatus: "valid" | "not_found" | "ineligible" | "not_configured";
  configuredProductReason: string | null;
  selectedProductCode: string | null;
  selectionMode: "configured" | "auto" | "none";
  ready: boolean;
  message: string;
  errorCode?: string | undefined;
  errorMessage?: string | undefined;
};

const INACTIVE_STATUSES = new Set([
  "inactive",
  "disabled",
  "draft",
  "archived",
  "deleted",
  "paused",
  "unavailable",
  "blocked",
  "suspended",
  "pending_review",
  "rejected",
  "inativo",
  "desativado",
  "rascunho",
  "arquivado",
  "pausado",
  "indisponivel",
]);

const RECURRING_MARKERS = new Set([
  "subscription",
  "recurring",
  "assinatura",
  "recorrente",
  "recorrencia",
  "monthly",
  "yearly",
  "annual",
  "weekly",
  "mensal",
  "anual",
  "semanal",
]);

function extractCheckoutUrlFromItem(r: Record<string, unknown>): string | null {
  const priorityUrlFields = ["checkout_url", "checkout_link", "payment_url", "payment_link", "short_url", "link", "url"];
  for (const field of priorityUrlFields) {
    const val = r[field];
    if (typeof val === "string" && val.trim().startsWith("http")) {
      return val.trim();
    }
  }
  const collections = ["checkout_links", "checkouts", "links", "offers", "checkout"];
  for (const field of collections) {
    const nested = r[field];
    const items = Array.isArray(nested) ? nested : nested && typeof nested === "object" ? [nested] : [];
    for (const entry of items) {
      if (typeof entry === "string" && entry.trim().startsWith("http")) return entry.trim();
      if (entry && typeof entry === "object") {
        for (const f of priorityUrlFields) {
          const v = (entry as Record<string, unknown>)[f];
          if (typeof v === "string" && v.trim().startsWith("http")) return v.trim();
        }
      }
    }
  }
  return null;
}

function getIneligibleReason(r: Record<string, unknown>): string | null {
  if (r["active"] === false || r["is_active"] === false || r["enabled"] === false) {
    return "Produto desativado";
  }
  if (r["available"] === false || r["is_available"] === false) {
    return "Produto indisponível";
  }
  if (r["archived"] === true || r["deleted"] === true || (r["deleted_at"] !== undefined && r["deleted_at"] !== null && String(r["deleted_at"]).trim() !== "")) {
    return "Produto arquivado ou excluído";
  }
  const statusStr = String(r["status"] ?? "").trim().toLowerCase();
  if (statusStr && INACTIVE_STATUSES.has(statusStr)) {
    return `Produto indisponível (status: ${statusStr})`;
  }
  if (r["is_subscription"] === true || r["recurring"] === true || r["is_recurring"] === true) {
    return "Produto recorrente/assinatura (não aceita amount_cents variável)";
  }
  const billingCandidates = [
    r["billing_type"],
    r["payment_type"],
    r["charge_type"],
    r["type"],
    r["mode"],
    r["interval"],
    r["recurrence"],
  ];
  for (const cand of billingCandidates) {
    const norm = String(cand ?? "").trim().toLowerCase();
    if (norm && RECURRING_MARKERS.has(norm)) {
      return `Produto recorrente/assinatura (${norm})`;
    }
  }
  return null;
}

function extractRawCodeFromItem(r: Record<string, unknown>, allowUuidIdFallback = false): string | null {
  const fromLink = extractCodeFromCheckoutLink(r);
  if (fromLink) return fromLink;

  for (const field of ["code", "short_code", "product_code", "checkout_code", "slug", "short_id", "public_id", "hash"]) {
    const val = r[field];
    if (typeof val === "string") {
      const cleaned = normalizeVtxPagProductCode(val);
      if (/^[A-Za-z0-9_-]{2,80}$/.test(cleaned) && !UUID_RE.test(cleaned)) {
        return cleaned;
      }
    }
  }

  const idVal = r["id"];
  if (typeof idVal === "string" && /^[A-Za-z0-9_-]{2,80}$/.test(idVal.trim())) {
    if (!UUID_RE.test(idVal.trim()) || allowUuidIdFallback) {
      return idVal.trim();
    }
  }
  return null;
}

export function evaluateVtxPagProductItem(item: unknown, allowUuidIdFallback = false): VtxPagProductRecord | null {
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;
  const r = item as Record<string, unknown>;
  const rawKeys = Object.keys(r).slice(0, 30);
  const id = typeof r["id"] === "string" ? r["id"].trim() : typeof r["id"] === "number" ? String(r["id"]) : null;
  const name =
    typeof r["name"] === "string"
      ? r["name"].trim().slice(0, 120)
      : typeof r["title"] === "string"
        ? r["title"].trim().slice(0, 120)
        : null;
  const status = typeof r["status"] === "string" ? r["status"].trim() || null : null;
  const active =
    typeof r["active"] === "boolean"
      ? r["active"]
      : typeof r["is_active"] === "boolean"
        ? r["is_active"]
        : typeof r["enabled"] === "boolean"
          ? r["enabled"]
          : null;
  const billingRaw = r["billing_type"] ?? r["payment_type"] ?? r["charge_type"] ?? r["type"] ?? r["mode"] ?? null;
  const billingType = typeof billingRaw === "string" ? billingRaw.trim() || null : null;
  const priceRaw = Number(r["price_cents"] ?? r["amount_cents"]);
  const priceCents = Number.isFinite(priceRaw) && priceRaw > 0 ? Math.round(priceRaw) : null;
  const checkoutUrl = extractCheckoutUrlFromItem(r);
  const code = extractRawCodeFromItem(r, allowUuidIdFallback);

  let ineligibleReason = getIneligibleReason(r);
  if (!ineligibleReason && !code) {
    ineligibleReason = "Produto sem código /c/<código> válido para cobrança via API";
  }

  return {
    code,
    id,
    name,
    status,
    active,
    billingType,
    priceCents,
    checkoutUrl,
    eligible: ineligibleReason === null && Boolean(code),
    ineligibleReason,
    rawKeys,
  };
}

function extractProductsArrayFromResponse(raw: unknown): {
  list: unknown[];
  topLevelKeys: string[];
} {
  if (Array.isArray(raw)) {
    return { list: raw, topLevelKeys: ["[array]"] };
  }
  const rootObj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : null;
  const topLevelKeys = rootObj ? Object.keys(rootObj).slice(0, 20) : [];
  const nestedData =
    rootObj?.["data"] && typeof rootObj["data"] === "object" && !Array.isArray(rootObj["data"])
      ? (rootObj["data"] as Record<string, unknown>)
      : null;
  const list = Array.isArray(rootObj?.["data"])
    ? (rootObj["data"] as unknown[])
    : Array.isArray(rootObj?.["products"])
      ? (rootObj["products"] as unknown[])
      : Array.isArray(rootObj?.["items"])
        ? (rootObj["items"] as unknown[])
        : Array.isArray(nestedData?.["products"])
          ? (nestedData["products"] as unknown[])
          : Array.isArray(nestedData?.["items"])
            ? (nestedData["items"] as unknown[])
            : (rootObj ? (Object.values(rootObj).find((v) => Array.isArray(v)) as unknown[] | undefined) : undefined) ?? [];
  return { list, topLevelKeys };
}

function extractProductCodeFromItem(item: unknown, allowUuidIdFallback = false): string | null {
  const evaluated = evaluateVtxPagProductItem(item, allowUuidIdFallback);
  return evaluated && evaluated.eligible ? evaluated.code : null;
}

export function extractVtxPagErrorDetails(raw: unknown): { code: string; message: string; fields: string[] } {
  const fields = extractVtxPagErrorFields(raw);
  if (!raw || typeof raw !== "object") return { code: "", message: "", fields };
  const root = raw as Record<string, unknown>;
  const errObj =
    root["error"] && typeof root["error"] === "object"
      ? (root["error"] as Record<string, unknown>)
      : null;
  const code =
    typeof errObj?.["code"] === "string"
      ? errObj["code"].trim().slice(0, 60)
      : typeof root["code"] === "string"
        ? root["code"].trim().slice(0, 60)
        : root["pix_error"]
          ? "pix_error"
          : "";
  const rawMessage =
    typeof errObj?.["message"] === "string"
      ? errObj["message"]
      : typeof root["message"] === "string"
        ? root["message"]
        : typeof root["pix_error"] === "string"
          ? root["pix_error"]
          : "";
  // Strip any control characters or accidental HTML tags; never leak credentials.
  const message = rawMessage
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
  return { code, message, fields };
}

export async function resolveVtxPagProductCode(
  cfg: VtxPagConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  if (cfg.productCode) return normalizeVtxPagProductCode(cfg.productCode);

  const keyHash = hmacSha256Hex("vtxpag-product-cache", `${cfg.apiBaseUrl}:${cfg.apiKey}`).slice(0, 16);
  const now = Date.now();
  if (cachedProduct && cachedProduct.cacheKey === keyHash && cachedProduct.expiresAt > now) {
    return cachedProduct.code;
  }

  const res = await fetchImpl(`${cfg.apiBaseUrl}/products`, {
    method: "GET",
    headers: vtxPagAuthHeaders(cfg),
  });
  const raw: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const details = extractVtxPagErrorDetails(raw);
    const err: VtxPagApiError = new Error(`vtxpag products ${res.status}${details.code ? ` ${details.code}` : ""}`);
    err.status = res.status;
    if (details.code) err.code = details.code;
    if (details.message) err.apiMessage = details.message;
    err.fields = details.fields;
    throw err;
  }

  const { list } = extractProductsArrayFromResponse(raw);

  // Pass 1: strictly prefer eligible active one-time products with an explicit /c/<code> or non-UUID code.
  for (const entry of list) {
    const found = extractProductCodeFromItem(entry, false);
    if (found) {
      cachedProduct = { cacheKey: keyHash, code: found, expiresAt: now + 10 * 60_000 };
      return found;
    }
  }
  // Pass 2: only consider UUID id fallback if the product itself is eligible (active, one-time, available).
  for (const entry of list) {
    const found = extractProductCodeFromItem(entry, true);
    if (found) {
      cachedProduct = { cacheKey: keyHash, code: found, expiresAt: now + 10 * 60_000 };
      return found;
    }
  }
  return null;
}

/**
 * Queries GET /api/v1/products and inspects the exact returned product catalog,
 * validating VTXPAG_PRODUCT_CODE (when configured) or identifying eligible active
 * one-time products for automatic selection without ever silently substituting a configured product.
 */
export async function inspectVtxPagProducts(
  cfg: VtxPagConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<VtxPagProductsInspection> {
  const rawConfigured = cfg.productCode ? normalizeVtxPagProductCode(cfg.productCode) : null;
  const configuredLooksLikeSecret = Boolean(rawConfigured && looksLikeCredentialValue(rawConfigured));
  const configuredProductCode = safeProductCodeLabel(rawConfigured);
  let res: Response;
  try {
    res = await fetchImpl(`${cfg.apiBaseUrl}/products`, {
      method: "GET",
      headers: vtxPagAuthHeaders(cfg),
    });
  } catch {
    return {
      ok: false,
      httpStatus: 0,
      topLevelKeys: [],
      sampleItemKeys: [],
      totalCount: 0,
      eligibleProducts: [],
      ineligibleProducts: [],
      configuredProductCode,
      configuredProductStatus: rawConfigured ? "not_found" : "not_configured",
      configuredProductReason: "Falha de comunicação com GET /api/v1/products na vtxpag.",
      selectedProductCode: null,
      selectionMode: "none",
      ready: false,
      message: "Não foi possível consultar GET /api/v1/products na vtxpag agora.",
      errorCode: "network_error",
    };
  }

  const raw: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const details = extractVtxPagErrorDetails(raw);
    return {
      ok: false,
      httpStatus: res.status,
      topLevelKeys: raw && typeof raw === "object" && !Array.isArray(raw) ? Object.keys(raw as Record<string, unknown>).slice(0, 20) : [],
      sampleItemKeys: [],
      totalCount: 0,
      eligibleProducts: [],
      ineligibleProducts: [],
      configuredProductCode,
      configuredProductStatus: rawConfigured ? "not_found" : "not_configured",
      configuredProductReason: details.message || `HTTP ${res.status}`,
      selectedProductCode: null,
      selectionMode: "none",
      ready: false,
      message: `GET /api/v1/products retornou HTTP ${res.status}${details.code ? ` (${details.code})` : ""}${details.message ? `: ${details.message}` : ""}.`,
      ...(details.code ? { errorCode: details.code } : {}),
      ...(details.message ? { errorMessage: details.message } : {}),
    };
  }

  const { list, topLevelKeys } = extractProductsArrayFromResponse(raw);
  const evaluated: VtxPagProductRecord[] = [];
  for (const item of list) {
    const rec = evaluateVtxPagProductItem(item, false);
    if (rec) evaluated.push(rec);
  }
  const sampleItemKeys = evaluated[0]?.rawKeys ?? [];
  const eligibleProducts = evaluated.filter((p) => p.eligible);
  const ineligibleProducts = evaluated.filter((p) => !p.eligible);

  if (rawConfigured) {
    if (configuredLooksLikeSecret) {
      return {
        ok: true,
        httpStatus: res.status,
        topLevelKeys,
        sampleItemKeys,
        totalCount: evaluated.length,
        eligibleProducts,
        ineligibleProducts,
        configuredProductCode,
        configuredProductStatus: "not_found",
        configuredProductReason: "O valor salvo em VTXPAG_PRODUCT_CODE parece uma chave de API, não o código de produto (/c/<código>).",
        selectedProductCode: null,
        selectionMode: "none",
        ready: false,
        message:
          eligibleProducts.length > 0
            ? `VTXPAG_PRODUCT_CODE contém um valor inválido (parece uma chave de API em vez do código /c/<código>). Atualize com um código ativo (${eligibleProducts.map((p) => p.code).join(", ")}) ou remova VTXPAG_PRODUCT_CODE para detecção automática.`
            : "VTXPAG_PRODUCT_CODE contém um valor inválido (parece uma chave de API em vez do código /c/<código>) e GET /api/v1/products retornou 0 produtos ativos de pagamento único na sua conta vtxpag.",
      };
    }

    const normTarget = rawConfigured.toLowerCase();
    const matched = evaluated.find(
      (p) =>
        (p.code && p.code.toLowerCase() === normTarget) ||
        (p.id && p.id.toLowerCase() === normTarget),
    );
    if (matched && matched.eligible && matched.code) {
      return {
        ok: true,
        httpStatus: res.status,
        topLevelKeys,
        sampleItemKeys,
        totalCount: evaluated.length,
        eligibleProducts,
        ineligibleProducts,
        configuredProductCode,
        configuredProductStatus: "valid",
        configuredProductReason: null,
        selectedProductCode: matched.code,
        selectionMode: "configured",
        ready: true,
        message: `Produto ativo de pagamento único pronto via VTXPAG_PRODUCT_CODE (${matched.code}${matched.name ? ` · ${matched.name}` : ""}).`,
      };
    }
    if (matched && !matched.eligible) {
      return {
        ok: true,
        httpStatus: res.status,
        topLevelKeys,
        sampleItemKeys,
        totalCount: evaluated.length,
        eligibleProducts,
        ineligibleProducts,
        configuredProductCode,
        configuredProductStatus: "ineligible",
        configuredProductReason: matched.ineligibleReason,
        selectedProductCode: null,
        selectionMode: "none",
        ready: false,
        message: `O produto configurado em VTXPAG_PRODUCT_CODE (${configuredProductCode}) não pode ser usado: ${matched.ineligibleReason}. O checkout não substituirá por outro produto silenciosamente.`,
      };
    }
    return {
      ok: true,
      httpStatus: res.status,
      topLevelKeys,
      sampleItemKeys,
      totalCount: evaluated.length,
      eligibleProducts,
      ineligibleProducts,
      configuredProductCode,
      configuredProductStatus: "not_found",
      configuredProductReason: "Código não encontrado entre os produtos da conta na vtxpag.",
      selectedProductCode: null,
      selectionMode: "none",
      ready: false,
      message:
        eligibleProducts.length > 0
          ? `VTXPAG_PRODUCT_CODE (${configuredProductCode}) não foi encontrado na conta vtxpag. Atualize a variável com um código ativo (${eligibleProducts.map((p) => p.code).join(", ")}) ou remova VTXPAG_PRODUCT_CODE para usar detecção automática.`
          : `VTXPAG_PRODUCT_CODE (${configuredProductCode}) não foi encontrado e GET /api/v1/products retornou 0 produtos ativos de pagamento único na conta vtxpag.`,
    };
  }

  const autoProduct = eligibleProducts[0] ?? null;
  if (autoProduct?.code) {
    return {
      ok: true,
      httpStatus: res.status,
      topLevelKeys,
      sampleItemKeys,
      totalCount: evaluated.length,
      eligibleProducts,
      ineligibleProducts,
      configuredProductCode: null,
      configuredProductStatus: "not_configured",
      configuredProductReason: null,
      selectedProductCode: autoProduct.code,
      selectionMode: "auto",
      ready: true,
      message: `Produto ativo de pagamento único identificado automaticamente via GET /api/v1/products (${autoProduct.code}${autoProduct.name ? ` · ${autoProduct.name}` : ""}).`,
    };
  }

  return {
    ok: true,
    httpStatus: res.status,
    topLevelKeys,
    sampleItemKeys,
    totalCount: evaluated.length,
    eligibleProducts,
    ineligibleProducts,
    configuredProductCode: null,
    configuredProductStatus: "not_configured",
    configuredProductReason: "Nenhum produto ativo de pagamento único encontrado na conta vtxpag.",
    selectedProductCode: null,
    selectionMode: "none",
    ready: false,
    message:
      evaluated.length > 0
        ? `Nenhum dos ${evaluated.length} produto(s) retornado(s) por GET /api/v1/products é elegível (apenas produtos ativos de pagamento único podem gerar Pix com valor variável do pedido).`
        : "Produto Pix não configurado: crie e ative um produto de pagamento único no painel da vtxpag (e opcionalmente informe o código do link /c/<código> em VTXPAG_PRODUCT_CODE).",
  };
}

export function clearVtxPagProductCacheForTests(): void {
  cachedProduct = null;
}

export function clearVtxPagProductCache(): void {
  cachedProduct = null;
}

export function extractVtxPagErrorFields(raw: unknown): string[] {
  if (!raw || typeof raw !== "object") return [];
  const errObj = (raw as Record<string, unknown>)["error"];
  if (!errObj || typeof errObj !== "object") return [];
  const fields = (errObj as Record<string, unknown>)["fields"];
  if (!fields) return [];
  const out: string[] = [];
  if (Array.isArray(fields)) {
    for (const entry of fields.slice(0, 10)) {
      if (typeof entry === "string" && /^[a-zA-Z0-9_.-]{1,60}$/.test(entry)) {
        out.push(entry);
      } else if (entry && typeof entry === "object") {
        const key = String((entry as Record<string, unknown>)["field"] ?? (entry as Record<string, unknown>)["path"] ?? "");
        if (/^[a-zA-Z0-9_.-]{1,60}$/.test(key)) out.push(key);
      }
    }
  } else if (typeof fields === "object") {
    for (const key of Object.keys(fields as Record<string, unknown>).slice(0, 10)) {
      if (/^[a-zA-Z0-9_.-]{1,60}$/.test(key)) out.push(key);
    }
  }
  return out;
}

export function formatVtxPagValidationError(raw: unknown, httpStatus?: number): string {
  const { code, message, fields } = extractVtxPagErrorDetails(raw);

  if (fields.some((f) => f === "product" || f.startsWith("product."))) {
    return "Produto da vtxpag inválido ou não encontrado. Verifique VTXPAG_PRODUCT_CODE (use apenas o código do link /c/<código>).";
  }
  if (fields.some((f) => f === "amount_cents" || f.startsWith("amount"))) {
    return "Valor do pedido recusado pela vtxpag. Verifique se o produto vinculado na vtxpag é de pagamento único.";
  }
  if (fields.some((f) => f === "splits" || f.startsWith("splits."))) {
    return "Regra de split (VTXPAG_SPLITS_JSON) recusada pela vtxpag. Revise os IDs e valores configurados.";
  }
  if (fields.some((f) => f === "customer.document" || f === "document")) {
    return "CPF recusado pelo gateway de pagamento. Confira o CPF informado e tente novamente.";
  }
  if (fields.some((f) => f === "customer.phone" || f === "phone")) {
    return "Telefone recusado pelo gateway de pagamento. Informe DDD + número válido e tente novamente.";
  }
  if (fields.some((f) => f === "customer.email" || f === "email")) {
    return "E-mail recusado pelo gateway de pagamento. Confira o e-mail informado e tente novamente.";
  }
  if (fields.some((f) => f === "customer.name" || f === "name")) {
    return "Nome recusado pelo gateway de pagamento. Informe nome e sobrenome e tente novamente.";
  }

  const tagParts = [
    httpStatus ? `HTTP ${httpStatus}` : "",
    code,
    fields.join(", "),
  ].filter(Boolean);
  const tag = tagParts.join(" · ");
  if (message && tag) {
    return `Erro da vtxpag (${tag}): ${message}`;
  }
  if (message) {
    return `Erro da vtxpag: ${message}`;
  }
  if (tag) {
    return `Não foi possível gerar o Pix na vtxpag (${tag}).`;
  }
  return "Não foi possível gerar o Pix na vtxpag. Confira os dados e tente novamente.";
}

export function vtxPagPixBody(
  order: PricedOrder,
  input: ChargeInput,
  code: string,
  productCode: string,
  splits?: VtxPagSplitConfig[],
): VtxPagPixBody {
  const { customer, tracking = {}, buyer } = input;
  // vtxpag docs: amount_cents must be an exact integer between 100 (R$ 1,00) and 10000000 (R$ 100.000,00).
  // Never clamp silently — the charged value must match the exact order total.
  const amountCents = Math.round(order.totals.total);
  if (!Number.isInteger(amountCents) || amountCents < VTXPAG_MIN_AMOUNT_CENTS || amountCents > VTXPAG_MAX_AMOUNT_CENTS) {
    throw new Error(
      `Valor do pedido (${amountCents} centavos) fora do limite oficial da vtxpag (${VTXPAG_MIN_AMOUNT_CENTS} a ${VTXPAG_MAX_AMOUNT_CENTS} centavos).`,
    );
  }

  const rawPhone = digits(customer.phone || "");
  const normalizedPhone = rawPhone.length > 11 && rawPhone.startsWith("55") ? rawPhone.slice(2) : rawPhone;
  const doc = digits(customer.document || "");

  const trackingPayload: Record<string, string> = {};
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const) {
    const v = typeof tracking[key] === "string" ? tracking[key].trim().slice(0, 200) : "";
    if (v) trackingPayload[key] = v;
  }
  const clickId =
    (typeof tracking["click_id"] === "string" && tracking["click_id"].trim()) ||
    buyer?.twclid?.trim() ||
    (typeof tracking["twclid"] === "string" && tracking["twclid"].trim()) ||
    (typeof tracking["fbclid"] === "string" && tracking["fbclid"].trim()) ||
    (typeof tracking["gclid"] === "string" && tracking["gclid"].trim()) ||
    (typeof tracking["ttclid"] === "string" && tracking["ttclid"].trim()) ||
    "";
  if (clickId) {
    trackingPayload["click_id"] = clickId.slice(0, 200);
  }

  return {
    product: normalizeVtxPagProductCode(productCode),
    amount_cents: amountCents,
    customer: {
      name: customer.name.trim().slice(0, 120),
      email: customer.email.trim().slice(0, 160),
      phone: normalizedPhone.slice(0, 15),
      ...(doc.length >= 11 && doc.length <= 14 ? { document: doc } : {}),
    },
    external_id: code.trim().slice(0, 100),
    ...(Object.keys(trackingPayload).length > 0 ? { tracking: trackingPayload } : {}),
    ...(splits && splits.length > 0 ? { splits } : {}),
  };
}

export type ParsedVtxPagTransaction = {
  transactionId: string;
  pixCode: string;
  qrImage: string | null;
  status: NormalizedPixStatus;
  expiresAt: string | null;
  totalCents: number | null;
};

export function mapVtxPagStatus(raw: unknown): NormalizedPixStatus {
  const s = String(raw ?? "").trim().toLowerCase();
  if (s === "paid" || s === "approved" || s === "completed") return "PAID";
  if (s === "canceled" || s === "cancelled" || s === "expired" || s === "refunded") return "CANCELLED";
  if (s === "failed" || s === "refused") return "FAILED";
  return "PENDING";
}

export function mapVtxPagWebhookEventToStatus(
  eventType: string,
  rawStatus?: unknown,
): NormalizedPixStatus | null {
  const ev = eventType.trim().toLowerCase();
  if (ev === "sale.paid") return "PAID";
  if (ev === "sale.refunded" || ev === "sale.canceled" || ev === "sale.cancelled") return "CANCELLED";
  if (ev === "sale.pending") return "PENDING";
  if (rawStatus !== undefined && rawStatus !== null && String(rawStatus).trim()) {
    return mapVtxPagStatus(rawStatus);
  }
  return null;
}

function safeQrDataImageUrl(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (/^data:image\/(png|svg\+xml|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function parseVtxPagTransactionResponse(raw: unknown): ParsedVtxPagTransaction | null {
  if (!raw || typeof raw !== "object") return null;
  const root = raw as Record<string, unknown>;
  const r =
    root["data"] && typeof root["data"] === "object" && root["id"] === undefined
      ? (root["data"] as Record<string, unknown>)
      : root;
  const id =
    typeof r["id"] === "string"
      ? r["id"].trim()
      : typeof r["id"] === "number" && Number.isFinite(r["id"])
        ? String(r["id"])
        : "";
  const pixObj = r["pix"] && typeof r["pix"] === "object" ? (r["pix"] as Record<string, unknown>) : null;
  const pixCode =
    (typeof pixObj?.["code"] === "string" && pixObj["code"].trim()) ||
    (typeof pixObj?.["qr_code"] === "string" && pixObj["qr_code"].trim()) ||
    (typeof pixObj?.["qrcode"] === "string" && pixObj["qrcode"].trim()) ||
    (typeof pixObj?.["copy_paste"] === "string" && pixObj["copy_paste"].trim()) ||
    (typeof pixObj?.["emv"] === "string" && pixObj["emv"].trim()) ||
    (typeof pixObj?.["brcode"] === "string" && pixObj["brcode"].trim()) ||
    (typeof r["pix_code"] === "string" && r["pix_code"].trim()) ||
    (typeof r["qr_code"] === "string" && r["qr_code"].trim()) ||
    "";
  if (!id || !/^[A-Za-z0-9_-]{4,120}$/.test(id) || !pixCode) return null;

  const qrImage =
    safeQrDataImageUrl(pixObj?.["qr_svg"]) ??
    safeQrDataImageUrl(pixObj?.["qr_image"]) ??
    safeQrDataImageUrl(pixObj?.["qr_code_base64"]);
  const expiresAt = typeof pixObj?.["expires_at"] === "string" ? pixObj["expires_at"].trim() || null : null;
  const totalRaw = Number(r["total_cents"] ?? r["amount_cents"]);
  return {
    transactionId: id,
    pixCode,
    qrImage,
    status: mapVtxPagStatus(r["status"]),
    expiresAt,
    totalCents: Number.isFinite(totalRaw) && totalRaw > 0 ? totalRaw : null,
  };
}

export function parseVtxPagStatusResponse(raw: unknown): NormalizedPixStatus {
  if (!raw || typeof raw !== "object") return "PENDING";
  const root = raw as Record<string, unknown>;
  const r =
    root["data"] && typeof root["data"] === "object" && typeof root["status"] !== "string"
      ? (root["data"] as Record<string, unknown>)
      : root;
  return mapVtxPagStatus(r["status"]);
}

/**
 * Verifies vtxpag webhook signature (edge-safe, zero Node crypto dependency):
 *   Header `X-vtxpag-Signature`: `sha256=<hmac-sha256 hex>`
 *   Header `X-vtxpag-Timestamp`: `<unix seconds>` (or ISO/ms converted cleanly)
 *   Signed payload: `${timestamp}.${rawBody}`
 * Uses constant-time comparison and enforces a 300s replay-protection window.
 */
export function verifyVtxPagSignature(
  signatureHeader: string | null,
  timestampHeader: string | null,
  rawBody: string,
  secret: string,
  toleranceSec = 300,
  nowMs = Date.now(),
): boolean {
  if (!signatureHeader || !timestampHeader || !secret) return false;
  const tsRaw = timestampHeader.trim();
  const sigRaw = signatureHeader.trim();
  if (!tsRaw || !sigRaw.toLowerCase().startsWith("sha256=")) return false;

  const hex = sigRaw.slice("sha256=".length).trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hex)) return false;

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

  const expectedHex = hmacSha256Hex(secret, `${tsRaw}.${rawBody}`).toLowerCase();
  return timingSafeEqualStrings(expectedHex, hex);
}

// Bounded in-memory deduplication for X-vtxpag-Delivery headers.
const MAX_VTXPAG_DELIVERIES = 1000;
const processedVtxPagDeliveries = new Set<string>();

export function claimVtxPagDeliveryId(deliveryId: string | null): boolean {
  if (!deliveryId) return true;
  if (processedVtxPagDeliveries.has(deliveryId)) return false;
  if (processedVtxPagDeliveries.size >= MAX_VTXPAG_DELIVERIES) {
    const oldest = processedVtxPagDeliveries.values().next().value;
    if (oldest) processedVtxPagDeliveries.delete(oldest);
  }
  processedVtxPagDeliveries.add(deliveryId);
  return true;
}

export function clearVtxPagDeliveryCacheForTests(): void {
  processedVtxPagDeliveries.clear();
}

/**
 * Prevents out-of-order webhooks (e.g. a late `sale.pending`) from reverting a paid/final order.
 * Allows `sale.refunded` to move a `PAID` transaction to `CANCELLED`.
 */
export function shouldApplyVtxPagStatusTransition(
  current: NormalizedPixStatus | null,
  incoming: NormalizedPixStatus,
  eventType?: string,
): boolean {
  if (!current || current === "PENDING") return true;
  if (current === "PAID") {
    return eventType?.trim().toLowerCase() === "sale.refunded" && incoming === "CANCELLED";
  }
  if ((current === "CANCELLED" || current === "FAILED") && incoming === "PAID") {
    return true;
  }
  return false;
}
