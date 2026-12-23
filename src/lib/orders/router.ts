import { z } from "zod";
import {
  claimInitialAdminPassword,
  getAdminAuthMode,
  revokeAdminSession,
  verifyAdminPassword,
  verifyAdminRequest,
} from "@/lib/recovery/auth";
import { readEnv, timingSafeEqualStrings } from "@/lib/recovery/edge-crypto";
import {
  processDueTrackingEmails,
  revisarPostagens,
  sendPedidoEtapaEmail,
  syncEmailsFromResend,
} from "./email-automation";
import { INITIAL_SEED_PAID_ORDERS } from "./seed";
import {
  SupabaseConfigError,
  computeAdminOrdersSummary,
  detectDuplicatePedidoGroups,
  findPedidoByIdentifier,
  findPedidosByEmail,
  importPaidOrdersToSupabase,
  isSupabaseConfigured,
  listPedidosWithLogs,
  mergeDuplicatePedidosInSupabase,
  serializeAdminOrder,
  updatePedidoClienteEmail,
  updatePedidoStatusEnvio,
  updatePedidoTrackingCode,
  upsertPedidoFromCheckout,
} from "./store";
import { parseSyncPayTablePaste } from "./syncpay-parser";
import {
  EMAIL_ETAPA_VALUES,
  STATUS_ENVIO_VALUES,
  computeTrackingView,
  formatDateTimeBrasilia,
  maskEmailForPublic,
  maskNameForPublic,
  normalizeTrackingCodeInput,
  statusEnvioToEtapa,
  type EmailEtapa,
  type PedidoRow,
  type StatusEnvio,
} from "./tracking";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const AuthActionBody = z.discriminatedUnion("action", [
  z.object({ action: z.literal("setup"), password: z.string().min(8).max(128) }),
  z.object({ action: z.literal("login"), password: z.string().min(1).max(128) }),
  z.object({ action: z.literal("logout") }),
]);

const StatusEnvioSchema = z.enum([
  "Pagamento confirmado",
  "Aguardando postagem",
  "Objeto postado no centro logístico",
  "Em trânsito",
  "Saiu para entrega",
  "Entregue",
]);

const EmailEtapaSchema = z.enum([
  "confirmacao",
  "postado_1h",
  "em_transito",
  "atualizacao_5d",
  "entregue",
]);

const AdminPatchBody = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("tracking_code"),
    orderId: z.string().trim().min(2).max(100),
    codigoRastreioReal: z.string().trim().max(40).nullable(),
  }),
  z.object({
    action: z.literal("status"),
    orderId: z.string().trim().min(2).max(100),
    statusEnvio: StatusEnvioSchema.nullable(),
  }),
  z.object({
    action: z.literal("cliente_email"),
    orderId: z.string().trim().min(2).max(100),
    clienteEmail: z.string().trim().email().max(160),
    clienteNome: z.string().trim().min(2).max(120).optional(),
  }),
]);

const AdminPostarBody = z.object({
  orderId: z.string().trim().min(2).max(100),
  codigoRastreioReal: z.string().trim().min(6).max(40),
});

const AdminSendEmailBody = z.union([
  z.object({
    batch: z.literal(true),
  }),
  z.object({
    batch: z.literal(false).optional(),
    orderId: z.string().trim().min(2).max(100),
    etapa: z.union([EmailEtapaSchema, z.literal("atual")]),
  }),
]);

const AdminImportBody = z.union([
  z.object({
    action: z.literal("seed"),
  }),
  z.object({
    action: z.literal("paste").optional(),
    rawText: z.string().min(10).max(200_000),
  }),
]);

const AdminCreateTestBody = z.object({
  action: z.literal("create_test"),
  clienteNome: z.string().trim().min(2).max(120).optional().default("Cliente Teste Lacrê"),
  clienteEmail: z.string().trim().email().max(160),
  clienteTelefone: z.string().trim().max(30).optional().default(""),
  amount: z.number().min(1).max(10000).optional().default(109.9),
  hoursAgo: z.number().min(0).max(400).optional().default(0),
  sendConfirmationEmail: z.boolean().optional().default(false),
});

