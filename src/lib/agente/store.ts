// Supabase da Camila: tabelas agente_kb (base viva) e chat_conversas (histórico). SQL em supabase/agente.sql.
import { readEnv } from "@/lib/recovery/edge-crypto";
import base from "../../data/lacre_agente_1000_conversas.json";

export type Origem = "seed_1000" | "aprovada_admin";

export type KbItem = {
  id: string; // uuid no Supabase ou "local-<n>" quando vem do arquivo
  categoria: string;
  desejo_primitivo: string;
  pergunta_cliente: string;
  resposta_camila: string;
  acao_sugerida: string | null;
  ativo: boolean;
  usos: number;
  origem: Origem;
  created_at?: string | undefined;
};

export type ConversaRow = {
  id: string;
  session_id: string;
  pagina_atual: string | null;
  gatilho_ativo: string | null;
  mensagem_cliente: string;
  resposta_camila: string;
  acao_exibida: string | null;
  kb_id_usado: string | null;
  score_confianca: number;
  virou_conversa_ativa: boolean;
  revisado: boolean;
  entrou_na_kb: boolean;
  created_at: string;
};

type ArquivoConversa = { id: number; categoria: string; desejo_primitivo: string; cliente: string; resposta: string; acao_sugerida?: string | null };

export const KB_LOCAL: KbItem[] = (base as ArquivoConversa[]).map((c) => ({
  id: `local-${c.id}`,
  categoria: c.categoria,
  desejo_primitivo: c.desejo_primitivo,
  pergunta_cliente: c.cliente,
  resposta_camila: c.resposta,
  acao_sugerida: c.acao_sugerida ?? null,
  ativo: true,
  usos: 0,
  origem: "seed_1000",
}));

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const LIMITE_BAIXA_CONFIANCA = 45;
export const ATIVA_MS = 5 * 60_000;

function cfg(): { url: string; key: string } | null {
  const url = (readEnv("SUPABASE_URL") || "").trim().replace(/\/+$/, "");
  const key = (readEnv("SUPABASE_SERVICE_ROLE_KEY") || "").trim();
  return url && key && /^https?:\/\//i.test(url) ? { url, key } : null;
}

export function agenteSupabaseOk(): boolean {
  return cfg() !== null;
}

export async function sb<T>(
  path: string,
  opts: { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown; prefer?: string; timeoutMs?: number } = {},
): Promise<{ data: T; total: number | null }> {
  const c = cfg();
  if (!c) throw new Error("Supabase não configurado (SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY).");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 6000);
  try {
    const headers: Record<string, string> = { apikey: c.key, authorization: `Bearer ${c.key}`, accept: "application/json" };
    if (opts.body !== undefined) headers["content-type"] = "application/json";
    if (opts.prefer) headers["prefer"] = opts.prefer;
    const res = await fetch(`${c.url}/rest/v1/${path}`, {
      method: opts.method ?? "GET",
      headers,
      signal: ctrl.signal,
      ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
    });
    const text = await res.text().catch(() => "");
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!res.ok) {
      const msg = data && typeof data === "object" && "message" in data ? String((data as { message: unknown }).message) : text.slice(0, 200);
      throw new Error(`Supabase (${res.status}): ${msg}`);
    }
    const range = res.headers.get("content-range");
    const total = range && range.includes("/") ? Number(range.split("/")[1]) : null;
    return { data: data as T, total: Number.isFinite(total) ? total : null };
  } finally {
    clearTimeout(timer);
  }
}

function normKb(r: Record<string, unknown>): KbItem {
  return {
    id: String(r["id"] ?? ""),
    categoria: String(r["categoria"] ?? "geral"),
    desejo_primitivo: String(r["desejo_primitivo"] ?? ""),
    pergunta_cliente: String(r["pergunta_cliente"] ?? ""),
    resposta_camila: String(r["resposta_camila"] ?? ""),
    acao_sugerida: typeof r["acao_sugerida"] === "string" && r["acao_sugerida"] ? String(r["acao_sugerida"]) : null,
    ativo: r["ativo"] !== false,
    usos: Number(r["usos"] ?? 0),
    origem: r["origem"] === "aprovada_admin" ? "aprovada_admin" : "seed_1000",
    created_at: typeof r["created_at"] === "string" ? r["created_at"] : undefined,
  };
}

function normConversa(r: ConversaRow): ConversaRow {
  return { ...r, score_confianca: Number(r.score_confianca) };
}

