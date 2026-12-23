import qrcode from "qrcode-generator";
import { z } from "zod";
import { sendXPurchase } from "@/lib/x-conversions";
import { sendPedidoEtapaEmail } from "@/lib/orders/email-automation";
import { isSupabaseConfigured, upsertPedidoFromCheckout } from "@/lib/orders/store";
import { sendOrderEmail } from "@/lib/order-email";
import { buildTikTokPayload, sendTikTokEvent, tikTokRequestUser } from "@/lib/tiktok-events";
import {
  claimLiberPayDeliveryId,
  getTrackedLiberPayOrder,
  getTrackedLiberPayStatus,
  inspectLiberPayDepositResponse,
  liberPayAuthHeaders,
  liberPayPixBody,
  liberPayStatusUrl,
  mapLiberPayWebhookEventToStatus,
  parseLiberPayStatusResponse,
  recordLiberPayDiagnostic,
  registerLiberPayTransaction,
  shouldApplyLiberPayStatusTransition,
  verifyLiberPayWebhookSignature,
  type LiberPayApiError,
  type NormalizedPixStatus,
} from "@/lib/liberpay";
import {
  getPaymentGatewayConfig,
  type LiberPayConfig,
  type PaymentGatewayConfig,
  type PaymentProvider,
} from "@/lib/payment-config";
import { readEnv } from "@/lib/recovery/edge-crypto";
import {
  markAttributedOrderStatus,
  recordAttributedOrder,
  redeemRecoveryToken,
  validateRecoveryToken,
} from "@/lib/recovery/store";
import type { RecoveryCycleId } from "@/lib/recovery/types";
// @ts-expect-error plain browser module without type declarations
import { buildOrder, isSellableKit, isValidCpf, isValidPhone, isValidCep, normalizeCoupon, MAX_INSTALLMENTS, MAX_ORDER_VALUE } from "../../public/cart/cart-core.js";

// Centralized server-side payment router (LiberPay exclusive):
//   - GET / POST /api/public/payment
//   - GET /api/public/payment-status
//   - POST /api/public/liberpay-webhook
// Other gateways (vtxpag, HideFy, SyncPay, VizzionPay) are disabled and return 410.

const digits = (s: string) => s.replace(/\D/g, "");
const text = (max: number) => z.string().trim().min(1).max(max);

const PaymentBody = z.object({
  method: z.enum(["pix", "card"]),
  shippingMethod: z.enum(["correios-gratis", "sedex", "correios-expresso"]).optional().default("correios-gratis"),
  installments: z.number().int().min(1).max(MAX_INSTALLMENTS as number).optional().default(1),
  items: z
    .array(
      z.object({
        id: z.string().max(120).refine((id) => Boolean(isSellableKit(id)), "Produto indisponível para venda"),
        qty: z.number().int().min(1).max(20),
      }),
    )
    .min(1)
    .max(10)
    .refine((items) => items.some((i) => i.id !== "bump-1"), "Escolha um kit"),
  coupon: z.string().max(40).nullish(),
  customer: z.object({
    name: z
      .string()
      .trim()
      .min(3)
      .max(120)
      .refine((v) => v.split(/\s+/).filter(Boolean).length >= 2, "Informe nome e sobrenome"),
    email: z.string().trim().email().max(160),
    document: z.string().refine((v) => isValidCpf(v), "CPF inválido"),
    phone: z.string().refine((v) => isValidPhone(v), "Telefone inválido"),
  }),
  address: z.object({
    zipcode: z.string().refine((v) => isValidCep(v), "CEP inválido"),
    street: text(160),
    number: text(20),
    complement: z.string().trim().max(80).optional().default(""),
    district: text(100),
    city: text(100),
    state: z.string().trim().length(2),
  }),
  tracking: z.record(z.string(), z.string().max(200)).optional(),
  card: z
    .object({
      number: z.string().regex(/^\d{13,19}$/),
      holderName: z.string().trim().min(3).max(60),
      expiryMonth: z.string().regex(/^(0[1-9]|1[0-2])$/),
      expiryYear: z.string().regex(/^20\d{2}$/),
      cvv: z.string().regex(/^\d{3,4}$/),
    })
    .optional(),
  device: z
    .object({
      http_browser_language: z.string().max(20),
      http_browser_color_depth: z.number().int().min(0).max(64),
      http_browser_screen_height: z.number().int().min(0).max(20000),
      http_browser_screen_width: z.number().int().min(0).max(20000),
      http_browser_time_difference: z.number().int().min(-900).max(900),
      http_browser_java_enabled: z.boolean(),
      http_browser_javascript_enabled: z.boolean(),
    })
    .partial()
    .optional(),
  recovery: z
    .object({
      token: z.string().trim().max(120).optional(),
      visitorId: z.string().trim().min(4).max(80).optional(),
    })
    .optional(),
});