function serializePublicOrder(pedido: PedidoRow, now = Date.now()) {
  const tracking = computeTrackingView(pedido, now);
  return {
    orderCode: pedido.external_order_id,
    trackingCode: tracking.trackingCode,
    isRealTrackingCode: tracking.isRealTrackingCode,
    carrier: tracking.carrier,
    deliveryEstimate: tracking.deliveryEstimate,
    paymentStatus: pedido.status_pagamento,
    amount: pedido.amount,
    paidAt: pedido.data_pagamento,
    paidAtFormatted: pedido.data_pagamento ? formatDateTimeBrasilia(pedido.data_pagamento) : null,
    customerName: maskNameForPublic(pedido.cliente_nome),
    customerEmail: maskEmailForPublic(pedido.cliente_email),
    tracking,
  };
}

function isAuthorizedCronOrAdmin(request: Request): boolean {
  if (verifyAdminRequest(request)) return true;
  const cronSecret = readEnv("CRON_SECRET")?.trim();
  if (!cronSecret) return false;
  const auth = request.headers.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
  const bearer = match?.[1]?.trim() ?? "";
  if (!bearer) return false;
  return timingSafeEqualStrings(bearer, cronSecret);
}

function handleErrorResponse(err: unknown): Response {
  if (err instanceof SupabaseConfigError) {
    return json({ ok: false, error: err.message, supabaseConfigured: false }, 503);
  }
  const message = err instanceof Error ? err.message : "Erro interno no servidor.";
  return json({ ok: false, error: message }, 500);
}

async function handlePublicTrackingGet(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const rawQuery = (
    url.searchParams.get("codigo") ||
    url.searchParams.get("email") ||
    url.searchParams.get("q") ||
    ""
  ).trim();

  if (!rawQuery || rawQuery.length < 3) {
    return json(
      { found: false, error: "Informe o código do pedido, código de rastreio ou e-mail." },
      400,
    );
  }

  const now = Date.now();
  if (rawQuery.includes("@")) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawQuery)) {
      return json({ found: false, error: "Informe um e-mail válido." }, 400);
    }
    const matches = await findPedidosByEmail(rawQuery);
    if (!matches.length) {
      return json(
        {
          found: false,
          error:
            "Nenhum pedido encontrado para este e-mail. Confira se digitou o mesmo e-mail usado na compra.",
        },
        404,
      );
    }
    return json({
      found: true,
      mode: "email",
      orders: matches.map((p) => serializePublicOrder(p, now)),
    });
  }

  const cleanCode = rawQuery.toUpperCase().replace(/\s+/g, "");
  const pedido = await findPedidoByIdentifier(cleanCode);
  if (!pedido) {
    return json(
      {
        found: false,
        error: "Pedido ou código de rastreio não encontrado. Confira os caracteres e tente novamente.",
      },
      404,
    );
  }

  const serialized = serializePublicOrder(pedido, now);
  return json({
    found: true,
    mode: "code",
    order: serialized,
    orders: [serialized],
  });
}

async function handleCronAtualizar(request: Request): Promise<Response> {
  if (!isAuthorizedCronOrAdmin(request)) {
    return json(
      {
        error:
          "Não autorizado. Envie Authorization: Bearer <CRON_SECRET> (Vercel Cron) ou autentique-se no painel /admin.",
      },
      401,
    );
  }
  const summary = await revisarPostagens(Date.now(), "cron");
  return json({ ok: summary.errorCount === 0, ...summary });
}

