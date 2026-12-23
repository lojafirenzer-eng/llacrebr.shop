import { sha256Hex } from "@/lib/recovery/edge-crypto";

export interface ParsedSyncPayOrder {
  external_order_id: string;
  cliente_nome: string;
  cliente_email: string;
  cliente_telefone: string | null;
  amount: number;
  status_pagamento: "Pago" | "Pendente";
  data_pagamento: string; // ISO-8601 UTC string converted from America/Sao_Paulo (-03:00)
}

export interface SyncPayParseResult {
  all: ParsedSyncPayOrder[];
  paid: ParsedSyncPayOrder[];
  ignoredPending: number;
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const BRL_RE = /R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2}|\d+[.,]\d{2})/gi;
const DATE_BR_RE = /(\d{2})\/(\d{2})\/(\d{4})(?:\s*(?:às|as|,|-)?\s*(\d{2}):(\d{2})(?::(\d{2}))?)?/g;
const UUID_RE = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
const ORDER_CODE_RE = /\b(?:PS|CRC)[A-Z0-9]{5,24}\b/i;

/**
 * Parses a Brazilian date/time string (DD/MM/YYYY HH:mm[:ss]) strictly in Brasília timezone (-03:00)
 * and returns a normalized UTC ISO string.
 */
export function parseBrasiliaDateToIso(raw: string): string | null {
  const m = /(\d{2})\/(\d{2})\/(\d{4})(?:\s*(?:às|as|,|-)?\s*(\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(
    raw.trim(),
  );
  if (!m) return null;
  const [, dd, mm, yyyy, hh = "00", min = "00", ss = "00"] = m;
  const isoWithOffset = `${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}-03:00`;
  const ms = Date.parse(isoWithOffset);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

function parseBrlAmount(text: string): number {
  const matches = [...text.matchAll(BRL_RE)];
  if (matches.length > 0) {
    // Sync Pay rows often show Valor first, then Entrada (net) — the first R$ value is the gross order amount.
    const rawNum = matches[0]?.[1] ?? "0";
    const normalized = rawNum.includes(",")
      ? rawNum.replace(/\./g, "").replace(",", ".")
      : rawNum;
    const val = Number(normalized);
    if (Number.isFinite(val) && val > 0) return Number(val.toFixed(2));
  }
  const plainDecimal = /\b(\d{1,4},\d{2})\b/.exec(text);
  if (plainDecimal?.[1]) {
    const val = Number(plainDecimal[1].replace(",", "."));
    if (Number.isFinite(val) && val > 0) return Number(val.toFixed(2));
  }
  return 0;
}

function extractPhone(text: string, email: string): string | null {
  const stripped = text
    .replace(email, " ")
    .replace(BRL_RE, " ")
    .replace(DATE_BR_RE, " ")
    .replace(/\bE\d{8,}[A-Za-z0-9]{8,}\b/g, " ") // remove Pix E2E ID
    .replace(UUID_RE, " ");

  const phoneMatches = stripped.match(/(?:\+?55\s*)?(?:\(?\d{2}\)?[\s-]*)?\d{4,5}[\s-]?\d{4}/g) ?? [];
  for (const cand of phoneMatches) {
    const digits = cand.replace(/\D/g, "");
    if (digits.length >= 10 && digits.length <= 13) {
      return digits;
    }
  }
  return null;
}

function extractExternalId(text: string, email: string, dataPagamentoIso: string): string {
  // Check labeled External ID first
  const labeled = /external[\s_-]*id[:\s|]+([A-Za-z0-9_-]{4,64})/i.exec(text);
  if (labeled?.[1]) return labeled[1].trim();

  // Check Lacrê/Patch Sleep order code (PS... / CRC...)
  const codeMatch = ORDER_CODE_RE.exec(text);
  if (codeMatch?.[0]) return codeMatch[0].toUpperCase();

  // Check UUID
  const uuidMatch = UUID_RE.exec(text);
  if (uuidMatch?.[0]) return uuidMatch[0];

  // Deterministic fallback based on email + payment timestamp (minute precision) so re-imports never duplicate
  const minuteKey = dataPagamentoIso.slice(0, 16);
  const hash = sha256Hex(`syncpay:${email.toLowerCase()}|${minuteKey}`).slice(0, 10).toUpperCase();
  return `SP${hash}`;
}

function detectPaymentStatus(text: string): "Pago" | "Pendente" {
  // Look closely at the end of the block first (where Sync Pay places the Status column)
  const lower = text.toLowerCase();
  const hasPaid =
    /\b(pago|paid|aprovado|approved|completed|conclu[ií]do|liquidado|confirmado)\b/i.test(lower);
  const hasPending =
    /\b(pendente|pending|aguardando|expirado|expired|cancelado|cancelled|falhou|failed|recusado)\b/i.test(
      lower,
    );

  if (hasPaid && !hasPending) return "Pago";
  if (hasPending && !hasPaid) return "Pendente";

  // If both appear (e.g., header words), decide by whichever appears last in the block
  const lastPaidIdx = Math.max(
    lower.lastIndexOf("pago"),
    lower.lastIndexOf("paid"),
    lower.lastIndexOf("aprovado"),
    lower.lastIndexOf("completed"),
  );
  const lastPendingIdx = Math.max(
    lower.lastIndexOf("pendente"),
    lower.lastIndexOf("pending"),
    lower.lastIndexOf("cancelado"),
    lower.lastIndexOf("expirado"),
  );
  return lastPaidIdx > lastPendingIdx ? "Pago" : "Pendente";
}

function extractDates(text: string): string {
  const matches = [...text.matchAll(DATE_BR_RE)];
  if (matches.length > 0) {
    // Sync Pay often lists "Data gerada" and then "Data paga". When 2 dates exist, the paid date is usually the 2nd (or last valid one).
    for (let i = matches.length - 1; i >= 0; i--) {
      const iso = parseBrasiliaDateToIso(matches[i]![0]);
      if (iso) return iso;
    }
  }
  const isoMatch = /\b(\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:?\d{2})?)\b/.exec(text);
  if (isoMatch?.[1]) {
    const ms = Date.parse(isoMatch[1]);
    if (Number.isFinite(ms)) return new Date(ms).toISOString();
  }
  return new Date().toISOString();
}

function isNoiseLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (/^(nome|cliente|e-?mail|telefone|pix|valor|entrada|api|external\s*id|e2e|data|status|método|metodo)$/i.test(trimmed)) {
    return true;
  }
  if (/^(R\$|PIX\b|CART[ÃA]O\b|API\b|ENTRADA\b|PAGO\b|PENDENTE\b|\d{2}\/\d{2}\/\d{4}|E\d{8,})/i.test(trimmed)) {
    return true;
  }
  if (EMAIL_RE.test(trimmed)) return true;
  if (/^\d[\d\s().-]{7,}$/.test(trimmed)) return true;
  if (/^\d+\.\s*$/.test(trimmed)) return true;
  return false;
}

function cleanCustomerName(raw: string): string {
  return raw
    .replace(/^\d+[.)]\s*/, "")
    .replace(/^(nome|cliente)[:\s-]+/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

function parseSingleBlock(blockText: string, explicitName?: string): ParsedSyncPayOrder | null {
  const emailMatch = EMAIL_RE.exec(blockText);
  if (!emailMatch?.[0]) return null;
  const cliente_email = emailMatch[0].trim().toLowerCase();

  let cliente_nome = explicitName ? cleanCustomerName(explicitName) : "";

  // Check pipe-separated or tab-separated single-row format: "1. NOME | email | tel | R$ 71,78 | 19/12/2026 09:00 | Pago"
  if (!cliente_nome && (blockText.includes("|") || blockText.includes("\t"))) {
    const sep = blockText.includes("\t") ? "\t" : "|";
    const cols = blockText.split(sep).map((c) => c.trim());
    const emailColIdx = cols.findIndex((c) => EMAIL_RE.test(c));
    if (emailColIdx > 0) {
      const candidate = cleanCustomerName(cols[emailColIdx - 1] ?? "");
      if (candidate && !isNoiseLine(candidate)) cliente_nome = candidate;
    }
    if (!cliente_nome) {
      for (const col of cols) {
        const cleaned = cleanCustomerName(col);
        if (cleaned.length >= 3 && !isNoiseLine(cleaned) && /[A-Za-zÀ-ÿ]{2,}/.test(cleaned)) {
          cliente_nome = cleaned;
          break;
        }
      }
    }
  }

  // Fallback for multi-line block: take the first clean text line before the email
  if (!cliente_nome) {
    const lines = blockText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (const line of lines) {
      if (EMAIL_RE.test(line)) break;
      const cleaned = cleanCustomerName(line);
      if (cleaned.length >= 3 && !isNoiseLine(cleaned) && /[A-Za-zÀ-ÿ]{2,}/.test(cleaned)) {
        cliente_nome = cleaned;
      }
    }
  }

  if (!cliente_nome) {
    const localPart = cliente_email.split("@")[0] ?? "Cliente Lacrê";
    cliente_nome = localPart.replace(/[._-]+/g, " ").trim() || "Cliente Lacrê";
  }

  const data_pagamento = extractDates(blockText);
  const amount = parseBrlAmount(blockText);
  const cliente_telefone = extractPhone(blockText, cliente_email);
  const status_pagamento = detectPaymentStatus(blockText);
  const external_order_id = extractExternalId(blockText, cliente_email, data_pagamento);

  return {
    external_order_id,
    cliente_nome,
    cliente_email,
    cliente_telefone,
    amount,
    status_pagamento,
    data_pagamento,
  };
}

/**
 * Intelligently parses pasted Sync Pay transaction tables (tab-separated, pipe-separated,
 * or multi-line stacked browser table copy-paste) and separates Paid vs Pending orders.
 */
export function parseSyncPayTablePaste(rawText: string): SyncPayParseResult {
  const text = String(rawText || "").trim();
  if (!text) return { all: [], paid: [], ignoredPending: 0 };

  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const nonEmpty = lines.filter(Boolean);

  // Detect if each record is on its own single line (pipe-separated or tab-separated with an email per line)
  const linesWithEmail = nonEmpty.filter((l) => EMAIL_RE.test(l));
  const looksSingleLineRows =
    linesWithEmail.length > 0 &&
    linesWithEmail.every(
      (l) =>
        (l.includes("|") || l.includes("\t")) &&
        (BRL_RE.test(l) || DATE_BR_RE.test(l) || /\b(pago|pendente|paid|pending)\b/i.test(l)),
    );

  // Reset regex lastIndex after .test() calls
  BRL_RE.lastIndex = 0;
  DATE_BR_RE.lastIndex = 0;

  const parsed: ParsedSyncPayOrder[] = [];

  if (looksSingleLineRows) {
    for (const line of linesWithEmail) {
      const order = parseSingleBlock(line);
      if (order) parsed.push(order);
    }
  } else {
    // Multi-line stacked blocks copied straight from Sync Pay web table:
    // Each client block contains an email line, typically preceded by 1 line with the customer name
    // and followed by phone, PIX, value, entrada, API, external ID, E2E, dates, and status.
    const emailLineIndices: number[] = [];
    for (let i = 0; i < nonEmpty.length; i++) {
      if (EMAIL_RE.test(nonEmpty[i]!)) {
        emailLineIndices.push(i);
      }
    }

    for (let b = 0; b < emailLineIndices.length; b++) {
      const emailIdx = emailLineIndices[b]!;
      const prevEmailIdx = b > 0 ? emailLineIndices[b - 1]! : -1;
      const nextEmailIdx = b + 1 < emailLineIndices.length ? emailLineIndices[b + 1]! : nonEmpty.length;

      // Determine where this block starts (1 line above email if that line looks like a customer name)
      const currentEmailLine = nonEmpty[emailIdx]!;
      const isSelfDelimitedRow = currentEmailLine.includes("\t") || currentEmailLine.includes("|");
      let startIdx = emailIdx;
      let explicitName: string | undefined;
      if (!isSelfDelimitedRow && emailIdx - 1 > prevEmailIdx) {
        const candidateAbove = cleanCustomerName(nonEmpty[emailIdx - 1]!);
        if (
          candidateAbove.length >= 3 &&
          !isNoiseLine(candidateAbove) &&
          /[A-Za-zÀ-ÿ]{2,}/.test(candidateAbove)
        ) {
          startIdx = emailIdx - 1;
          explicitName = candidateAbove;
        }
      }

      // Determine where this block ends (stop before next block's customer name line if present)
      let endIdx = nextEmailIdx;
      if (nextEmailIdx < nonEmpty.length && nextEmailIdx - 1 > emailIdx) {
        const nextNameCand = cleanCustomerName(nonEmpty[nextEmailIdx - 1]!);
        if (
          nextNameCand.length >= 3 &&
          !isNoiseLine(nextNameCand) &&
          /[A-Za-zÀ-ÿ]{2,}/.test(nextNameCand)
        ) {
          endIdx = nextEmailIdx - 1;
        }
      }

      const blockText = nonEmpty.slice(startIdx, endIdx).join("\n");
      const order = parseSingleBlock(blockText, explicitName);
      if (order) parsed.push(order);
    }
  }

  const paid = parsed.filter((o) => o.status_pagamento === "Pago");
  const ignoredPending = parsed.length - paid.length;

  return {
    all: parsed,
    paid,
    ignoredPending,
  };
}