const FIELD_LABELS: Record<string, string> = {
  name: "Nome",
  email: "E-mail",
  document: "CPF",
  phone: "Celular",
  zipcode: "CEP",
  street: "Rua",
  number: "Número",
  district: "Bairro",
  city: "Cidade",
  state: "Estado",
  holderName: "Nome no cartão",
  expiryMonth: "Validade",
  expiryYear: "Validade",
  cvv: "CVV",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const okText = () =>
  new Response("ok", {
    status: 200,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });

function buildQrSvg(pixCode: string): string {
  try {
    const qr = qrcode(0, "M");
    qr.addData(pixCode);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  } catch {
    return "";
  }
}

// Bounded idempotency guard ensuring paid side effects (confirmation email + conversion event)
// execute at most once per transaction across webhook deliveries and status polling.
const MAX_PAID_SIDE_EFFECTS = 1000;
const paidSideEffectsProcessed = new Set<string>();

function claimPaidSideEffects(txId: string): boolean {
  if (!txId) return false;
  if (paidSideEffectsProcessed.has(txId)) return false;
  if (paidSideEffectsProcessed.size >= MAX_PAID_SIDE_EFFECTS) {
    const oldest = paidSideEffectsProcessed.values().next().value;
    if (oldest) paidSideEffectsProcessed.delete(oldest);
  }
  paidSideEffectsProcessed.add(txId);
  return true;
}

export function clearPaidSideEffectsCacheForTests(): void {
  paidSideEffectsProcessed.clear();
}

async function syncPaidOrderAndSendConfirmation(params: {
  orderCode: string;
  transactionId: string;
  customerEmail: string;
  customerName?: string | undefined;
  customerPhone?: string | undefined;
  amount: number;
  items: { name: string; quantity: number; price: number }[];
  method: "pix" | "card";
}): Promise<void> {
  try {
    const now = Date.now();
    if (!isSupabaseConfigured()) {
      await sendOrderEmail({
        to: params.customerEmail,
        name: params.customerName,
        code: params.orderCode,
        transactionId: params.transactionId,
        amount: params.amount,
        items: params.items,
        method: params.method,
        paidAt: now,
      });
      return;
    }

    const saved = await upsertPedidoFromCheckout({
      externalOrderId: params.orderCode,
      clienteNome: params.customerName,
      clienteEmail: params.customerEmail,
      clienteTelefone: params.customerPhone,
      amount: params.amount,
      statusPagamento: "Pago",
      dataPagamentoIso: new Date(now).toISOString(),
    });
    const alreadySentConfirmacao = saved.email_logs.some(
      (l) => l.etapa === "confirmacao" && l.status === "enviado",
    );
    if (!alreadySentConfirmacao && saved.cliente_email) {
      await sendPedidoEtapaEmail(saved, "confirmacao", {
        trigger: "auto",
        now,
        items: params.items,
        method: params.method,
        idempotencyOverride: `order-${params.transactionId}`,
      });
    }
  } catch (err) {
    console.error("Order tracking sync error", err instanceof Error ? err.message : "");
  }
}

async function fetchLiberPayAuthoritativeStatus(
  gateway: LiberPayConfig,
  transactionId: string,
): Promise<{ ok: true; status: NormalizedPixStatus; raw: Record<string, unknown> } | { ok: false; status: number }> {
  try {
    const authHeaders = await liberPayAuthHeaders(gateway);
    const res = await fetch(liberPayStatusUrl(gateway, transactionId), {
      method: "GET",
      headers: {
        accept: "application/json",
        ...authHeaders,
      },
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) return { ok: false, status: res.status };
    return { ok: true, status: parseLiberPayStatusResponse(data), raw: data };
  } catch (err) {
    const status = Number((err as LiberPayApiError | null)?.status ?? 0);
    return { ok: false, status };
  }
}

async function handlePaymentGet(): Promise<Response> {
  return json({ cardEnabled: false, xCompraServidor: Boolean(readEnv("X_PIXEL_TOKEN")) });
}

async function handlePaymentPost(request: Request): Promise<Response> {
  let parsed;
  try {
    parsed = PaymentBody.safeParse(await request.json());
  } catch {
    return json({ error: "Pedido inválido." }, 400);
  }
  if (!parsed.success) {
    const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[i.path.length - 1])))];
    const labels = fields.map((f) => FIELD_LABELS[f]).filter(Boolean);
    return json({ error: labels.length ? `Confira: ${labels.join(", ")}.` : "Confira os dados do pedido." }, 400);
  }

  const { items, coupon, address, method, shippingMethod, recovery } = parsed.data;
  if (method === "card") {
    return json(
      {
        error:
          "No momento o checkout está aceitando apenas Pix com aprovação imediata. Escolha Pix para finalizar seu pedido.",
      },
      424,
    );
  }

  let validatedRecovery: Extract<ReturnType<typeof validateRecoveryToken>, { valid: true }> | null = null;
  if (recovery?.token) {
    const check = validateRecoveryToken({ token: recovery.token, items, method });
    if (check.valid) validatedRecovery = check;
  }

  const effectiveCoupon = validatedRecovery ? null : normalizeCoupon(coupon);
  const origin = new URL(request.url).origin;
  const order = buildOrder(
    items,
    { coupon: effectiveCoupon, cep: digits(address.zipcode), method, shippingMethod },
    origin,
  );
  if (!order.products.length || order.totals.total <= 0) return json({ error: "Seu carrinho está vazio." }, 400);

  if (order.totals.products > MAX_ORDER_VALUE * 100) {
    return json({ error: `O valor máximo por pedido é R$ ${MAX_ORDER_VALUE},00. Remova algum item do carrinho.` }, 400);
  }

  if (validatedRecovery) {
    const discountCents = Math.min(order.totals.products, validatedRecovery.discountCents);
    order.totals.discount = discountCents;
    order.totals.total = Math.max(0, order.totals.products + order.totals.shipping - discountCents);
  }

  if (Math.round(order.totals.total) < 100) {
    return json({ error: "O valor mínimo do pedido para pagamento Pix é R$ 1,00." }, 400);
  }

  let activeGateway: PaymentGatewayConfig | null = null;
  try {
    activeGateway = getPaymentGatewayConfig();
  } catch (err) {
    const reason = err instanceof Error ? err.message.replace(/\s+/g, " ").trim().slice(0, 160) : "";
    console.error("Payment gateway config invalid", reason);
    return json(
      {
        error: reason
          ? `Configuração da LiberPay inválida: ${reason}`
          : "Configuração da LiberPay inválida. Revise as variáveis de ambiente.",
      },
      503,
    );
  }

  if (!activeGateway || activeGateway.provider !== "liberpay") {
    return json(
      {
        error:
          "Credenciais da LiberPay não encontradas no ambiente do servidor. Configure LIBERPAY_CLIENT_ID e LIBERPAY_CLIENT_SECRET em Settings → Secrets e republique a aplicação.",
      },
      503,
    );
  }

  const code =
    "PS" + Date.now().toString(36).toUpperCase().slice(-5) + Math.random().toString(36).slice(2, 5).toUpperCase();
  const ip =
    (request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "")
      .split(",")[0]
      ?.trim()
      .slice(0, 45) || "";
  const trackingWithAttribution = validatedRecovery
    ? {
        ...(parsed.data.tracking ?? {}),
        utm_campaign: parsed.data.tracking?.["utm_campaign"] || validatedRecovery.campaign.id,
      }
    : parsed.data.tracking;
  const chargeInput = {
    ...parsed.data,
    tracking: trackingWithAttribution,
    buyer: { twclid: parsed.data.tracking?.["twclid"], ip, ua: request.headers.get("user-agent") || undefined },
  };
  const amount = order.totals.total / 100;

  const tikTokContents = (
    order.products as { code: string; name: string; unit_price: number; quantity: number }[]
  ).map((p) => ({
    content_id: p.code,
    content_type: "product" as const,
    content_name: p.name,
    price: p.unit_price / 100,
    quantity: p.quantity,
  }));
  const tikTokUser = tikTokRequestUser(request, parsed.data.tracking?.["ttclid"], {
    email: parsed.data.customer.email,
    phone: parsed.data.customer.phone,
    document: parsed.data.customer.document,
  });

  const visitorId = recovery?.visitorId || `anon_${code}`;
  const itemCount = items.reduce((sum, i) => sum + i.qty, 0);
  const mappedOrderItems = (order.products as { name: string; unit_price: number; quantity: number }[]).map((p) => ({
    name: p.name,
    quantity: p.quantity,
    price: p.unit_price / 100,
  }));

  const recordOrder = (transaction: string, status: NormalizedPixStatus) => {
    if (validatedRecovery) {
      redeemRecoveryToken(validatedRecovery.promo.id, code, transaction);
    }
    recordAttributedOrder({
      orderId: code,
      transactionId: transaction,
      visitorId,
      campaignId: (validatedRecovery?.campaign.id ?? null) as RecoveryCycleId | null,
      tokenId: validatedRecovery?.promo.id ?? null,
      promoCode: validatedRecovery?.promo.code ?? null,
      method,
      status,
      grossBrl: order.totals.products / 100,
      discountBrl: order.totals.discount / 100,
      shippingBrl: order.totals.shipping / 100,
      netBrl: order.totals.total / 100,
      itemCount,
    });
    if (isSupabaseConfigured()) {
      void upsertPedidoFromCheckout({
        externalOrderId: code,
        clienteNome: parsed.data.customer.name,
        clienteEmail: parsed.data.customer.email,
        clienteTelefone: parsed.data.customer.phone,
        amount,
        statusPagamento: status === "PAID" ? "Pago" : "Pendente",
        dataPagamentoIso: status === "PAID" ? new Date().toISOString() : null,
      }).catch(() => {});
    }
  };

  let authHeaders: Record<string, string>;
  try {
    authHeaders = await liberPayAuthHeaders(activeGateway);
  } catch (err) {
    const lpErr = err as LiberPayApiError | null;
    const authStatus = Number(lpErr?.status ?? 0);
    const detail = `${lpErr?.code ? ` · ${lpErr.code}` : ""}${lpErr?.apiMessage ? `: ${lpErr.apiMessage}` : ""}`;
    recordLiberPayDiagnostic({
      stage: authStatus ? "auth" : "network",
      orderCode: code,
      transactionId: null,
      httpStatus: authStatus,
      rawStatus: null,
      amount,
      errorCode: lpErr?.code || null,
      errorMessage: lpErr?.apiMessage || (err instanceof Error ? err.message : "Auth failed"),
      acquirerMessage: null,
      responseKeys: [],
    });
    console.error("LiberPay auth error", authStatus || (err instanceof Error ? err.message : ""), lpErr?.apiMessage ?? "");
    if (authStatus === 401) {
      return json(
        {
          error: `Credenciais rejeitadas pela LiberPay (HTTP 401${detail}). Confira LIBERPAY_CLIENT_ID e LIBERPAY_CLIENT_SECRET em Settings → Secrets.`,
        },
        424,
      );
    }
    if (authStatus === 403) {
      return json(
        {
          error: `Acesso recusado pela LiberPay (HTTP 403${detail}). Confira LIBERPAY_CLIENT_ID, LIBERPAY_CLIENT_SECRET e se o IP de origem está autorizado no painel da LiberPay (ou configure LIBERPAY_PROXY_URL).`,
        },
        424,
      );
    }
    if (authStatus === 429) {
      return json({ error: "Limite de requisições da LiberPay atingido (HTTP 429). Tente novamente em instantes." }, 429);
    }
    return json(
      {
        error: authStatus
          ? `Falha na autenticação com a LiberPay (HTTP ${authStatus}${detail}).`
          : "Falha de comunicação ao autenticar na API da LiberPay. Tente novamente em instantes.",
      },
      424,
    );
  }

  const depositUrl = `${activeGateway.apiBaseUrl}${activeGateway.pixCreatePath}`;
  const payload = liberPayPixBody(order, chargeInput, code, origin);
  let lpStatus = 0;
  let lpRaw: unknown = {};
  try {
    const res = await fetch(depositUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        ...authHeaders,
      },
      body: JSON.stringify(payload),
    });
    lpStatus = res.status;
    lpRaw = await res.json().catch(() => ({}));
  } catch (err) {
    const msg = err instanceof Error ? err.message : "network error";
    recordLiberPayDiagnostic({
      stage: "network",
      orderCode: code,
      transactionId: null,
      httpStatus: 0,
      rawStatus: null,
      amount,
      errorCode: "network_error",
      errorMessage: msg,
      acquirerMessage: null,
      responseKeys: [],
    });
    console.error("LiberPay deposit network error", msg);
    return json(
      { error: "Falha de comunicação com a API da LiberPay ao gerar o Pix. Tente novamente em instantes." },
      424,
    );
  }

  const inspection = inspectLiberPayDepositResponse(lpStatus, lpRaw);
  if (!inspection.ok) {
    const diag = recordLiberPayDiagnostic({
      stage: inspection.reason,
      orderCode: code,
      transactionId: inspection.transactionId || null,
      httpStatus: lpStatus,
      rawStatus: inspection.rawStatus || null,
      amount,
      errorCode: inspection.errorCode || null,
      errorMessage: inspection.errorMessage || null,
      acquirerMessage: inspection.acquirerMessage || null,
      responseKeys: inspection.responseKeys,
    });
    const errCode = diag.errorCode ?? "";
    const errMsg = diag.acquirerMessage || diag.errorMessage || "";
    const detail = `${errCode ? ` · ${errCode}` : ""}${errMsg ? `: ${errMsg}` : ""}`;
    console.error(
      "LiberPay deposit failed",
      JSON.stringify({
        stage: diag.stage,
        orderCode: diag.orderCode,
        transactionId: diag.transactionId,
        httpStatus: diag.httpStatus,
        rawStatus: diag.rawStatus,
        errorCode: diag.errorCode,
        errorMessage: diag.errorMessage,
        acquirerMessage: diag.acquirerMessage,
        responseKeys: diag.responseKeys,
      }),
    );
    if (lpStatus === 401) {
      return json(
        {
          error: `Token ou credenciais rejeitados pela LiberPay (HTTP 401${detail}). Confira LIBERPAY_CLIENT_ID e LIBERPAY_CLIENT_SECRET.`,
        },
        424,
      );
    }
    if (lpStatus === 403) {
      return json(
        {
          error: `Requisição bloqueada pela LiberPay (HTTP 403${detail}). Verifique o IP autorizado no painel da LiberPay ou configure LIBERPAY_PROXY_URL.`,
        },
        424,
      );
    }
    if (lpStatus === 409) {
      return json(
        { error: `Pedido duplicado na LiberPay (HTTP 409${detail}). Tente gerar o Pix novamente.` },
        409,
      );
    }
    if (lpStatus === 429) {
      return json({ error: "Limite de requisições da LiberPay atingido (HTTP 429). Aguarde alguns segundos e tente novamente." }, 429);
    }
    if (inspection.reason === "acquirer_failed") {
      return json(
        {
          error: errMsg
            ? `Cobrança Pix recusada pelo adquirente na LiberPay (HTTP ${lpStatus || 502}${errCode ? ` · ${errCode}` : ""}): ${errMsg}`
            : `Cobrança Pix retornou status Failed no adquirente da LiberPay (HTTP ${lpStatus || 502}, sem QR Code gerado). Verifique a habilitação do adquirente (ex.: N2), limites da conta e dados do pagador no painel da LiberPay.`,
        },
        424,
      );
    }
    if (inspection.reason === "missing_qr" || inspection.reason === "invalid_qr") {
      return json(
        {
          error: `A LiberPay criou o registro da cobrança (HTTP ${lpStatus || 200}), mas o adquirente não retornou um código Pix Copia e Cola válido${errMsg ? `: ${errMsg}` : ""}.`,
        },
        424,
      );
    }
    return json(
      {
        error: errMsg
          ? `Erro da LiberPay (HTTP ${lpStatus || 502}${errCode ? ` · ${errCode}` : ""}): ${errMsg}`
          : `Não foi possível gerar o Pix na LiberPay (HTTP ${lpStatus || 502}). Confira os dados e tente novamente.`,
      },
      424,
    );
  }

  const lpTx = inspection.tx;
  // A newly created Pix charge with a valid EMV code starts as PENDING — never treat creation as paid.
  const initialStatus = "PENDING" as const;
  const provider: PaymentProvider = "liberpay";
  const qrSvg = buildQrSvg(lpTx.pixCode);
  const qrImage = qrSvg ? `data:image/svg+xml;utf8,${encodeURIComponent(qrSvg)}` : undefined;

  recordLiberPayDiagnostic({
    stage: "created",
    orderCode: code,
    transactionId: lpTx.transactionId,
    httpStatus: lpStatus,
    rawStatus: lpTx.status,
    amount,
    errorCode: null,
    errorMessage: null,
    acquirerMessage: null,
    responseKeys: [],
  });

  registerLiberPayTransaction(lpTx.transactionId, initialStatus, {
    provider: "liberpay",
    code,
    email: parsed.data.customer.email,
    name: parsed.data.customer.name,
    amount,
    items: mappedOrderItems,
    sourceUrl: `${origin}/checkout`,
    twclid: parsed.data.tracking?.["twclid"],
  });
  recordOrder(lpTx.transactionId, initialStatus);
  await sendTikTokEvent(
    readEnv("TIKTOK_ACCESS_TOKEN"),
    buildTikTokPayload(
      "Purchase",
      `pix-${lpTx.transactionId}`,
      { currency: "BRL", value: amount, contents: tikTokContents },
      `${origin}/checkout`,
      tikTokUser,
    ),
  );

  return json({
    transaction: lpTx.transactionId,
    code,
    amount,
    status: initialStatus,
    pix: lpTx.pixCode,
    qrSvg,
    qrImage,
    expiresAt: lpTx.expiresAt,
    provider,
  });
}