async function handleAdminAuth(request: Request): Promise<Response> {
  if (request.method === "GET") {
    return json({
      mode: getAdminAuthMode(),
      authenticated: verifyAdminRequest(request),
    });
  }
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);

  let parsed;
  try {
    parsed = AuthActionBody.safeParse(await request.json());
  } catch {
    return json({ error: "Requisição inválida." }, 400);
  }
  if (!parsed.success) {
    return json({ error: "Verifique a senha informada (mínimo de 8 caracteres para cadastro)." }, 400);
  }
  if (parsed.data.action === "logout") {
    revokeAdminSession(request);
    return json({ ok: true });
  }
  if (parsed.data.action === "setup") {
    const res = claimInitialAdminPassword(parsed.data.password);
    if (!res.ok) return json({ error: res.error }, res.status);
    return json({ ok: true, token: res.token, expiresAt: res.expiresAt, mode: getAdminAuthMode() });
  }
  const res = verifyAdminPassword(parsed.data.password);
  if (!res.ok) return json({ error: res.error }, res.status);
  return json({ ok: true, token: res.token, expiresAt: res.expiresAt, mode: getAdminAuthMode() });
}

async function handleAdminPedidos(request: Request): Promise<Response> {
  if (!verifyAdminRequest(request)) {
    return json({ error: "Não autorizado." }, 401);
  }
  const now = Date.now();

  if (request.method === "GET") {
    const url = new URL(request.url);
    const search = (url.searchParams.get("q") || "").trim().toLowerCase();
    const statusFilter = (url.searchParams.get("status") || "all").trim();

    if (!isSupabaseConfigured()) {
      return json(
        {
          supabaseConfigured: false,
          resendConfigured: Boolean(readEnv("RESEND_API_KEY")?.trim()),
          cronSecretConfigured: Boolean(readEnv("CRON_SECRET")?.trim()),
          duplicateCandidatesCount: 0,
          error: "Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY nas variáveis de ambiente.",
          summary: computeAdminOrdersSummary([], now),
          orders: [],
        },
        200,
      );
    }

    const allOrders = await listPedidosWithLogs();
    const summary = computeAdminOrdersSummary(allOrders, now);
    const duplicateGroups = detectDuplicatePedidoGroups(allOrders);
    const duplicateCandidatesCount = duplicateGroups.reduce((acc, g) => acc + g.duplicates.length, 0);

    let serialized = allOrders.map((p) => serializeAdminOrder(p, now));
    if (search) {
      serialized = serialized.filter(
        (p) =>
          p.external_order_id.toLowerCase().includes(search) ||
          p.cliente_nome.toLowerCase().includes(search) ||
          p.cliente_email.toLowerCase().includes(search) ||
          (p.cliente_telefone || "").toLowerCase().includes(search) ||
          p.codigo_rastreio.toLowerCase().includes(search),
      );
    }
    if (statusFilter && statusFilter !== "all") {
      if (statusFilter === "sem_email") {
        serialized = serialized.filter((p) => p.status_pagamento === "Pago" && !p.hasSentAny);
      } else if (statusFilter === "email_error") {
        serialized = serialized.filter((p) => p.hasEmailError);
      } else if (STATUS_ENVIO_VALUES.includes(statusFilter as StatusEnvio)) {
        serialized = serialized.filter((p) => p.tracking.statusEnvio === statusFilter);
      }
    }

    return json({
      supabaseConfigured: true,
      resendConfigured: Boolean(readEnv("RESEND_API_KEY")?.trim()),
      cronSecretConfigured: Boolean(readEnv("CRON_SECRET")?.trim()),
      duplicateCandidatesCount,
      summary,
      orders: serialized,
    });
  }

  if (request.method === "PATCH") {
    let parsed;
    try {
      parsed = AdminPatchBody.safeParse(await request.json());
    } catch {
      return json({ error: "Requisição inválida." }, 400);
    }
    if (!parsed.success) {
      return json({ error: "Confira os dados enviados (verifique se o e-mail é válido)." }, 400);
    }

    let updated: PedidoRow | null = null;
    if (parsed.data.action === "tracking_code") {
      const raw = parsed.data.codigoRastreioReal;
      if (raw && !normalizeTrackingCodeInput(raw)) {
        return json(
          { error: "Código de rastreio inválido. Use 6 a 32 letras/números (ex.: AA123456789BR)." },
          400,
        );
      }
      updated = await updatePedidoTrackingCode(parsed.data.orderId, raw, false);
    } else if (parsed.data.action === "cliente_email") {
      updated = await updatePedidoClienteEmail(
        parsed.data.orderId,
        parsed.data.clienteEmail,
        parsed.data.clienteNome,
      );
    } else {
      updated = await updatePedidoStatusEnvio(parsed.data.orderId, parsed.data.statusEnvio);
    }

    if (!updated) return json({ error: "Pedido não encontrado no Supabase." }, 404);
    const allOrders = await listPedidosWithLogs();
    const duplicateGroups = detectDuplicatePedidoGroups(allOrders);
    return json({
      ok: true,
      order: serializeAdminOrder(updated, now),
      summary: computeAdminOrdersSummary(allOrders, now),
      duplicateCandidatesCount: duplicateGroups.reduce((acc, g) => acc + g.duplicates.length, 0),
    });
  }

  if (request.method === "POST") {
    let parsed;
    try {
      parsed = AdminCreateTestBody.safeParse(await request.json());
    } catch {
      return json({ error: "Requisição inválida." }, 400);
    }
    if (!parsed.success) {
      return json({ error: "Informe um e-mail válido para criar o pedido de teste." }, 400);
    }
    const externalOrderId =
      "CRC" +
      Date.now().toString(36).toUpperCase().slice(-4) +
      Math.random().toString(36).slice(2, 5).toUpperCase();
    const paidAtIso = new Date(now - Math.round(parsed.data.hoursAgo * 60 * 60 * 1000)).toISOString();

    const created = await upsertPedidoFromCheckout({
      externalOrderId,
      clienteNome: parsed.data.clienteNome,
      clienteEmail: parsed.data.clienteEmail,
      clienteTelefone: parsed.data.clienteTelefone || null,
      amount: parsed.data.amount,
      statusPagamento: "Pago",
      dataPagamentoIso: paidAtIso,
    });

    let emailOutcome = null;
    if (parsed.data.sendConfirmationEmail) {
      emailOutcome = await sendPedidoEtapaEmail(created, "confirmacao", {
        trigger: "manual",
        now,
      });
    }

    const refreshed = (await findPedidoByIdentifier(created.id)) ?? created;
    const allOrders = await listPedidosWithLogs();
    return json({
      ok: true,
      order: serializeAdminOrder(refreshed, now),
      emailOutcome,
      summary: computeAdminOrdersSummary(allOrders, now),
    });
  }

  return json({ error: "Método não permitido." }, 405);
}

