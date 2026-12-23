// Transactional & tracking e-mails sent through Resend from server code only.
// The key comes from the RESEND_API_KEY environment variable (never hard-code it).
// Visual layout follows the clean Patch Sleep card pattern adapted to Lacrê's brand identity.
import { readEnv } from "@/lib/recovery/edge-crypto";
import { COMPANY_INFO as COMPANY } from "@/lib/company";
import {
  DEFAULT_CARRIER,
  DEFAULT_DELIVERY_ESTIMATE,
  formatDateTimeBrasilia,
  generateSimulatedTrackingCode,
  type EmailEtapa,
} from "@/lib/orders/tracking";

export const ORDER_EMAIL_FROM = "Lacrê <vendas@lacrebr.shop>";
export const SITE_ORIGIN = "https://lacrebr.shop";

export type OrderEmailItem = { name: string; quantity: number; price: number };

export type OrderEmail = {
  to: string;
  name?: string | undefined;
  code: string;
  transactionId: string;
  amount: number; // BRL charged
  items: OrderEmailItem[];
  method: "pix" | "card";
  paidAt?: number | string | null | undefined;
  trackingCode?: string | undefined;
};

export interface TrackingEmailPayload {
  to: string;
  name?: string | undefined;
  orderCode: string;
  trackingCode: string;
  isRealTrackingCode?: boolean | undefined;
  carrier?: string | undefined;
  deliveryEstimate?: string | undefined;
  amount?: number | undefined;
  method?: "pix" | "card" | undefined;
  items?: OrderEmailItem[] | undefined;
  paidAt?: number | string | null | undefined;
  destinationLabel?: string | undefined;
  siteUrl?: string | undefined;
}

export interface ResendSendResult {
  ok: boolean;
  resendId: string | null;
  statusCode: number;
  errorMessage: string | null;
}

export interface ResendListedEmail {
  id: string;
  from: string;
  to: string[];
  subject: string;
  created_at: string;
  last_event?: string | undefined;
}

const brl = (v: number) =>
  Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const esc = (s: string) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string,
  );

function firstName(name?: string): string {
  return esc((name || "").trim().split(/\s+/)[0] || "");
}

function renderLacreEmailShell(opts: {
  greeting: string;
  leadHtml: string;
  boxLabel: string;
  boxCode: string;
  boxSubtext?: string | undefined;
  ctaLabel: string;
  ctaUrl: string;
  secondaryLinkLabel?: string | undefined;
  secondaryLinkUrl?: string | undefined;
  extraBodyHtml?: string | undefined;
  footnoteText: string;
  siteUrl: string;
}): string {
  return `<!doctype html>
<html lang="pt-BR">
<body style="margin:0;padding:24px 12px;background:#FBF9F5;font-family:'DM Sans',Arial,Helvetica,sans-serif;color:#1B3B2B">
  <div style="max-width:560px;margin:0 auto;background:#FBF9F5;border-radius:16px;border:1px solid rgba(27,59,43,0.12);overflow:hidden;box-shadow:0 6px 24px rgba(27,59,43,0.06)">
    <div style="padding:20px 28px 16px;text-align:center;border-bottom:3px solid #C9A86A;background:#FBF9F5">
      <a href="${esc(opts.siteUrl)}" style="text-decoration:none;display:inline-block">
        <img src="${esc(opts.siteUrl)}/logo-lacre.png" alt="Lacrê" width="112" height="32" style="display:inline-block;height:32px;width:auto;border:0" />
      </a>
    </div>
    <div style="padding:28px 28px 24px">
      <h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;font-weight:800;color:#1B3B2B">${opts.greeting}</h1>
      <div style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#1B3B2B">${opts.leadHtml}</div>

      <div style="margin:0 0 22px;padding:18px 20px;border:2px dashed #C9A86A;border-radius:12px;background:#FBF9F5;text-align:center">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:rgba(27,59,43,0.65);margin-bottom:6px">${esc(opts.boxLabel)}</div>
        <div style="font-size:26px;font-weight:800;letter-spacing:0.06em;color:#1B3B2B;font-family:'Courier New',Courier,monospace">${esc(opts.boxCode)}</div>
        ${opts.boxSubtext ? `<div style="margin-top:6px;font-size:12px;color:rgba(27,59,43,0.65)">${opts.boxSubtext}</div>` : ""}
      </div>

      <div style="text-align:center;margin:0 0 20px">
        <a href="${esc(opts.ctaUrl)}" style="display:inline-block;background:#1B3B2B;color:#FBF9F5;text-decoration:none;font-weight:700;font-size:15px;padding:13px 28px;border-radius:9999px">${esc(opts.ctaLabel)}</a>
      </div>

      ${
        opts.secondaryLinkLabel && opts.secondaryLinkUrl
          ? `<p style="text-align:center;margin:0 0 20px;font-size:13px"><a href="${esc(opts.secondaryLinkUrl)}" style="color:#C9A86A;font-weight:700;text-decoration:underline">${esc(opts.secondaryLinkLabel)}</a></p>`
          : ""
      }

      ${opts.extraBodyHtml || ""}

      <p style="margin:18px 0 0;font-size:12px;line-height:1.55;color:rgba(27,59,43,0.6)">${esc(opts.footnoteText)}</p>
    </div>
    <div style="padding:16px 28px;background:rgba(27,59,43,0.03);border-top:1px solid rgba(27,59,43,0.12);text-align:center;font-size:12px;line-height:1.55;color:rgba(27,59,43,0.65)">
      <div>Qualquer dúvida, é só responder este e-mail ou escrever para <a href="mailto:${esc(COMPANY.supportEmail)}" style="color:#C9A86A;font-weight:700;text-decoration:none">${esc(COMPANY.supportEmail)}</a>.</div>
      <div style="margin-top:4px">${esc(COMPANY.legalName)} · ${esc(COMPANY.cnpjFormatted)}</div>
    </div>
  </div>
</body>
</html>`;
}

