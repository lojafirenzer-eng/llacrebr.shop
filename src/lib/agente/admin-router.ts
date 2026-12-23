// API da aba "Conversas & IA" do /admin. Todas as rotas exigem o mesmo login do painel (ADMIN_PASSWORD).
//   GET  /api/admin/agente/resumo
//   GET  /api/admin/agente/sessoes?filtro=todas|ativas|baixa|fora_base|revisadas
//   GET  /api/admin/agente/sessao?id=<session_id>
//   GET  /api/admin/agente/insights
//   GET  /api/admin/agente/kb?q=&categoria=&origem=seed_1000|aprovada_admin
//   POST /api/admin/agente/kb              { id?, categoria, desejo_primitivo, pergunta_cliente, resposta_camila, acao_sugerida?, ativo?, conversa_id? }
//   POST /api/admin/agente/kb/ativo        { id, ativo }
//   POST /api/admin/agente/kb/excluir      { id }
//   POST /api/admin/agente/conversa/revisada { id }
//   POST /api/admin/agente/seed            (carrega src/data/lacre_agente_1000_conversas.json sem duplicar)
import { verifyAdminRequest } from "@/lib/recovery/auth";
import { resolverAcoes } from "./chat";
import {
  agenteSupabaseOk,
  carregarBaseInicial,
  conversaDaSessao,
  definirAtivoKb,
  excluirKb,
  insightsAgente,
  listarKb,
  listarSessoes,
  marcarConversa,
  resumoAgente,
  salvarKb,
  type FiltroSessao,
} from "./store";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const FILTROS: FiltroSessao[] = ["todas", "ativas", "baixa", "fora_base", "revisadas"];

export async function handleAgenteAdmin(request: Request): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  if (!path.startsWith("/api/admin/agente/")) return null;
  if (!verifyAdminRequest(request)) return json({ error: "Sessão expirada. Entre de novo com a senha do painel." }, 401);
  if (!agenteSupabaseOk()) return json({ error: "Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY na Vercel." }, 503);

  try {
    if (request.method === "GET") {
      if (path === "/api/admin/agente/resumo") return json(await resumoAgente());
      if (path === "/api/admin/agente/insights") return json(await insightsAgente());
      if (path === "/api/admin/agente/sessoes") {
        const f = url.searchParams.get("filtro") as FiltroSessao;
        return json({ sessoes: await listarSessoes(FILTROS.includes(f) ? f : "todas") });
      }
      if (path === "/api/admin/agente/sessao") return json({ mensagens: await conversaDaSessao(url.searchParams.get("id") || "") });
      if (path === "/api/admin/agente/kb") {
        return json({
          itens: await listarKb({
            busca: url.searchParams.get("q") || "",
            categoria: url.searchParams.get("categoria") || "",
            origem: url.searchParams.get("origem") || "",
          }),
        });
      }
      return json({ error: "Rota não encontrada." }, 404);
    }

    if (request.method !== "POST") return json({ error: "Método não permitido." }, 405);
    const body = ((await request.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;

    if (path === "/api/admin/agente/kb") {
      const pergunta = texto(body["pergunta_cliente"], 500);
      const resposta = texto(body["resposta_camila"], 1200);
      if (pergunta.length < 3 || resposta.length < 3) return json({ error: "Preencha a pergunta do cliente e a resposta da Camila." }, 400);
      const acao = texto(body["acao_sugerida"], 300) || null;
      if (acao && resolverAcoes(acao).length === 0) {
        return json({ error: "Ação sugerida inválida. Use carrinho:<id do kit>, checkout, endereco ou abrir_carrinho (separe várias com |)." }, 400);
      }
      const conversaId = texto(body["conversa_id"], 40);
      const item = await salvarKb({
        id: texto(body["id"], 40) || undefined,
        categoria: texto(body["categoria"], 60) || "geral",
        desejo_primitivo: texto(body["desejo_primitivo"], 120),
        pergunta_cliente: pergunta,
        resposta_camila: resposta,
        acao_sugerida: acao,
        ativo: body["ativo"] !== false,
        // Resposta aprovada a partir de uma conversa real (ou criada à mão) entra como aprovada_admin.
        origem: conversaId || !texto(body["id"], 40) ? "aprovada_admin" : undefined,
      });
      if (conversaId) await marcarConversa(conversaId, { revisado: true, entrou_na_kb: true });
      return json({ ok: true, item });
    }

    if (path === "/api/admin/agente/kb/ativo") {
      await definirAtivoKb(texto(body["id"], 40), body["ativo"] === true);
      return json({ ok: true });
    }

    if (path === "/api/admin/agente/kb/excluir") {
      await excluirKb(texto(body["id"], 40));
      return json({ ok: true });
    }

    if (path === "/api/admin/agente/conversa/revisada") {
      await marcarConversa(texto(body["id"], 40), { revisado: true });
      return json({ ok: true });
    }

    if (path === "/api/admin/agente/seed") return json({ ok: true, ...(await carregarBaseInicial()) });

    return json({ error: "Rota não encontrada." }, 404);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro inesperado.";
    const semTabela = /agente_kb|chat_conversas|does not exist|schema cache|column/i.test(msg);
    return json({ error: semTabela ? `Banco desatualizado: rode supabase/agente.sql no SQL Editor do Supabase. (${msg})` : msg }, 500);
  }
}