async function handleAdminPostar(request: Request): Promise<Response> {
  if (!verifyAdminRequest(request)) {
    return json({ error: "Não autorizado." }, 401);
  }
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);

  let parsed;
  try {
    parsed = AdminPostarBody.safeParse(await request.json());
  } catch {
    return json({ error: "Requisição inválida." }, 400);
  }
  if (!parsed.success) {
    return json({ error: "Informe um código real dos Correios válido (mínimo 6 caracteres)." }, 400);
  }

  const normalized = normalizeTrackingCodeInput(parsed.data.codigoRastreioReal);
  if (!normalized) {
    return json({ error: "Formato de código de rastreio inválido. Use letras e números sem espaços." }, 400);
  }

  const now = Date.now();
  const updated = await updatePedidoTrackingCode(parsed.data.orderId, normalized, true);
  if (!updated) return json({ error: "Pedido não encontrado no Supabase." }, 404);

  const emailOutcome = await sendPedidoEtapaEmail(updated, "postado_1h", {
    trigger: "manual",
    now,
  });

  const finalOrder = (await findPedidoByIdentifier(updated.id)) ?? updated;
  const allOrders = await listPedidosWithLogs();
  return json({
    ok: emailOutcome.ok,
    trackingCodeSaved: finalOrder.codigo_rastreio,
    emailOutcome,
    order: serializeAdminOrder(finalOrder, now),
    summary: computeAdminOrdersSummary(allOrders, now),
  });
}