export function orderEmailHtml(o: OrderEmail): string {
  const first = firstName(o.name);
  const trackingCode = o.trackingCode || generateSimulatedTrackingCode(o.code);
  const myOrderUrl = `${SITE_ORIGIN}/meu-pedido?codigo=${encodeURIComponent(o.code)}`;
  const trackingUrl = `${SITE_ORIGIN}/rastreio?codigo=${encodeURIComponent(trackingCode)}`;
  const paidDateText = o.paidAt ? formatDateTimeBrasilia(o.paidAt) : null;

  const rows = o.items
    .map(
      (i) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid rgba(27,59,43,0.12);color:#1B3B2B">${esc(i.name)} × ${i.quantity}</td><td style="padding:8px 0;border-bottom:1px solid rgba(27,59,43,0.12);text-align:right;font-weight:600;color:#1B3B2B">${brl(i.price * i.quantity)}</td></tr>`,
    )
    .join("");

  const summaryTable = `
    <div style="margin:20px 0 0;padding:16px;background:rgba(27,59,43,0.03);border:1px solid rgba(27,59,43,0.12);border-radius:12px">
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;color:rgba(27,59,43,0.65);margin-bottom:8px">Resumo do pedido</div>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        ${rows}
        <tr>
          <td style="padding:10px 0 2px;font-weight:800;color:#1B3B2B">Total pago${o.method === "pix" ? " (Pix)" : " (cartão)"}</td>
          <td style="padding:10px 0 2px;text-align:right;font-weight:800;color:#1B3B2B">${brl(o.amount)}</td>
        </tr>
      </table>
      ${paidDateText ? `<div style="margin-top:8px;font-size:12px;color:rgba(27,59,43,0.65)">Pagamento confirmado em ${esc(paidDateText)} (horário de Brasília)</div>` : ""}
    </div>
  `;

  return renderLacreEmailShell({
    greeting: first ? `Olá, ${first}!` : "Olá!",
    leadHtml: `Obrigado por comprar na <strong>Lacrê</strong>. Seu pagamento foi confirmado com sucesso e já estamos separando os seus Lacrês.<br><br>Esta é a referência do seu pedido:`,
    boxLabel: "REFERÊNCIA DO PEDIDO",
    boxCode: o.code,
    boxSubtext: `Status atual: <strong>Aguardando postagem</strong>`,
    ctaLabel: "Ver Meu Pedido",
    ctaUrl: myOrderUrl,
    secondaryLinkLabel: "Abrir página de rastreamento →",
    secondaryLinkUrl: trackingUrl,
    extraBodyHtml: summaryTable,
    footnoteText:
      "Despachamos de São Paulo – SP com envio pelos Correios Sedex / Loggi. Em breve você receberá o e-mail com o código de rastreio atualizado.",
    siteUrl: SITE_ORIGIN,
  });
}

