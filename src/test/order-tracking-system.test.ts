import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearAdminSessionsForTests, revokeAdminSession, verifyAdminRequest } from "@/lib/recovery/auth";
import { processDueTrackingEmails, syncEmailsFromResend } from "@/lib/orders/email-automation";
import { handleOrdersApiRouter } from "@/lib/orders/router";
import { INITIAL_SEED_PAID_ORDERS } from "@/lib/orders/seed";
import {
  detectDuplicatePedidoGroups,
  findPedidoByIdentifier,
  importPaidOrdersToSupabase,
  updatePedidoStatusEnvio,
  updatePedidoTrackingCode,
  upsertPedidoFromCheckout,
} from "@/lib/orders/store";
import { parseSyncPayTablePaste } from "@/lib/orders/syncpay-parser";
import {
  TRACKING_OFFSETS_MS,
  computeTrackingView,
  formatDateTimeBrasilia,
  generateSimulatedTrackingCode,
  type EmailLogRow,
  type PedidoRow,
} from "@/lib/orders/tracking";

/**
 * Lightweight in-memory Supabase PostgREST + Resend HTTP mock so unit tests verify
 * the exact REST queries, UPSERTs, filters, and Resend API calls without external network access.
 */
function createSupabaseAndResendMock(opts?: {
  resendPostResponses?: Array<Response>;
  resendListEmails?: Array<Record<string, unknown>>;
}) {
  const pedidos: Array<Omit<PedidoRow, "email_logs">> = [];
  const emailLogs: EmailLogRow[] = [];
  let uuidCounter = 1;
  let resendPostIdx = 0;

  const nextUuid = () =>
    `00000000-0000-4000-8000-${String(uuidCounter++).padStart(12, "0")}`;

  const attachLogs = (row: Omit<PedidoRow, "email_logs">): PedidoRow => ({
    ...row,
    email_logs: emailLogs.filter((l) => l.pedido_id === row.id),
  });

  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const urlStr = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const url = new URL(urlStr);
    const method = (init?.method || "GET").toUpperCase();

    // Resend API
    if (url.hostname === "api.resend.com") {
      if (method === "GET" && url.pathname === "/emails") {
        return new Response(
          JSON.stringify({ data: opts?.resendListEmails ?? [] }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      if (method === "POST" && url.pathname === "/emails") {
        const queued = opts?.resendPostResponses?.[resendPostIdx++];
        if (queued) return queued;
        return new Response(JSON.stringify({ id: `re_mock_${resendPostIdx}` }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
    }

    // Supabase PostgREST (/rest/v1/pedidos and /rest/v1/email_logs)
    if (url.hostname === "mock.supabase.co" && url.pathname.startsWith("/rest/v1/")) {
      const table = url.pathname.replace("/rest/v1/", "");

      if (table === "pedidos") {
        if (method === "GET") {
          let rows = [...pedidos];
          const orFilter = url.searchParams.get("or");
          const emailFilter = url.searchParams.get("cliente_email");
          if (orFilter) {
            const inner = orFilter.replace(/^\(|\)$/g, "");
            const parts = inner.split(",");
            rows = rows.filter((r) =>
              parts.some((cond) => {
                if (cond.startsWith("external_order_id.ilike.")) {
                  return r.external_order_id.toLowerCase() === cond.slice("external_order_id.ilike.".length).toLowerCase();
                }
                if (cond.startsWith("codigo_rastreio.ilike.")) {
                  return r.codigo_rastreio.toLowerCase() === cond.slice("codigo_rastreio.ilike.".length).toLowerCase();
                }
                if (cond.startsWith("id.eq.")) {
                  return r.id === cond.slice("id.eq.".length);
                }
                return false;
              }),
            );
          }
          if (emailFilter && emailFilter.startsWith("ilike.")) {
            const target = emailFilter.slice("ilike.".length).toLowerCase();
            rows = rows.filter((r) => r.cliente_email.toLowerCase() === target);
          }
          const limitParam = Number(url.searchParams.get("limit") || 0);
          if (limitParam > 0) rows = rows.slice(0, limitParam);
          return new Response(JSON.stringify(rows.map(attachLogs)), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }

        if (method === "POST") {
          const body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
          const extId = String(body["external_order_id"] || "");
          const existingIdx = pedidos.findIndex(
            (p) => p.external_order_id.toUpperCase() === extId.toUpperCase(),
          );
          if (existingIdx >= 0) {
            pedidos[existingIdx] = {
              ...pedidos[existingIdx]!,
              ...(body as Partial<Omit<PedidoRow, "email_logs">>),
            };
            return new Response(JSON.stringify([attachLogs(pedidos[existingIdx]!)]), {
              status: 200,
              headers: { "content-type": "application/json" },
            });
          }
          const created: Omit<PedidoRow, "email_logs"> = {
            id: nextUuid(),
            external_order_id: extId,
            cliente_nome: String(body["cliente_nome"] ?? "Cliente Lacrê"),
            cliente_email: String(body["cliente_email"] ?? "").toLowerCase(),
            cliente_telefone: typeof body["cliente_telefone"] === "string" ? body["cliente_telefone"] : null,
            amount: Number(body["amount"] ?? 0),
            status_pagamento: body["status_pagamento"] === "Pago" ? "Pago" : "Pendente",
            data_pagamento: typeof body["data_pagamento"] === "string" ? body["data_pagamento"] : null,
            codigo_rastreio: String(body["codigo_rastreio"] ?? generateSimulatedTrackingCode(extId)),
            codigo_rastreio_real: Boolean(body["codigo_rastreio_real"]),
            status_envio: (body["status_envio"] as PedidoRow["status_envio"]) || "Aguardando postagem",
            status_manual: Boolean(body["status_manual"]),
            updated_at: String(body["updated_at"] ?? new Date().toISOString()),
          };
          pedidos.push(created);
          return new Response(JSON.stringify([attachLogs(created)]), {
            status: 201,
            headers: { "content-type": "application/json" },
          });
        }

        if (method === "PATCH") {
          const idParam = url.searchParams.get("id") || "";
          const targetId = idParam.replace(/^eq\./, "");
          const body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
          const idx = pedidos.findIndex((p) => p.id === targetId);
          if (idx < 0) return new Response(JSON.stringify([]), { status: 200 });
          pedidos[idx] = {
            ...pedidos[idx]!,
            ...(body as Partial<Omit<PedidoRow, "email_logs">>),
          };
          return new Response(JSON.stringify([attachLogs(pedidos[idx]!)]), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }

        if (method === "DELETE") {
          const idParam = url.searchParams.get("id") || "";
          const targetId = idParam.replace(/^eq\./, "");
          const idx = pedidos.findIndex((p) => p.id === targetId);
          if (idx >= 0) pedidos.splice(idx, 1);
          return new Response(null, { status: 204 });
        }
      }

      if (table === "email_logs") {
        if (method === "POST") {
          const body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
          const logRow: EmailLogRow = {
            id: nextUuid(),
            pedido_id: String(body["pedido_id"] ?? ""),
            etapa: body["etapa"] as EmailLogRow["etapa"],
            email_destino: String(body["email_destino"] ?? "").toLowerCase(),
            resend_id: typeof body["resend_id"] === "string" ? body["resend_id"] : null,
            status: body["status"] === "erro" ? "erro" : "enviado",
            erro_detalhe: typeof body["erro_detalhe"] === "string" ? body["erro_detalhe"] : null,
            enviado_em: String(body["enviado_em"] ?? new Date().toISOString()),
          };
          emailLogs.push(logRow);
          return new Response(JSON.stringify([logRow]), {
            status: 201,
            headers: { "content-type": "application/json" },
          });
        }
        if (method === "PATCH") {
          const idParam = url.searchParams.get("id") || "";
          const targetId = idParam.replace(/^eq\./, "");
          const body = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
          const idx = emailLogs.findIndex((l) => l.id === targetId);
          if (idx >= 0) {
            emailLogs[idx] = {
              ...emailLogs[idx]!,
              ...(body as Partial<EmailLogRow>),
            };
          }
          return new Response(JSON.stringify(idx >= 0 ? [emailLogs[idx]] : []), {
            status: 200,
            headers: { "content-type": "application/json" },
          });
        }
        if (method === "DELETE") {
          const idParam = url.searchParams.get("id") || "";
          const targetId = idParam.replace(/^eq\./, "");
          const idx = emailLogs.findIndex((l) => l.id === targetId);
          if (idx >= 0) emailLogs.splice(idx, 1);
          return new Response(null, { status: 204 });
        }
      }
    }

    return new Response("Not Found", { status: 404 });
  });

  return { fetchMock, pedidos, emailLogs };
}

describe("Lacrê Supabase orders, Sync Pay paste importer, tracking & Resend automation", () => {
  beforeEach(() => {
    clearAdminSessionsForTests();
    vi.stubEnv("SUPABASE_URL", "https://mock.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_service_role_test_key");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("generates deterministic Correios-format tracking codes and formats Brasília timestamps", () => {
    const code1 = generateSimulatedTrackingCode("CRCTXEHJ9R");
    const code2 = generateSimulatedTrackingCode("CRCTXEHJ9R");
    expect(code1).toMatch(/^CR\d{8}BR$/);
    expect(code1).toBe(code2);
    expect(code1).not.toBe(generateSimulatedTrackingCode("CRC9999999"));

    // 2026-12-19T12:45:00.000Z === 09:45 in America/Sao_Paulo (UTC-3)
    expect(formatDateTimeBrasilia(Date.UTC(2026, 11, 19, 12, 45, 0))).toBe("19/12/2026 às 09:45");
  });

  it("parses Sync Pay pasted tables keeping ONLY Pago orders and ignoring Pendente", () => {
    const pasted = `
Luciane da Silva Pereira
lucianesilvapereira78@gmail.com
11999112233
R$ 99,90
19/04/2026 14:15
Pago

João Pendente Teste
joao.pendente@example.com
11988887777
R$ 79,90
19/04/2026 15:00
Pendente

Maria Tabulada\tmaria.tab@example.com\t21977776666\tR$ 134,80\t19/04/2026 16:40\tPago
    `;

    const parsed = parseSyncPayTablePaste(pasted);
    expect(parsed.paid.length).toBe(2);
    expect(parsed.ignoredPending).toBe(1);
    expect(parsed.paid[0]?.cliente_email).toBe("lucianesilvapereira78@gmail.com");
    expect(parsed.paid[0]?.amount).toBe(99.9);
    expect(parsed.paid[0]?.data_pagamento).toBe("2026-04-19T17:15:00.000Z"); // 14:15 -03:00 -> 17:15Z
    expect(parsed.paid[1]?.cliente_email).toBe("maria.tab@example.com");
    expect(parsed.paid[1]?.amount).toBe(134.8);
  });

  it("seeds 8 initial paid orders idempotently without duplicating or overwriting real tracking codes", async () => {
    const mock = createSupabaseAndResendMock();
    vi.stubGlobal("fetch", mock.fetchMock);

    expect(INITIAL_SEED_PAID_ORDERS.length).toBe(8);
    const first = await importPaidOrdersToSupabase(INITIAL_SEED_PAID_ORDERS, 0);
    expect(first.novos).toBe(8);
    expect(first.atualizados).toBe(0);
    expect(mock.pedidos.length).toBe(8);

    // Admin assigns a real Correios code to the first order
    const target = mock.pedidos[0]!;
    await updatePedidoTrackingCode(target.id, "BR123456789BR", true);

    // Re-importing the exact same 8 orders must update (not duplicate) and preserve BR123456789BR
    const second = await importPaidOrdersToSupabase(INITIAL_SEED_PAID_ORDERS, 2);
    expect(second.novos).toBe(0);
    expect(second.atualizados).toBe(8);
    expect(second.ignorados).toBe(2);
    expect(mock.pedidos.length).toBe(8);

    const preserved = await findPedidoByIdentifier(target.external_order_id);
    expect(preserved?.codigo_rastreio).toBe("BR123456789BR");
    expect(preserved?.codigo_rastreio_real).toBe(true);
  });

  it("advances tracking stages automatically over time and honors real code & manual override", async () => {
    const mock = createSupabaseAndResendMock();
    vi.stubGlobal("fetch", mock.fetchMock);

    const t0 = Date.UTC(2026, 11, 1, 15, 0, 0);
    const pedido = await upsertPedidoFromCheckout({
      externalOrderId: "CRCTXEHJ9R",
      clienteNome: "Ilka Santos",
      clienteEmail: "ilka@example.com",
      clienteTelefone: "41999990000",
      amount: 89.9,
      statusPagamento: "Pago",
      dataPagamentoIso: new Date(t0).toISOString(),
    });

    expect(computeTrackingView(pedido, t0 + 10 * 60_000).statusEnvio).toBe("Aguardando postagem");
    expect(computeTrackingView(pedido, t0 + TRACKING_OFFSETS_MS.posted + 1_000).statusEnvio).toBe(
      "Objeto postado no centro logístico",
    );
    const at7d = computeTrackingView(pedido, t0 + TRACKING_OFFSETS_MS.inTransitDay5 + 1_000);
    expect(at7d.statusEnvio).toBe("Em trânsito");
    expect(at7d.events[0]?.title).toContain("Em trânsito para sua região");
    expect(computeTrackingView(pedido, t0 + TRACKING_OFFSETS_MS.delivered + 1_000).statusEnvio).toBe(
      "Entregue",
    );

    const withReal = await updatePedidoTrackingCode(pedido.id, "br987654321br", false);
    expect(withReal?.codigo_rastreio).toBe("BR987654321BR");
    expect(withReal?.codigo_rastreio_real).toBe(true);

    const manual = await updatePedidoStatusEnvio(pedido.id, "Saiu para entrega");
    const viewManual = computeTrackingView(manual!, t0 + 25 * 60_000);
    expect(viewManual.statusEnvio).toBe("Saiu para entrega");
    expect(viewManual.isManualOverride).toBe(true);
  });

  it("dispatches Cron emails without duplicates and syncs sent history from Resend API", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
    const mock = createSupabaseAndResendMock({
      resendListEmails: [
        {
          id: "re_hist_001",
          from: "Lacrê <vendas@lacre.shop>",
          to: ["carla@example.com"],
          subject: "Seu pedido CRCCRON01 está em trânsito · Lacrê",
          created_at: "2026-12-03T18:00:00.000Z",
          last_event: "delivered",
        },
        {
          id: "re_other_brand",
          from: "outro@dominio.com",
          to: ["carla@example.com"],
          subject: "Ignorar outro remetente",
          created_at: "2026-12-03T18:00:00.000Z",
        },
      ],
    });
    vi.stubGlobal("fetch", mock.fetchMock);

    const t0 = Date.UTC(2026, 11, 1, 15, 0, 0);
    await upsertPedidoFromCheckout({
      externalOrderId: "CRCCRON01",
      clienteNome: "Carla Lima",
      clienteEmail: "carla@example.com",
      amount: 79.9,
      statusPagamento: "Pago",
      dataPagamentoIso: new Date(t0).toISOString(),
    });

    // Run 1: confirmacao
    const run1 = await processDueTrackingEmails(t0 + 60_000);
    expect(run1.sentCount).toBe(1);
    expect(run1.results[0]?.etapa).toBe("confirmacao");

    // Run 2 at +20m: nothing due
    const run2 = await processDueTrackingEmails(t0 + 20 * 60_000);
    expect(run2.dueEmails).toBe(0);

    // Run 3 at +1h05m: postado_1h
    const run3 = await processDueTrackingEmails(t0 + TRACKING_OFFSETS_MS.posted + 5 * 60_000);
    expect(run3.sentCount).toBe(1);
    expect(run3.results[0]?.etapa).toBe("postado_1h");

    // Sync from Resend pulls the historical "em_transito" email from vendas@lacre.shop without duplicating
    const sync1 = await syncEmailsFromResend();
    expect(sync1.ok).toBe(true);
    expect(sync1.matchedFromLacre).toBe(1);
    expect(sync1.insertedLogs).toBe(1);

    const sync2 = await syncEmailsFromResend();
    expect(sync2.insertedLogs).toBe(0);
    expect(sync2.alreadySynced).toBe(1);

    const saved = await findPedidoByIdentifier("CRCCRON01");
    expect(saved?.email_logs.map((l) => l.etapa)).toEqual([
      "confirmacao",
      "postado_1h",
      "em_transito",
    ]);
  });

  it("enforces auth, masks PII on /api/rastreio, and supports /api/admin/importar, postar, enviar-email, and sincronizar-resend", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "senha-super-segura-2026");
    vi.stubEnv("CRON_SECRET", "cron-token-xyz");
    vi.stubEnv("RESEND_API_KEY", "re_test_key");

    const mock = createSupabaseAndResendMock({
      resendPostResponses: [
        new Response(JSON.stringify({ id: "re_posted_77" }), { status: 200 }),
        new Response(JSON.stringify({ message: "Domain not verified" }), { status: 422 }),
      ],
    });
    vi.stubGlobal("fetch", mock.fetchMock);

    // Unauthenticated requests rejected
    expect((await handleOrdersApiRouter(new Request("https://www.lacre.shop/api/admin/pedidos")))?.status).toBe(401);
    expect((await handleOrdersApiRouter(new Request("https://www.lacre.shop/api/rastreio/atualizar")))?.status).toBe(401);

    // Admin login
    const loginRes = await handleOrdersApiRouter(
      new Request("https://www.lacre.shop/api/admin/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "login", password: "senha-super-segura-2026" }),
      }),
    );
    const { token } = (await loginRes!.json()) as { token: string };

    // Import 8 seed orders via /api/admin/importar
    const seedRes = await handleOrdersApiRouter(
      new Request("https://www.lacre.shop/api/admin/importar", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: "seed" }),
      }),
    );
    expect(seedRes?.status).toBe(200);
    const seedData = (await seedRes!.json()) as {
      ok: boolean;
      novos: number;
      orders: Array<{ id: string; external_order_id: string }>;
    };
    expect(seedData.ok).toBe(true);
    expect(seedData.novos).toBe(8);
    const firstOrder = seedData.orders[0]!;

    // Filter "Sem e-mail enviado" returns all 8 paid orders initially
    const semEmailRes = await handleOrdersApiRouter(
      new Request("https://www.lacre.shop/api/admin/pedidos?status=sem_email", {
        headers: { authorization: `Bearer ${token}` },
      }),
    );
    const semEmailData = (await semEmailRes!.json()) as { orders: unknown[] };
    expect(semEmailData.orders.length).toBe(8);

    // Public tracking masks customer email
    const pubRes = await handleOrdersApiRouter(
      new Request(`https://www.lacre.shop/api/rastreio?codigo=${firstOrder.external_order_id}`),
    );
    const pubData = (await pubRes!.json()) as {
      found: boolean;
      order: { customerEmail: string };
    };
    expect(pubData.found).toBe(true);
    expect(pubData.order.customerEmail).toContain("***@");

    // POST /api/admin/postar saves real Correios code and sends email
    const postarRes = await handleOrdersApiRouter(
      new Request("https://www.lacre.shop/api/admin/postar", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ orderId: firstOrder.id, codigoRastreioReal: "AA556677889BR" }),
      }),
    );
    const postarData = (await postarRes!.json()) as {
      ok: boolean;
      trackingCodeSaved: string;
      emailOutcome: { resendId: string };
    };
    expect(postarData.ok).toBe(true);
    expect(postarData.trackingCodeSaved).toBe("AA556677889BR");
    expect(postarData.emailOutcome.resendId).toBe("re_posted_77");

    // Manual email failure logs error and marks hasEmailError
    const errRes = await handleOrdersApiRouter(
      new Request("https://www.lacre.shop/api/admin/enviar-email", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ orderId: firstOrder.id, etapa: "em_transito" }),
      }),
    );
    const errData = (await errRes!.json()) as {
      ok: boolean;
      emailOutcome: { errorMessage: string };
      order: { hasEmailError: boolean };
    };
    expect(errData.ok).toBe(false);
    expect(errData.emailOutcome.errorMessage).toContain("Domain not verified");
    expect(errData.order.hasEmailError).toBe(true);

    // Cron authorized with CRON_SECRET succeeds
    const cronRes = await handleOrdersApiRouter(
      new Request("https://www.lacre.shop/api/rastreio/atualizar", {
        headers: { authorization: "Bearer cron-token-xyz" },
      }),
    );
    expect(cronRes?.status).toBe(200);
  });

  it("keeps admin HMAC-SHA256 tokens valid across serverless cold starts and supports logout revocation", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "senha-vercel-2026");

    const loginRes = await handleOrdersApiRouter(
      new Request("https://www.lacre.shop/api/admin/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "login", password: "senha-vercel-2026" }),
      }),
    );
    expect(loginRes?.status).toBe(200);
    const { token } = (await loginRes!.json()) as { token: string };
    expect(token.startsWith("v1.")).toBe(true);

    // Simulate a fresh Vercel Serverless instance (in-memory session maps wiped)
    clearAdminSessionsForTests();
    const authReq = new Request("https://www.lacre.shop/api/admin/pedidos", {
      headers: { authorization: `Bearer ${token}` },
    });
    expect(verifyAdminRequest(authReq)).toBe(true);

    // Explicit logout revokes the stateless token
    revokeAdminSession(authReq);
    expect(verifyAdminRequest(authReq)).toBe(false);
  });

  it("revises overdue shipments via POST /api/admin/revisar-postagens, persists status_envio, and retries Resend 429", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "senha-revisao-2026");
    vi.stubEnv("RESEND_API_KEY", "re_test_key");

    const mock = createSupabaseAndResendMock({
      resendPostResponses: [
        // First call hits Resend 429 rate limit -> order-email.ts retries automatically
        new Response(JSON.stringify({ message: "Too many requests" }), {
          status: 429,
          headers: { "retry-after": "0" },
        }),
        new Response(JSON.stringify({ id: "re_after_429_ok" }), { status: 200 }),
      ],
    });
    vi.stubGlobal("fetch", mock.fetchMock);

    // Paid 3 days ago -> schedule expects "Em trânsito" and confirmacao first, with more stages queued
    const threeDaysAgo = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
    const orderOverdue = await upsertPedidoFromCheckout({
      externalOrderId: "PSREV0001",
      clienteNome: "Ana Revisão",
      clienteEmail: "ana.revisao@example.com",
      amount: 103.21,
      statusPagamento: "Pago",
      dataPagamentoIso: threeDaysAgo,
    });

    // Manual override order must keep its manual status_envio untouched
    const orderManual = await upsertPedidoFromCheckout({
      externalOrderId: "PSREV0002",
      clienteNome: "Pedro Manual",
      clienteEmail: "",
      amount: 68.76,
      statusPagamento: "Pago",
      dataPagamentoIso: threeDaysAgo,
    });
    await updatePedidoStatusEnvio(orderManual.id, "Saiu para entrega");

    const loginRes = await handleOrdersApiRouter(
      new Request("https://www.lacre.shop/api/admin/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "login", password: "senha-revisao-2026" }),
      }),
    );
    const { token } = (await loginRes!.json()) as { token: string };

    const reviewRes = await handleOrdersApiRouter(
      new Request("https://www.lacre.shop/api/admin/revisar-postagens", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
      }),
    );
    expect(reviewRes?.status).toBe(200);
    const report = (await reviewRes!.json()) as {
      ok: boolean;
      checkedOrders: number;
      statusUpdatedCount: number;
      sentCount: number;
      errorCount: number;
      remainingStagesOrders: number;
      missingEmailCount: number;
      results: Array<{ externalOrderId: string; etapa: string; ok: boolean; resendId: string | null }>;
    };

    expect(report.ok).toBe(true);
    expect(report.checkedOrders).toBe(2);
    expect(report.statusUpdatedCount).toBe(1);
    expect(report.sentCount).toBe(1);
    expect(report.errorCount).toBe(0);
    expect(report.remainingStagesOrders).toBe(1);
    expect(report.missingEmailCount).toBe(1);
    expect(report.results[0]?.etapa).toBe("confirmacao");
    expect(report.results[0]?.resendId).toBe("re_after_429_ok");

    // Verify Supabase status_envio was updated for overdue automatic order, while manual stayed locked
    const savedOverdue = await findPedidoByIdentifier(orderOverdue.external_order_id);
    expect(savedOverdue?.status_envio).toBe("Em trânsito");
    expect(savedOverdue?.status_manual).toBe(false);

    const savedManual = await findPedidoByIdentifier(orderManual.external_order_id);
    expect(savedManual?.status_envio).toBe("Saiu para entrega");
    expect(savedManual?.status_manual).toBe(true);

    // Fix missing email via PATCH action "cliente_email"
    const patchEmailRes = await handleOrdersApiRouter(
      new Request("https://www.lacre.shop/api/admin/pedidos", {
        method: "PATCH",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({
          action: "cliente_email",
          orderId: orderManual.id,
          clienteEmail: "pedro.corrigido@example.com",
        }),
      }),
    );
    expect(patchEmailRes?.status).toBe(200);
    const afterEmailFix = await findPedidoByIdentifier(orderManual.external_order_id);
    expect(afterEmailFix?.cliente_email).toBe("pedro.corrigido@example.com");
  });

  it("merges CMX ghost paid rows with PS pending checkout rows and SP pasted duplicates while preserving logs and real codes", async () => {
    vi.stubEnv("ADMIN_PASSWORD", "senha-merge-2026");
    const mock = createSupabaseAndResendMock();
    vi.stubGlobal("fetch", mock.fetchMock);

    const paidAt = new Date(Date.UTC(2026, 11, 16, 22, 38, 0)).toISOString();
    const psPending = await upsertPedidoFromCheckout({
      externalOrderId: "PSORIG1234",
      clienteNome: "Ana Carolina Pereira",
      clienteEmail: "anacarol@example.com",
      clienteTelefone: "11999998888",
      amount: 103.21,
      statusPagamento: "Pendente",
      dataPagamentoIso: null,
    });
    // Align PS updated_at close to the payment timestamp so amount+time matching pairs CMX + PS
    mock.pedidos.find((p) => p.id === psPending.id)!.updated_at = paidAt;

    const cmxGhost = await upsertPedidoFromCheckout({
      externalOrderId: "CMX1234567890",
      clienteNome: "Cliente Lacrê",
      clienteEmail: "",
      amount: 103.21,
      statusPagamento: "Pago",
      dataPagamentoIso: paidAt,
    });
    mock.pedidos.find((p) => p.id === cmxGhost.id)!.updated_at = paidAt;

    const spDup = await upsertPedidoFromCheckout({
      externalOrderId: "SPDUP9999",
      clienteNome: "Ana Carolina Pereira",
      clienteEmail: "anacarol@example.com",
      amount: 99.1,
      statusPagamento: "Pago",
      dataPagamentoIso: paidAt,
    });

    // Add an empty-email error log to CMX ghost row (must be dropped during merge)
    mock.emailLogs.push({
      id: "00000000-0000-4000-8000-000000009002",
      pedido_id: cmxGhost.id,
      etapa: "confirmacao",
      email_destino: "",
      resend_id: null,
      status: "erro",
      erro_detalhe: "E-mail do destinatário inválido ou vazio.",
      enviado_em: paidAt,
    });

    const previewGroups = detectDuplicatePedidoGroups(
      mock.pedidos.map((p) => ({
        ...p,
        email_logs: mock.emailLogs.filter((l) => l.pedido_id === p.id),
      })),
    );
    expect(previewGroups.length).toBe(1);
    expect(previewGroups[0]?.primary.external_order_id).toBe("PSORIG1234");
    expect(previewGroups[0]?.duplicates.length).toBe(2);

    const loginRes = await handleOrdersApiRouter(
      new Request("https://www.lacre.shop/api/admin/auth", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "login", password: "senha-merge-2026" }),
      }),
    );
    const { token } = (await loginRes!.json()) as { token: string };

    const mergeRes = await handleOrdersApiRouter(
      new Request("https://www.lacre.shop/api/admin/mesclar-duplicados", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
      }),
    );
    expect(mergeRes?.status).toBe(200);
    const mergeBody = (await mergeRes!.json()) as {
      ok: boolean;
      groupsMerged: number;
      duplicatesRemoved: number;
      logsMigrated: number;
      promotedToPaid: number;
      duplicateCandidatesCount: number;
    };
    expect(mergeBody.ok).toBe(true);
    expect(mergeBody.groupsMerged).toBe(1);
    expect(mergeBody.duplicatesRemoved).toBe(2);
    expect(mergeBody.promotedToPaid).toBe(1);
    expect(mergeBody.duplicateCandidatesCount).toBe(0);

    // Only canonical PSORIG1234 remains, now Pago with customer's real email/phone and clean logs
    expect(mock.pedidos.length).toBe(1);
    const kept = await findPedidoByIdentifier("PSORIG1234");
    expect(kept?.status_pagamento).toBe("Pago");
    expect(kept?.cliente_email).toBe("anacarol@example.com");
    expect(kept?.cliente_telefone).toBe("11999998888");
    expect(kept?.email_logs.length).toBe(0);
    expect(spDup.external_order_id).toBe("SPDUP9999");
  });
});