async function handleAdminImportar(request: Request): Promise<Response> {
  if (!verifyAdminRequest(request)) {
    return json({ error: "Não autorizado." }, 401);
  }
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);

  let parsed;
  try {
    parsed = AdminImportBody.safeParse(await request.json());
  } catch {
    return json({ error: "Requisição inválida." }, 400);
  }
  if (!parsed.success) {
    return json({ error: "Cole o texto da tabela da Sync Pay ou use a importação inicial." }, 400);
  }

  const now = Date.now();
  if ("action" in parsed.data && parsed.data.action === "seed") {
    const outcome = await importPaidOrdersToSupabase(INITIAL_SEED_PAID_ORDERS, 0);
    const allOrders = await listPedidosWithLogs();
    return json({
      ok: true,
      novos: outcome.novos,
      atualizados: outcome.atualizados,
      ignorados: outcome.ignorados,
      totalLidos: INITIAL_SEED_PAID_ORDERS.length,
      message: `${outcome.novos} novos pedidos pagos adicionados, ${outcome.atualizados} atualizados, ${outcome.ignorados} ignorados (Pendente).`,
      summary: computeAdminOrdersSummary(allOrders, now),
      orders: allOrders.map((p) => serializeAdminOrder(p, now)),
    });
  }

  const rawText = "rawText" in parsed.data ? parsed.data.rawText : "";
  const parseResult = parseSyncPayTablePaste(rawText);
  if (parseResult.paid.length === 0 && parseResult.ignoredPending === 0) {
    return json(
      {
        ok: false,
        error:
          "Nenhum pedido reconhecido no texto colado. Certifique-se de colar as linhas com nome, e-mail, valor (R$), data e status (Pago/Pendente).",
      },
      400,
    );
  }

  const outcome = await importPaidOrdersToSupabase(
    parseResult.paid,
    parseResult.ignoredPending,
  );
  const allOrders = await listPedidosWithLogs();
  return json({
    ok: true,
    novos: outcome.novos,
    atualizados: outcome.atualizados,
    ignorados: outcome.ignorados,
    totalLidos: parseResult.all.length,
    message: `${outcome.novos} novos pedidos pagos adicionados, ${outcome.atualizados} atualizados, ${outcome.ignorados} ignorados (Pendente).`,
    summary: computeAdminOrdersSummary(allOrders, now),
    orders: allOrders.map((p) => serializeAdminOrder(p, now)),
  });
}

async function handleAdminEnviarEmail(request: Request): Promise<Response> {
  if (!verifyAdminRequest(request)) {
    return json({ error: "Não autorizado." }, 401);
  }
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);

  let parsed;
  try {
    parsed = AdminSendEmailBody.safeParse(await request.json());
  } catch {
    return json({ error: "Requisição inválida." }, 400);
  }
  if (!parsed.success) {
    return json({ error: "Confira o pedido e a etapa de e-mail selecionada." }, 400);
  }

  const now = Date.now();
  if (parsed.data.batch === true) {
    const batchSummary = await processDueTrackingEmails(now, "batch");
    const allOrders = await listPedidosWithLogs();
    return json({
      ok: batchSummary.errorCount === 0,
      ...batchSummary,
      summary: computeAdminOrdersSummary(allOrders, now),
      orders: allOrders.map((p) => serializeAdminOrder(p, now)),
    });
  }

  const pedido = await findPedidoByIdentifier(parsed.data.orderId);
  if (!pedido) return json({ error: "Pedido não encontrado no Supabase." }, 404);

  const etapa: EmailEtapa =
    parsed.data.etapa === "atual"
      ? statusEnvioToEtapa(computeTrackingView(pedido, now).statusEnvio)
      : EMAIL_ETAPA_VALUES.includes(parsed.data.etapa)
        ? parsed.data.etapa
        : "confirmacao";

  const emailOutcome = await sendPedidoEtapaEmail(pedido, etapa, {
    trigger: "manual",
    now,
  });

  const refreshed = (await findPedidoByIdentifier(pedido.id)) ?? pedido;
  const allOrders = await listPedidosWithLogs();
  return json({
    ok: emailOutcome.ok,
    emailOutcome,
    order: serializeAdminOrder(refreshed, now),
    summary: computeAdminOrdersSummary(allOrders, now),
  });
}