export function orderEmailText(o: OrderEmail): string {
  const lines = o.items
    .map((i) => `- ${i.name} x${i.quantity}: ${brl(i.price * i.quantity)}`)
    .join("\n");
  const trackingCode = o.trackingCode || generateSimulatedTrackingCode(o.code);
  const itemsBlock = lines ? `\n${lines}` : "";
  return `Pagamento confirmado!\n\nPedido ${o.code}${itemsBlock}\nTotal pago: ${brl(o.amount)}\n\nStatus atual: Aguardando postagem.\nMeu Pedido: ${SITE_ORIGIN}/meu-pedido?codigo=${encodeURIComponent(o.code)}\nRastreamento: ${SITE_ORIGIN}/rastreio?codigo=${encodeURIComponent(trackingCode)}\n\nDúvidas: ${COMPANY.supportEmail}`;
}

export function buildTrackingStageEmail(
  etapa: EmailEtapa,
  p: TrackingEmailPayload,
): { subject: string; html: string; text: string } {
  const siteUrl = (p.siteUrl || SITE_ORIGIN).replace(/\/+$/, "");
  const first = firstName(p.name);
  const carrier = p.carrier || DEFAULT_CARRIER;
  const estimate = p.deliveryEstimate || DEFAULT_DELIVERY_ESTIMATE;
  const trackingUrl = `${siteUrl}/rastreio?codigo=${encodeURIComponent(p.trackingCode)}`;
  const myOrderUrl = `${siteUrl}/meu-pedido?codigo=${encodeURIComponent(p.orderCode)}`;
  const destination = p.destinationLabel || "sua região";

  if (etapa === "confirmacao") {
    const o: OrderEmail = {
      to: p.to,
      name: p.name,
      code: p.orderCode,
      transactionId: p.orderCode,
      amount: p.amount ?? 0,
      items: p.items ?? [],
      method: p.method ?? "pix",
      paidAt: p.paidAt,
      trackingCode: p.trackingCode,
    };
    return {
      subject: `Pedido ${p.orderCode} confirmado · Lacrê`,
      html: orderEmailHtml(o),
      text: orderEmailText(o),
    };
  }

  const copyByEtapa: Record<
    Exclude<EmailEtapa, "confirmacao">,
    {
      subject: string;
      leadHtml: string;
      statusLine: string;
      ctaLabel: string;
      footnote: string;
      plainBody: string;
    }
  > = {
    postado_1h: {
      subject: `Seu pedido ${p.orderCode} foi postado · Lacrê`,
      leadHtml: `Ótima notícia! O seu pedido <strong>${esc(p.orderCode)}</strong> na <strong>Lacrê</strong> foi postado no centro logístico via <strong>${esc(carrier)}</strong>.<br><br>Abaixo está o seu código de rastreio:`,
      statusLine: `Objeto postado no centro logístico · Previsão: ${esc(estimate)}`,
      ctaLabel: "Acompanhar Pedido",
      footnote: `Use o botão acima para acompanhar cada movimentação em tempo real na página oficial de rastreio da Lacrê.`,
      plainBody: `Seu pedido ${p.orderCode} foi postado no centro logístico via ${carrier}.\nCódigo de rastreio: ${p.trackingCode}\nPrevisão de entrega: ${estimate}`,
    },
    em_transito: {
      subject: `Seu pedido ${p.orderCode} está em trânsito · Lacrê`,
      leadHtml: `O seu pedido <strong>${esc(p.orderCode)}</strong> já está a caminho! A encomenda entrou em transferência para a unidade logística mais próxima do seu endereço.`,
      statusLine: `Status atual: Em trânsito · Transportadora: ${esc(carrier)}`,
      ctaLabel: "Acompanhar Pedido",
      footnote: `Previsão estimada de entrega: ${estimate}. Continuaremos enviando atualizações conforme o pedido avançar.`,
      plainBody: `Seu pedido ${p.orderCode} está em trânsito via ${carrier}.\nCódigo de rastreio: ${p.trackingCode}`,
    },
    atualizacao_5d: {
      subject: `Atualização de rastreio: Em trânsito para sua região · Lacrê`,
      leadHtml: `Passando para atualizar o andamento do seu pedido <strong>${esc(p.orderCode)}</strong>: sua encomenda está <strong>em trânsito para ${esc(destination)}</strong> pela transportadora <strong>${esc(carrier)}</strong>.`,
      statusLine: `Etapa atual: Em trânsito para sua região`,
      ctaLabel: "Ver histórico completo",
      footnote: `Você pode acompanhar a linha do tempo completa a qualquer momento clicando no botão acima.`,
      plainBody: `Atualização do pedido ${p.orderCode}: Em trânsito para ${destination}.\nCódigo de rastreio: ${p.trackingCode}`,
    },
    entregue: {
      subject: `Seu pedido ${p.orderCode} foi entregue! · Lacrê`,
      leadHtml: `Seu pedido <strong>${esc(p.orderCode)}</strong> consta como <strong>entregue</strong>! Esperamos que você ame cada mordida lacrente dos seus Lacrês.`,
      statusLine: `Etapa atual: Entregue com sucesso`,
      ctaLabel: "Ver comprovante de rastreio",
      footnote: `Se tiver qualquer dúvida sobre a entrega, responda este e-mail para falar direto com a nossa equipe.`,
      plainBody: `Seu pedido ${p.orderCode} foi entregue! Código de rastreio: ${p.trackingCode}`,
    },
  };

  const cfg = copyByEtapa[etapa];
  const html = renderLacreEmailShell({
    greeting: first ? `Olá, ${first}!` : "Olá!",
    leadHtml: cfg.leadHtml,
    boxLabel: "CÓDIGO DE RASTREIO",
    boxCode: p.trackingCode,
    boxSubtext: cfg.statusLine,
    ctaLabel: cfg.ctaLabel,
    ctaUrl: trackingUrl,
    secondaryLinkLabel: "Ver detalhes em Meu Pedido →",
    secondaryLinkUrl: myOrderUrl,
    footnoteText: cfg.footnote,
    siteUrl,
  });

  const text = `${first ? `Olá, ${first}!\n\n` : ""}${cfg.plainBody}\n\nAcompanhar pedido: ${trackingUrl}\nMeu Pedido: ${myOrderUrl}\n\nDúvidas: ${COMPANY.supportEmail}`;
  return { subject: cfg.subject, html, text };
}