// ---------- Base usada pelo chat (cache curto e plano B no arquivo local) ----------
const CACHE_MS = 60_000;
let cache: { at: number; itens: KbItem[]; fonte: "supabase" | "local" } | null = null;

export function limparCacheKb() {
  cache = null;
}

export async function carregarKbAtiva(agora = Date.now()): Promise<{ itens: KbItem[]; fonte: "supabase" | "local" }> {
  if (cache && agora - cache.at < CACHE_MS) return cache;
  if (agenteSupabaseOk()) {
    try {
      const { data } = await sb<Record<string, unknown>[]>("agente_kb?select=*&ativo=eq.true&limit=5000", { timeoutMs: 3500 });
      const itens = (data ?? []).map(normKb).filter((k) => k.pergunta_cliente && k.resposta_camila);
      // Tabela ainda vazia (antes da carga inicial): usa o arquivo local.
      if (itens.length) {
        cache = { at: agora, itens, fonte: "supabase" };
        return cache;
      }
    } catch (err) {
      console.error("Agente KB: Supabase indisponível, usando arquivo local.", err instanceof Error ? err.message : "");
    }
  }
  cache = { at: agora, itens: KB_LOCAL, fonte: "local" };
  return cache;
}

export async function registrarUso(kbId: string): Promise<void> {
  if (!UUID_RE.test(kbId) || !agenteSupabaseOk()) return;
  await sb("rpc/agente_kb_incrementar_uso", { method: "POST", body: { kb: kbId }, timeoutMs: 2500 }).catch((err) =>
    console.error("Agente: não somou o uso.", err instanceof Error ? err.message : ""),
  );
}

export async function salvarConversa(
  row: Pick<ConversaRow, "session_id" | "pagina_atual" | "gatilho_ativo" | "mensagem_cliente" | "resposta_camila" | "acao_exibida" | "kb_id_usado" | "score_confianca">,
): Promise<void> {
  if (!agenteSupabaseOk()) return;
  await sb("chat_conversas", {
    method: "POST",
    prefer: "return=minimal",
    timeoutMs: 2500,
    body: { ...row, kb_id_usado: row.kb_id_usado && UUID_RE.test(row.kb_id_usado) ? row.kb_id_usado : null, virou_conversa_ativa: true },
  }).catch((err) => console.error("Agente: não salvou a conversa.", err instanceof Error ? err.message : ""));
}

// ---------- Admin ----------
async function contar(path: string): Promise<number> {
  const { total } = await sb<unknown[]>(`${path}${path.includes("?") ? "&" : "?"}select=id&limit=1`, { prefer: "count=exact" });
  return total ?? 0;
}

/** Últimas conversas (até 3000) para agrupar por sessão e calcular os insights no servidor. */
async function conversasRecentes(limite = 3000): Promise<ConversaRow[]> {
  const { data } = await sb<ConversaRow[]>(`chat_conversas?select=*&order=created_at.desc&limit=${limite}`);
  return (data ?? []).map(normConversa);
}

export type SessaoResumo = {
  session_id: string;
  ativa: boolean;
  ultima: string;
  primeira: string;
  pagina: string | null;
  gatilho: string | null;
  mensagens: number;
  menor_score: number;
  revisada: boolean;
  na_base: boolean;
  ultima_mensagem: string;
};

export function agruparSessoes(rows: ConversaRow[], agora = Date.now()): SessaoResumo[] {
  const mapa = new Map<string, ConversaRow[]>();
  for (const r of rows) {
    const lista = mapa.get(r.session_id) ?? [];
    lista.push(r);
    mapa.set(r.session_id, lista);
  }
  return [...mapa.entries()]
    .map(([session_id, lista]) => {
      const ord = [...lista].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
      const ultima = ord[ord.length - 1]!;
      return {
        session_id,
        ativa: agora - Date.parse(ultima.created_at) <= ATIVA_MS,
        ultima: ultima.created_at,
        primeira: ord[0]!.created_at,
        pagina: ultima.pagina_atual,
        gatilho: ord.find((r) => r.gatilho_ativo)?.gatilho_ativo ?? null,
        mensagens: ord.length,
        menor_score: Math.min(...ord.map((r) => r.score_confianca)),
        revisada: ord.every((r) => r.revisado),
        na_base: ord.some((r) => r.entrou_na_kb),
        ultima_mensagem: ultima.mensagem_cliente,
      };
    })
    .sort((a, b) => Date.parse(b.ultima) - Date.parse(a.ultima));
}