async function handleAdminSincronizarResend(request: Request): Promise<Response> {
  if (!verifyAdminRequest(request)) {
    return json({ error: "Não autorizado." }, 401);
  }
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);

  const now = Date.now();
  const syncOutcome = await syncEmailsFromResend();
  const allOrders = await listPedidosWithLogs();
  const duplicateGroups = detectDuplicatePedidoGroups(allOrders);
  return json({
    ...syncOutcome,
    duplicateCandidatesCount: duplicateGroups.reduce((acc, g) => acc + g.duplicates.length, 0),
    summary: computeAdminOrdersSummary(allOrders, now),
    orders: allOrders.map((p) => serializeAdminOrder(p, now)),
  });
}

async function handleAdminRevisarPostagens(request: Request): Promise<Response> {
  if (!verifyAdminRequest(request)) {
    return json({ error: "Não autorizado." }, 401);
  }
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);

  const now = Date.now();
  const reviewOutcome = await revisarPostagens(now, "batch");
  const allOrders = await listPedidosWithLogs();
  const duplicateGroups = detectDuplicatePedidoGroups(allOrders);
  return json({
    ok: reviewOutcome.errorCount === 0,
    ...reviewOutcome,
    duplicateCandidatesCount: duplicateGroups.reduce((acc, g) => acc + g.duplicates.length, 0),
    summary: computeAdminOrdersSummary(allOrders, now),
    orders: allOrders.map((p) => serializeAdminOrder(p, now)),
  });
}

async function handleAdminMesclarDuplicados(request: Request): Promise<Response> {
  if (!verifyAdminRequest(request)) {
    return json({ error: "Não autorizado." }, 401);
  }
  if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);

  const now = Date.now();
  const mergeOutcome = await mergeDuplicatePedidosInSupabase();
  const allOrders = await listPedidosWithLogs();
  const duplicateGroups = detectDuplicatePedidoGroups(allOrders);
  return json({
    ...mergeOutcome,
    duplicateCandidatesCount: duplicateGroups.reduce((acc, g) => acc + g.duplicates.length, 0),
    summary: computeAdminOrdersSummary(allOrders, now),
    orders: allOrders.map((p) => serializeAdminOrder(p, now)),
  });
}

export async function handleOrdersApiRouter(request: Request): Promise<Response | null> {
  const pathname = new URL(request.url).pathname;

  try {
    if (pathname === "/api/rastreio" && request.method === "GET") {
      return await handlePublicTrackingGet(request);
    }
    if (pathname === "/api/rastreio/atualizar" && (request.method === "GET" || request.method === "POST")) {
      return await handleCronAtualizar(request);
    }
    if (pathname === "/api/admin/auth") {
      return await handleAdminAuth(request);
    }
    if (pathname === "/api/admin/pedidos") {
      return await handleAdminPedidos(request);
    }
    if (pathname === "/api/admin/postar") {
      return await handleAdminPostar(request);
    }
    if (pathname === "/api/admin/importar") {
      return await handleAdminImportar(request);
    }
    if (pathname === "/api/admin/enviar-email") {
      return await handleAdminEnviarEmail(request);
    }
    if (pathname === "/api/admin/sincronizar-resend") {
      return await handleAdminSincronizarResend(request);
    }
    if (pathname === "/api/admin/revisar-postagens") {
      return await handleAdminRevisarPostagens(request);
    }
    if (pathname === "/api/admin/mesclar-duplicados") {
      return await handleAdminMesclarDuplicados(request);
    }
    return null;
  } catch (err) {
    return handleErrorResponse(err);
  }
}