export async function sendResendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string | undefined;
  tag?: string | undefined;
  scheduledAt?: string | undefined;
  /** Endereço para onde vão as respostas (padrão: atendimento da loja). */
  replyTo?: string | undefined;
}): Promise<ResendSendResult> {
  const key = readEnv("RESEND_API_KEY")?.trim();
  if (!key) {
    return {
      ok: false,
      resendId: null,
      statusCode: 0,
      errorMessage: "RESEND_API_KEY não configurada nas variáveis de ambiente.",
    };
  }
  if (!params.to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(params.to)) {
    return {
      ok: false,
      resendId: null,
      statusCode: 400,
      errorMessage: "E-mail do destinatário inválido ou vazio.",
    };
  }

  const headers: Record<string, string> = {
    authorization: `Bearer ${key}`,
    "content-type": "application/json",
  };
  if (params.idempotencyKey) {
    headers["idempotency-key"] = params.idempotencyKey.slice(0, 256);
  }

  const body: Record<string, unknown> = {
    from: ORDER_EMAIL_FROM,
    to: [params.to],
    reply_to: params.replyTo || COMPANY.supportEmail,
    subject: params.subject,
    html: params.html,
    text: params.text,
    tags: [{ name: "type", value: params.tag || "order_tracking" }],
  };
  if (params.scheduledAt) {
    body["scheduled_at"] = params.scheduledAt;
  }

  const isTestEnv = readEnv("NODE_ENV") === "test" || Boolean(readEnv("VITEST"));
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
      const rawText = await res.text().catch(() => "");
      let parsed: Record<string, unknown> = {};
      try {
        parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
      } catch {
        /* plain text error body */
      }

      if (res.ok || res.status === 409) {
        const resendId = typeof parsed["id"] === "string" ? parsed["id"] : null;
        return {
          ok: true,
          resendId,
          statusCode: res.status,
          errorMessage: null,
        };
      }

      // Automatic backoff retry on Resend 429 rate limit (2 req/s limit)
      if (res.status === 429 && attempt < maxAttempts) {
        const retryAfterSec = Number(res.headers?.get?.("retry-after") || "0");
        const delayMs = isTestEnv
          ? 5
          : Number.isFinite(retryAfterSec) && retryAfterSec > 0
            ? Math.min(retryAfterSec * 1000, 4000)
            : attempt * 900;
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }

      const apiMsg =
        typeof parsed["message"] === "string"
          ? parsed["message"]
          : typeof parsed["error"] === "string"
            ? parsed["error"]
            : rawText.slice(0, 220) || `HTTP ${res.status}`;
      return {
        ok: false,
        resendId: null,
        statusCode: res.status,
        errorMessage: `Resend (${res.status}): ${apiMsg}`,
      };
    } catch (err) {
      return {
        ok: false,
        resendId: null,
        statusCode: 0,
        errorMessage: `Erro de rede Resend: ${err instanceof Error ? err.message : "falha desconhecida"}`,
      };
    }
  }

  return {
    ok: false,
    resendId: null,
    statusCode: 429,
    errorMessage: "Resend (429): Limite de requisições atingido temporariamente.",
  };
}