export type FiltroSessao = "todas" | "ativas" | "baixa" | "fora_base" | "revisadas";

export async function listarSessoes(filtro: FiltroSessao): Promise<SessaoResumo[]> {
  const sessoes = agruparSessoes(await conversasRecentes());
  switch (filtro) {
    case "ativas":
      return sessoes.filter((s) => s.ativa);
    case "baixa":
      return sessoes.filter((s) => s.menor_score < LIMITE_BAIXA_CONFIANCA && !s.revisada);
    case "fora_base":
      return sessoes.filter((s) => !s.na_base);
    case "revisadas":
      return sessoes.filter((s) => s.revisada);
    default:
      return sessoes;
  }
}

export async function conversaDaSessao(sessionId: string): Promise<ConversaRow[]> {
  const id = sessionId.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);
  if (!id) return [];
  const { data } = await sb<ConversaRow[]>(`chat_conversas?select=*&session_id=eq.${id}&order=created_at.asc&limit=500`);
  return (data ?? []).map(normConversa);
}

export async function resumoAgente(agora = Date.now()) {
  const [rows, baixaConfianca, kbAtivas, kbAprovadas, kbTotal] = await Promise.all([
    conversasRecentes(),
    contar(`chat_conversas?revisado=eq.false&score_confianca=lt.${LIMITE_BAIXA_CONFIANCA}`),
    contar("agente_kb?ativo=eq.true"),
    contar("agente_kb?ativo=eq.true&origem=eq.aprovada_admin"),
    contar("agente_kb"),
  ]);
  const sessoes = agruparSessoes(rows, agora);
  return {
    totalSessoes: sessoes.length,
    sessoesAtivas: sessoes.filter((s) => s.ativa).length,
    totalMensagens: rows.length,
    baixaConfianca,
    kbAtivas,
    kbAprovadas,
    kbTotal,
  };
}

const normal = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9%\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Perguntas e categorias mais frequentes, e gatilhos que mais viraram conversa. */
export async function insightsAgente() {
  const rows = await conversasRecentes();
  const perguntas = new Map<string, { texto: string; n: number }>();
  for (const r of rows) {
    const k = normal(r.mensagem_cliente).slice(0, 120);
    if (!k) continue;
    const atual = perguntas.get(k) ?? { texto: r.mensagem_cliente, n: 0 };
    atual.n += 1;
    perguntas.set(k, atual);
  }
  const kbIds = [...new Set(rows.map((r) => r.kb_id_usado).filter((x): x is string => !!x && UUID_RE.test(x)))];
  const categoriaPorKb = new Map<string, string>();
  for (let i = 0; i < kbIds.length; i += 150) {
    const lote = kbIds.slice(i, i + 150);
    const { data } = await sb<{ id: string; categoria: string }[]>(`agente_kb?select=id,categoria&id=in.(${lote.join(",")})`);
    for (const k of data ?? []) categoriaPorKb.set(k.id, k.categoria);
  }
  const categorias = new Map<string, number>();
  for (const r of rows) {
    const c = (r.kb_id_usado && categoriaPorKb.get(r.kb_id_usado)) || (r.score_confianca < LIMITE_BAIXA_CONFIANCA ? "sem_resposta_exata" : "outros");
    categorias.set(c, (categorias.get(c) ?? 0) + 1);
  }
  const gatilhos = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!r.gatilho_ativo) continue;
    const s = gatilhos.get(r.gatilho_ativo) ?? new Set<string>();
    s.add(r.session_id);
    gatilhos.set(r.gatilho_ativo, s);
  }
  return {
    perguntas: [...perguntas.values()].sort((a, b) => b.n - a.n).slice(0, 5),
    categorias: [...categorias.entries()].map(([categoria, n]) => ({ categoria, n })).sort((a, b) => b.n - a.n).slice(0, 5),
    gatilhos: [...gatilhos.entries()].map(([gatilho, s]) => ({ gatilho, sessoes: s.size })).sort((a, b) => b.sessoes - a.sessoes).slice(0, 5),
  };
}

