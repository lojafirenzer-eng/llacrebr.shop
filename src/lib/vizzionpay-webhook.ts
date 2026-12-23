import { getProviderConfig } from "@/lib/payment-config";
import { VIZZIONPAY_API, screenStatus, vizzionHeaders } from "@/lib/vizzionpay";
import { recordVizzionWebhook } from "@/lib/vizzionpay-status";
import {
  findPendingPedidoMatchForWebhook,
  isSupabaseConfigured,
  upsertPedidoFromCheckout,
} from "@/lib/orders/store";
import { sendPedidoEtapaEmail } from "@/lib/orders/email-automation";

// POST /api/public/vizzionpay-webhook
// Recebe o callbackUrl de cada Pix (com ?order=PS...) e o webhook "Transação paga" do painel da VizzionPay.
// O corpo é só um aviso: confirma com uma consulta à VizzionPay antes de gravar o pedido como
// pago no Supabase (/admin) e enviar a confirmação (uma só por transação, via idempotência).
// Correlaciona automaticamente com o pedido PS... criado no checkout para nunca gerar duplicados CMX... sem e-mail.

const text = (body: string, status = 200) =>
  new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });

function pickString(...values: unknown[]): string {
  for (const v of values) {
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}

export async function handleVizzionWebhookPost(request: Request): Promise<Response> {
  const body = await request.json().catch(() => null);
  const expected = (typeof process !== "undefined" ? process.env["VIZZIONPAY_WEBHOOK_TOKEN"] : "")?.trim() || undefined;
  const result = recordVizzionWebhook(body, expected);
  if (!result.ok) return result.reason === "token" ? text("refused", 401) : text("ok");
  if (result.hint !== "PAID") return text("ok");

  try {
    const gateway = getProviderConfig("vizzionpay");
    if (!gateway || gateway.provider !== "vizzionpay" || !isSupabaseConfigured()) return text("ok");
    const res = await fetch(`${VIZZIONPAY_API}/transactions?id=${encodeURIComponent(result.id)}`, {
      headers: { accept: "application/json", ...vizzionHeaders(gateway.publicKey, gateway.secretKey) },
    });
    if (!res.ok) return text("ok");
    const data = await res.json().catch(() => ({}));
    const t = Array.isArray(data) ? data[0] : data?.data && typeof data.data === "object" ? data.data : data;
    if (screenStatus(t?.status) !== "PAID") return text("ok");

    const urlOrderHint = new URL(request.url).searchParams.get("order")?.trim() || "";
    const order = vizzionPaidOrder(t, result.id, body, urlOrderHint);
    const now = Date.now();

    // Correlate with existing checkout order (PS...) whenever possible so we preserve real customer name/email/phone
    // instead of creating a ghost CMX... row without email.
    let targetExternalOrderId = order.orderCode;
    let resolvedName = order.customerName;
    let resolvedEmail = order.customerEmail;
    let resolvedPhone = order.customerPhone;
    try {
      const matched = await findPendingPedidoMatchForWebhook({
        orderCodeHint: urlOrderHint || order.orderCode,
        customerEmail: order.customerEmail || undefined,
        amount: order.amount,
        nowMs: now,
      });
      if (matched) {
        targetExternalOrderId = matched.external_order_id;
        if (!resolvedName && matched.cliente_nome) resolvedName = matched.cliente_nome;
        if (!resolvedEmail && matched.cliente_email) resolvedEmail = matched.cliente_email;
        if (!resolvedPhone && matched.cliente_telefone) resolvedPhone = matched.cliente_telefone;
      }
    } catch {
      /* fallback to direct upsert when lookup is unavailable */
    }

    const saved = await upsertPedidoFromCheckout({
      externalOrderId: targetExternalOrderId,
      clienteNome: resolvedName,
      clienteEmail: resolvedEmail,
      clienteTelefone: resolvedPhone,
      amount: order.amount,
      statusPagamento: "Pago",
      dataPagamentoIso: new Date(now).toISOString(),
    });
    const alreadySent = saved.email_logs.some((l) => l.etapa === "confirmacao" && l.status === "enviado");
    if (!alreadySent && saved.cliente_email) {
      await sendPedidoEtapaEmail(saved, "confirmacao", {
        trigger: "auto",
        now,
        items: order.items,
        method: "pix",
        idempotencyOverride: `order-${result.id}`,
      });
    }
  } catch (err) {
    console.error("VizzionPay webhook error", err instanceof Error ? err.message : "");
  }
  return text("ok");
}

export function vizzionPaidOrder(t: any, id: string, webhookBody?: any, urlOrderHint?: string) {
  const value = Number(t?.amount ?? webhookBody?.transaction?.amount);
  const rawProducts = Array.isArray(t?.products)
    ? t.products
    : Array.isArray(webhookBody?.transaction?.products)
      ? webhookBody.transaction.products
      : [];
  const items = rawProducts
    .map((p: any) => ({
      name: String(p?.name ?? "Lacrê").slice(0, 120),
      quantity: Number(p?.quantity) || 1,
      price: Number(p?.price) || 0,
    }))
    .slice(0, 30);

  const clientObj = t?.client ?? t?.customer ?? t?.payer ?? webhookBody?.client ?? webhookBody?.transaction?.client ?? {};
  const customerEmail = pickString(
    clientObj?.email,
    t?.clientEmail,
    webhookBody?.client?.email,
    webhookBody?.customer?.email,
  ).toLowerCase();
  const customerName = pickString(
    clientObj?.name,
    t?.clientName,
    webhookBody?.client?.name,
    webhookBody?.customer?.name,
  );
  const customerPhone = pickString(
    clientObj?.phone,
    t?.clientPhone,
    webhookBody?.client?.phone,
    webhookBody?.customer?.phone,
  );
  const orderCode = pickString(
    urlOrderHint,
    t?.identifier,
    t?.clientIdentifier,
    t?.metadata?.orderId,
    webhookBody?.transaction?.identifier,
    webhookBody?.transaction?.clientIdentifier,
    webhookBody?.transaction?.metadata?.orderId,
    id,
  ).slice(0, 40);

  return {
    customerEmail,
    customerName: customerName || undefined,
    customerPhone: customerPhone || undefined,
    orderCode,
    amount: Number.isFinite(value) ? value : 0,
    items,
  };
}