export async function listResendEmails(limit = 100): Promise<{
  ok: boolean;
  emails: ResendListedEmail[];
  errorMessage: string | null;
}> {
  const key = readEnv("RESEND_API_KEY")?.trim();
  if (!key) {
    return {
      ok: false,
      emails: [],
      errorMessage: "RESEND_API_KEY não configurada nas variáveis de ambiente.",
    };
  }

  try {
    const res = await fetch(`https://api.resend.com/emails?limit=${Math.min(100, Math.max(1, limit))}`, {
      method: "GET",
      headers: {
        authorization: `Bearer ${key}`,
        accept: "application/json",
      },
    });
    const rawText = await res.text().catch(() => "");
    let parsed: Record<string, unknown> = {};
    try {
      parsed = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
    } catch {
      /* non-json */
    }
    if (!res.ok) {
      const msg =
        typeof parsed["message"] === "string"
          ? parsed["message"]
          : rawText.slice(0, 220) || `HTTP ${res.status}`;
      return {
        ok: false,
        emails: [],
        errorMessage: `Resend (${res.status}): ${msg}`,
      };
    }

    const rawList = Array.isArray(parsed["data"]) ? parsed["data"] : [];
    const emails: ResendListedEmail[] = rawList
      .map((entry) => {
        const e = entry as Record<string, unknown>;
        const toRaw = e["to"];
        const to = Array.isArray(toRaw)
          ? toRaw.map((x) => String(x || "").trim().toLowerCase()).filter(Boolean)
          : typeof toRaw === "string"
            ? [toRaw.trim().toLowerCase()]
            : [];
        return {
          id: String(e["id"] ?? ""),
          from: String(e["from"] ?? ""),
          to,
          subject: String(e["subject"] ?? ""),
          created_at: String(e["created_at"] ?? new Date().toISOString()),
          last_event: typeof e["last_event"] === "string" ? e["last_event"] : undefined,
        };
      })
      .filter((e) => Boolean(e.id));

    return { ok: true, emails, errorMessage: null };
  } catch (err) {
    return {
      ok: false,
      emails: [],
      errorMessage: `Erro ao consultar API do Resend: ${err instanceof Error ? err.message : "falha desconhecida"}`,
    };
  }
}

// Backwards-compatible order confirmation sender used by checkout & existing unit tests.
// Never throws: an e-mail problem must not break the checkout.
export async function sendOrderEmail(o: OrderEmail): Promise<void> {
  const key = readEnv("RESEND_API_KEY")?.trim();
  if (!key || !o.to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.to)) return;
  const result = await sendResendEmail({
    to: o.to,
    subject: `Pedido ${o.code} confirmado · Lacrê`,
    html: orderEmailHtml(o),
    text: orderEmailText(o),
    idempotencyKey: `order-${o.transactionId}`,
    tag: "order_confirmation",
  });
  if (!result.ok) {
    console.error("Resend order e-mail failed", result.statusCode, result.errorMessage || "");
  }
}