export async function listarKb(filtros: { busca?: string; categoria?: string; origem?: string }): Promise<KbItem[]> {
  const p = new URLSearchParams({ select: "*", order: "ativo.desc,usos.desc,created_at.desc", limit: "2000" });
  const q = (filtros.busca || "").replace(/[(),*%]/g, " ").trim().slice(0, 80);
  if (q) p.set("or", `(pergunta_cliente.ilike.*${q}*,resposta_camila.ilike.*${q}*,categoria.ilike.*${q}*)`);
  const cat = (filtros.categoria || "").replace(/[^a-z_]/g, "");
  if (cat) p.set("categoria", `eq.${cat}`);
  if (filtros.origem === "seed_1000" || filtros.origem === "aprovada_admin") p.set("origem", `eq.${filtros.origem}`);
  const { data } = await sb<Record<string, unknown>[]>(`agente_kb?${p.toString()}`);
  return (data ?? []).map(normKb);
}

export type KbEntrada = {
  id?: string | undefined;
  categoria: string;
  desejo_primitivo: string;
  pergunta_cliente: string;
  resposta_camila: string;
  acao_sugerida?: string | null | undefined;
  ativo?: boolean | undefined;
  origem?: Origem | undefined;
};

/** Cria ou atualiza uma frase. Se a mesma pergunta já existe, atualiza a existente. */
export async function salvarKb(e: KbEntrada): Promise<KbItem> {
  const body: Record<string, unknown> = {
    categoria: e.categoria.trim() || "geral",
    desejo_primitivo: e.desejo_primitivo.trim(),
    pergunta_cliente: e.pergunta_cliente.trim(),
    resposta_camila: e.resposta_camila.trim(),
    acao_sugerida: e.acao_sugerida?.trim() || null,
    ativo: e.ativo !== false,
  };
  if (e.origem) body["origem"] = e.origem;
  let id = e.id && UUID_RE.test(e.id) ? e.id : null;
  if (!id) {
    const alvo = encodeURIComponent(String(body["pergunta_cliente"]).replace(/[*%_\\]/g, ""));
    const { data } = await sb<{ id: string }[]>(`agente_kb?select=id&pergunta_cliente=ilike.${alvo}&limit=1`);
    id = data?.[0]?.id ?? null;
  }
  const res = id
    ? await sb<Record<string, unknown>[]>(`agente_kb?id=eq.${id}`, { method: "PATCH", body, prefer: "return=representation" })
    : await sb<Record<string, unknown>[]>("agente_kb", { method: "POST", body: { origem: "aprovada_admin", ...body }, prefer: "return=representation" });
  limparCacheKb();
  return normKb(res.data[0] ?? {});
}

export async function definirAtivoKb(id: string, ativo: boolean): Promise<void> {
  if (!UUID_RE.test(id)) throw new Error("Frase inválida.");
  await sb(`agente_kb?id=eq.${id}`, { method: "PATCH", body: { ativo }, prefer: "return=minimal" });
  limparCacheKb();
}

export async function excluirKb(id: string): Promise<void> {
  if (!UUID_RE.test(id)) throw new Error("Frase inválida.");
  await sb(`agente_kb?id=eq.${id}`, { method: "DELETE", prefer: "return=minimal" });
  limparCacheKb();
}

export async function marcarConversa(id: string, campos: { revisado?: boolean; entrou_na_kb?: boolean }): Promise<void> {
  if (!UUID_RE.test(id)) return;
  await sb(`chat_conversas?id=eq.${id}`, { method: "PATCH", body: campos, prefer: "return=minimal" });
}

/** Carga inicial: insere as conversas do arquivo que ainda não estão na base (pela pergunta). */
export async function carregarBaseInicial(): Promise<{ inseridas: number; jaExistiam: number }> {
  const { data } = await sb<{ pergunta_cliente: string }[]>("agente_kb?select=pergunta_cliente&limit=10000");
  const existentes = new Set((data ?? []).map((r) => r.pergunta_cliente.trim().toLowerCase()));
  const novas = KB_LOCAL.filter((k) => !existentes.has(k.pergunta_cliente.trim().toLowerCase())).map((k) => ({
    categoria: k.categoria,
    desejo_primitivo: k.desejo_primitivo,
    pergunta_cliente: k.pergunta_cliente,
    resposta_camila: k.resposta_camila,
    acao_sugerida: k.acao_sugerida,
    ativo: true,
    origem: "seed_1000",
  }));
  for (let i = 0; i < novas.length; i += 250) {
    await sb("agente_kb", { method: "POST", body: novas.slice(i, i + 250), prefer: "return=minimal", timeoutMs: 15000 });
  }
  limparCacheKb();
  return { inseridas: novas.length, jaExistiam: KB_LOCAL.length - novas.length };
}