async function handlePaymentStatusGet(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const id = url.searchParams.get("id") || "";
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(id)) return json({ error: "Pedido inválido." }, 400);

  let gateway: PaymentGatewayConfig | null = null;
  try {
    gateway = getPaymentGatewayConfig();
  } catch {
    return json({ error: "Pagamentos indisponíveis." }, 503);
  }

  const tracked = getTrackedLiberPayStatus(id);
  const tw = url.searchParams.get("tw") || "";
  const validTw = /^[A-Za-z0-9_-]{1,200}$/.test(tw) ? tw : undefined;
  const clientIp =
    (request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "")
      .split(",")[0]
      ?.trim()
      .slice(0, 45) || undefined;
  const userAgent = request.headers.get("user-agent") || undefined;

  const firePaidSideEffects = async (rawTx?: Record<string, unknown>) => {
    if (!claimPaidSideEffects(id)) return;
    const trackedOrder = getTrackedLiberPayOrder(id);
    const payer =
      rawTx?.["payer"] && typeof rawTx["payer"] === "object"
        ? (rawTx["payer"] as Record<string, unknown>)
        : rawTx?.["customer"] && typeof rawTx["customer"] === "object"
          ? (rawTx["customer"] as Record<string, unknown>)
          : undefined;
    const email =
      trackedOrder?.email ||
      (typeof payer?.["email"] === "string" ? payer["email"].trim() : "");
    const name =
      trackedOrder?.name ||
      (typeof payer?.["name"] === "string" ? payer["name"].trim() : undefined);
    const phone = typeof payer?.["phone"] === "string" ? payer["phone"].trim() : undefined;
    const rawAmount = Number(rawTx?.["amount"]);
    const amount =
      trackedOrder?.amount ?? (Number.isFinite(rawAmount) && rawAmount > 0 ? rawAmount : 0);
    const code = trackedOrder?.code || String(rawTx?.["external_id"] ?? id).slice(0, 40);
    const items = trackedOrder?.items ?? [];

    await Promise.all([
      syncPaidOrderAndSendConfirmation({
        customerEmail: email,
        customerName: name,
        customerPhone: phone,
        orderCode: code,
        transactionId: id,
        amount,
        items,
        method: "pix",
      }),
      sendXPurchase({
        conversionId: id,
        value: Number.isFinite(amount) && amount > 0 ? amount : 0,
        contents: [],
        sourceUrl: trackedOrder?.sourceUrl || `${url.origin}/checkout`,
        identifiers: {
          twclid: validTw || trackedOrder?.twclid,
          email: email || undefined,
          phone,
          ip: clientIp,
          userAgent,
        },
      }),
    ]);
  };

  if (tracked && tracked !== "PENDING") {
    markAttributedOrderStatus(id, tracked);
    if (tracked === "PAID") {
      await firePaidSideEffects();
    }
    return json({ status: tracked });
  }

  if (!gateway || gateway.provider !== "liberpay") {
    return json({ error: "Pagamentos indisponíveis." }, 503);
  }

  const check = await fetchLiberPayAuthoritativeStatus(gateway, id);
  if (!check.ok) {
    if (check.status === 429) return json({ status: tracked ?? "PENDING" });
    if (tracked) return json({ status: tracked });
    return json({ error: "Não encontrado." }, check.status === 404 ? 404 : 424);
  }

  const incoming = check.status;
  const effectiveStatus = shouldApplyLiberPayStatusTransition(tracked, incoming) ? incoming : (tracked ?? incoming);
  registerLiberPayTransaction(id, effectiveStatus, { provider: "liberpay" });
  if (effectiveStatus !== "PENDING") {
    markAttributedOrderStatus(id, effectiveStatus);
  }
  if (effectiveStatus === "PAID") {
    await firePaidSideEffects(check.raw);
  }
  return json({ status: effectiveStatus });
}

