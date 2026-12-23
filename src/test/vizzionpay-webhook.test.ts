import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleVizzionWebhookPost } from "@/lib/vizzionpay-webhook";
import { _resetVizzionStatusStore } from "@/lib/vizzionpay-status";

const post = (body: unknown) =>
  handleVizzionWebhookPost(
    new Request("https://www.lacre.shop/api/public/vizzionpay-webhook", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

describe("webhook VizzionPay -> pedido pago no painel", () => {
  let calls: string[] = [];
  beforeEach(() => {
    _resetVizzionStatusStore();
    calls = [];
    vi.stubEnv("VIZZIONPAY_PUBLIC_KEY", "pk_test");
    vi.stubEnv("VIZZIONPAY_SECRET_KEY", "sk_test");
    vi.stubEnv("VIZZIONPAY_WEBHOOK_TOKEN", "tok123");
    vi.stubEnv("SUPABASE_URL", "https://exemplo.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const u = String(input);
        calls.push(u);
        if (u.includes("/transactions?id=")) {
          return new Response(
            JSON.stringify({ id: "tx_abc123", status: "COMPLETED", amount: 35.89, identifier: "PSTEST0001", client: { name: "Cliente Teste", email: "cliente@exemplo.com" }, products: [] }),
            { status: 200 },
          );
        }
        return new Response("[]", { status: 200 });
      }),
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("recusa token errado", async () => {
    const res = await post({ token: "errado", transaction: { id: "tx_abc123", status: "COMPLETED" } });
    expect(res?.status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it("confirma com a VizzionPay e grava no Supabase quando pago", async () => {
    const res = await post({ event: "TRANSACTION_PAID", token: "tok123", transaction: { id: "tx_abc123", status: "COMPLETED" } });
    expect(res?.status).toBe(200);
    expect(calls.some((u) => u.includes("/transactions?id=tx_abc123"))).toBe(true);
    expect(calls.some((u) => u.includes("exemplo.supabase.co/rest/v1/pedidos"))).toBe(true);
  });

  it("ignora aviso que não é de pagamento", async () => {
    const res = await post({ token: "tok123", transaction: { id: "tx_abc123", status: "PENDING" } });
    expect(res?.status).toBe(200);
    expect(calls).toHaveLength(0);
  });

  it("promove o pedido Pendente PS... existente quando o webhook traz ?order= ou só id CMX sem e-mail", async () => {
    let upsertedPayload: Record<string, unknown> | null = null;
    const nowIso = new Date().toISOString();

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const u = String(input);
        const method = (init?.method || "GET").toUpperCase();
        if (u.includes("/transactions?id=")) {
          // VizzionPay API returns bare CMX transaction without client email
          return new Response(
            JSON.stringify({ id: "CMX99887766", status: "COMPLETED", amount: 68.76 }),
            { status: 200 },
          );
        }
        if (u.includes("/rest/v1/pedidos") && method === "GET") {
          return new Response(
            JSON.stringify([
              {
                id: "00000000-0000-4000-8000-000000000042",
                external_order_id: "PSREAL9988",
                cliente_nome: "Bárbara Garcia",
                cliente_email: "babigarcia2003@gmail.com",
                cliente_telefone: "11988887777",
                amount: 68.76,
                status_pagamento: "Pendente",
                data_pagamento: null,
                codigo_rastreio: "CR11223344BR",
                codigo_rastreio_real: false,
                status_envio: "Aguardando postagem",
                status_manual: false,
                updated_at: nowIso,
                email_logs: [],
              },
            ]),
            { status: 200 },
          );
        }
        if (u.includes("/rest/v1/pedidos") && (method === "PATCH" || method === "POST")) {
          upsertedPayload = JSON.parse(String(init?.body || "{}")) as Record<string, unknown>;
          return new Response(
            JSON.stringify([
              {
                id: "00000000-0000-4000-8000-000000000042",
                external_order_id: "PSREAL9988",
                cliente_nome: "Bárbara Garcia",
                cliente_email: "babigarcia2003@gmail.com",
                cliente_telefone: "11988887777",
                amount: 68.76,
                status_pagamento: "Pago",
                data_pagamento: nowIso,
                codigo_rastreio: "CR11223344BR",
                codigo_rastreio_real: false,
                status_envio: "Aguardando postagem",
                status_manual: false,
                updated_at: nowIso,
                email_logs: [],
                ...upsertedPayload,
              },
            ]),
            { status: 200 },
          );
        }
        return new Response("[]", { status: 200 });
      }),
    );

    const res = await handleVizzionWebhookPost(
      new Request("https://www.lacre.shop/api/public/vizzionpay-webhook?order=PSREAL9988", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          event: "TRANSACTION_PAID",
          token: "tok123",
          transaction: { id: "CMX99887766", status: "COMPLETED", amount: 68.76 },
        }),
      }),
    );

    expect(res?.status).toBe(200);
    expect(upsertedPayload).not.toBeNull();
    expect(upsertedPayload?.["cliente_email"]).toBe("babigarcia2003@gmail.com");
    expect(upsertedPayload?.["cliente_nome"]).toBe("Bárbara Garcia");
    expect(upsertedPayload?.["status_pagamento"]).toBe("Pago");
  });
});