async function handleLiberPayWebhookPost(request: Request): Promise<Response> {
  const rawBody = await request.text().catch(() => "");
  const webhookSecret = readEnv("LIBERPAY_WEBHOOK_SECRET")?.trim() || "";
  const sigHeader =
    request.headers.get("x-liberpay-signature") ||
    request.headers.get("x-signature") ||
    request.headers.get("x-hub-signature-256") ||
    request.headers.get("signature");
  const tsHeader =
    request.headers.get("x-liberpay-timestamp") ||
    request.headers.get("x-timestamp");

  if (webhookSecret) {
    if (!verifyLiberPayWebhookSignature(sigHeader, tsHeader, rawBody, webhookSecret)) {
      return new Response("invalid signature", { status: 401 });
    }
  }

  let body: any;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return webhookSecret ? okText() : new Response("invalid payload", { status: 400 });
  }

  const eventType =
    request.headers.get("x-liberpay-event")?.trim().slice(0, 80) ||
    (typeof body?.event === "string" ? body.event.trim().slice(0, 80) : "") ||
    (typeof body?.type === "string" ? body.type.trim().slice(0, 80) : "");
  const payload =
    body?.data && typeof body.data === "object"
      ? (body.data as Record<string, unknown>)
      : body?.transaction && typeof body.transaction === "object"
        ? (body.transaction as Record<string, unknown>)
        : body?.qrCodeResponse && typeof body.qrCodeResponse === "object"
          ? (body.qrCodeResponse as Record<string, unknown>)
          : body && typeof body === "object"
            ? (body as Record<string, unknown>)
            : null;

  const mapped = mapLiberPayWebhookEventToStatus(eventType, payload?.["status"] ?? payload?.["transactionStatus"]);
  if (!mapped || !payload) {
    return webhookSecret ? okText() : new Response("invalid webhook event", { status: 401 });
  }

  const rawId =
    payload["transactionId"] ??
    payload["transaction_id"] ??
    payload["id"] ??
    body?.transactionId ??
    body?.transaction_id ??
    body?.id;
  const txId = typeof rawId === "string" ? rawId.trim() : "";
  if (!/^[A-Za-z0-9_-]{4,120}$/.test(txId)) {
    return webhookSecret ? okText() : new Response("invalid transaction", { status: 401 });
  }

  let gateway: PaymentGatewayConfig | null = null;
  try {
    gateway = getPaymentGatewayConfig();
  } catch {
    gateway = null;
  }

  // Defense-in-depth / Fail-closed verification:
  // - If LIBERPAY_WEBHOOK_SECRET is not set, we MUST authoritatively verify the transaction
  //   directly with LiberPay's status API before trusting the webhook.
  // - Even when HMAC is valid, if LiberPay API is reachable and disputes PAID, never mark PAID.
  let authoritativeStatus: NormalizedPixStatus = mapped;
  let authoritativeRaw: Record<string, unknown> | undefined;
  if (!webhookSecret) {
    if (!gateway || gateway.provider !== "liberpay") {
      return new Response("unverified webhook", { status: 401 });
    }
    const check = await fetchLiberPayAuthoritativeStatus(gateway, txId);
    if (!check.ok || check.status !== mapped) {
      return new Response("unverified webhook", { status: 401 });
    }
    authoritativeStatus = check.status;
    authoritativeRaw = check.raw;
  } else if (mapped === "PAID" && gateway && gateway.provider === "liberpay") {
    const check = await fetchLiberPayAuthoritativeStatus(gateway, txId);
    if (check.ok && check.status !== "PAID") {
      return okText();
    }
    if (check.ok) authoritativeRaw = check.raw;
  }

  const deliveryId =
    request.headers.get("x-liberpay-delivery-id")?.trim().slice(0, 120) ||
    request.headers.get("x-delivery-id")?.trim().slice(0, 120) ||
    null;
  if (!claimLiberPayDeliveryId(deliveryId)) {
    return okText();
  }

  const currentStatus = getTrackedLiberPayStatus(txId);
  if (!shouldApplyLiberPayStatusTransition(currentStatus, authoritativeStatus, eventType)) {
    return okText();
  }

  const tracked = getTrackedLiberPayOrder(txId);
  const payerSource = authoritativeRaw ?? payload;
  const payer =
    payerSource["payer"] && typeof payerSource["payer"] === "object"
      ? (payerSource["payer"] as Record<string, unknown>)
      : payload["customer"] && typeof payload["customer"] === "object"
        ? (payload["customer"] as Record<string, unknown>)
        : undefined;
  const rawReais = Number(payload["amount"] ?? authoritativeRaw?.["amount"]);
  const amount = tracked?.amount ?? (Number.isFinite(rawReais) && rawReais > 0 ? rawReais : 0);
  const email = tracked?.email || (typeof payer?.["email"] === "string" ? payer["email"].trim() : "");
  const name = tracked?.name || (typeof payer?.["name"] === "string" ? payer["name"].trim() : undefined);
  const phone = typeof payer?.["phone"] === "string" ? payer["phone"].trim() : undefined;
  const code = tracked?.code || String(payload["external_id"] ?? txId).slice(0, 40);
  const items = tracked?.items ?? [];

  registerLiberPayTransaction(txId, authoritativeStatus, {
    provider: "liberpay",
    code,
    email,
    name,
    amount,
    items,
    sourceUrl: tracked?.sourceUrl || `${new URL(request.url).origin}/checkout`,
    twclid: tracked?.twclid,
  });

  if (authoritativeStatus !== "PENDING") {
    markAttributedOrderStatus(txId, authoritativeStatus);
  }

  if (authoritativeStatus === "PAID" && claimPaidSideEffects(txId)) {
    await Promise.all([
      syncPaidOrderAndSendConfirmation({
        customerEmail: email,
        customerName: name,
        customerPhone: phone,
        orderCode: code,
        transactionId: txId,
        amount,
        items,
        method: "pix",
      }),
      sendXPurchase({
        conversionId: txId,
        value: Number.isFinite(amount) && amount > 0 ? amount : 0,
        contents: [],
        sourceUrl: tracked?.sourceUrl || `${new URL(request.url).origin}/checkout`,
        identifiers: {
          twclid: tracked?.twclid,
          email: email || undefined,
          phone,
        },
      }),
    ]);
  }

  return okText();
}

export async function handlePaymentRouter(request: Request): Promise<Response | null> {
  const pathname = new URL(request.url).pathname;
  if (pathname === "/api/public/payment") {
    if (request.method === "GET") return handlePaymentGet();
    if (request.method === "POST") return handlePaymentPost(request);
    return null;
  }
  if (pathname === "/api/public/payment-status" && request.method === "GET") {
    return handlePaymentStatusGet(request);
  }
  if (pathname === "/api/public/liberpay-webhook" && request.method === "POST") {
    return handleLiberPayWebhookPost(request);
  }
  if (
    (pathname === "/api/public/vtxpag-webhook" ||
      pathname === "/api/public/hidefy-webhook" ||
      pathname === "/api/public/syncpay-webhook" ||
      pathname === "/api/public/vizzionpay-webhook") &&
    request.method === "POST"
  ) {
    return json({ error: "Gateway desativada. Somente LiberPay está ativa." }, 410);
  }
  return null;
}
