import { useCallback, useEffect, useState, type FormEvent } from "react";

// Aba "Conversas & IA" do /admin: sessões reais da Camila, revisão, base de conhecimento viva e insights.
// Usa o mesmo login do painel (ADMIN_PASSWORD). O token fica só na memória da página.

type Mensagem = {
  id: string;
  session_id: string;
  pagina_atual: string | null;
  gatilho_ativo: string | null;
  mensagem_cliente: string;
  resposta_camila: string;
  acao_exibida: string | null;
  kb_id_usado: string | null;
  score_confianca: number;
  revisado: boolean;
  entrou_na_kb: boolean;
  created_at: string;
};
type Sessao = {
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
type Kb = {
  id: string;
  categoria: string;
  desejo_primitivo: string;
  pergunta_cliente: string;
  resposta_camila: string;
  acao_sugerida: string | null;
  ativo: boolean;
  usos: number;
  origem: "seed_1000" | "aprovada_admin";
};
type Resumo = { totalSessoes: number; sessoesAtivas: number; totalMensagens: number; baixaConfianca: number; kbAtivas: number; kbAprovadas: number; kbTotal: number };
type Insights = { perguntas: { texto: string; n: number }[]; categorias: { categoria: string; n: number }[]; gatilhos: { gatilho: string; sessoes: number }[] };
type Edicao = {
  id?: string;
  conversa_id?: string;
  categoria: string;
  desejo_primitivo: string;
  pergunta_cliente: string;
  resposta_camila: string;
  acao_sugerida: string;
  ativo: boolean;
};
type FiltroSessao = "todas" | "ativas" | "baixa" | "fora_base" | "revisadas";

const CATEGORIAS: [string, string][] = [
  ["diagnostico_montagem_ao_vivo", "Montagem de pedido ao vivo"],
  ["recomendacao_sabor", "Recomendação de sabor"],
  ["presente_ocasioes", "Presente e ocasiões"],
  ["quebra_objecoes", "Quebra de objeções"],
  ["upsell_kits_maiores", "Kits maiores"],
  ["zero_vegano_saude", "Zero, vegano e saúde"],
  ["fechamento_ao_vivo", "Fechamento e endereço"],
  ["sabor_primeira_compra", "Sabor e primeira compra"],
  ["presente_surpresa", "Presente e surpresa"],
  ["confianca_seguranca", "Confiança e segurança"],
  ["comparacao_diferencial", "Comparação com doce comum"],
  ["textura_liofilizacao", "Textura e liofilização"],
  ["ingredientes_saude", "Ingredientes e leveza"],
  ["preco_objecoes", "Preço e cupom"],
  ["frete_rastreamento", "Frete, prazo e rastreio"],
  ["prova_social", "Prova social"],
  ["abandono_fechamento", "Carrinho e indecisão final"],
  ["geral", "Geral"],
];
const DESEJOS = ["Atração", "Status", "Proteger quem ama", "Livre do medo e da dor", "Vida confortável", "Aprovação social", "Comida e bebida", "Vida e saúde"];
const ACOES_EXEMPLO = [
  "carrinho:kit-trio-favoritos",
  "carrinho:kit-presente",
  "carrinho:kit-trio-zero",
  "carrinho:kit-degustacao",
  "carrinho:kit-dupla-classica",
  "carrinho:kit-dupla-frutada",
  "carrinho:lacre-leite",
  "carrinho:lacre-rubi",
  "carrinho:leve2:leite.70",
  "carrinho:leve5:leite.branco.rubi.limao.70",
  "endereco",
  "checkout",
  "abrir_carrinho",
  "endereco|checkout",
];
const GATILHOS: Record<string, string> = {
  saida_rapida: "Saída rápida",
  inatividade: "Inatividade",
  rolagem_profunda: "Rolagem profunda",
  indecisao_sabores: "Indecisão entre sabores",
  abandono_carrinho: "Carrinho parado",
  saida_checkout: "Saída no checkout",
  pix_pendente: "Pix pendente",
  retorno_aba: "Voltou para a aba",
};
const nomeCategoria = (c: string) => (c === "sem_resposta_exata" ? "Sem resposta exata" : CATEGORIAS.find(([k]) => k === c)?.[1] ?? c);
const nomeGatilho = (g: string | null) => (g ? GATILHOS[g] ?? g : "Cliente abriu o chat");
const LIMITE = 45;

const card = "rounded-2xl border border-[#1E120D]/12 bg-[#FFFDF9] p-4 shadow-sm";
const btn = "inline-flex min-h-[38px] items-center justify-center rounded-lg px-3 py-1.5 text-sm font-bold transition-colors disabled:opacity-50";
const btnPrim = `${btn} bg-[#C21A35] text-[#FFFDF9] hover:bg-[#C21A35]/90`;
const btnSec = `${btn} border border-[#1E120D]/12 bg-[#FFFDF9] text-[#1E120D] hover:bg-[#FFFDF9]`;
const campo = "w-full rounded-lg border border-[#1E120D]/12 bg-[#FFFDF9] px-3 py-2 text-sm text-[#1E120D] focus:border-[#C21A35] focus:outline-none";

function quando(iso: string) {
  try {
    return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

function Selo({ score }: { score: number }) {
  const baixa = score < LIMITE;
  return <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${baixa ? "bg-[#C21A35]/[0.08] text-[#C21A35]" : "bg-[#1E120D]/[0.05] text-[#C21A35]"}`}>Confiança {Math.round(score)}</span>;
}

export function AgenteAdminConsole() {
  const [token, setToken] = useState<string | null>(null);
  const [senha, setSenha] = useState("");
  const [erroLogin, setErroLogin] = useState("");
  const [entrando, setEntrando] = useState(false);

  const [aba, setAba] = useState<"conversas" | "base" | "insights">("conversas");
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [filtro, setFiltro] = useState<FiltroSessao>("todas");
  const [sessoes, setSessoes] = useState<Sessao[]>([]);
  const [sessaoAberta, setSessaoAberta] = useState<string | null>(null);
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [kb, setKb] = useState<Kb[]>([]);
  const [busca, setBusca] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [filtroOrigem, setFiltroOrigem] = useState("");
  const [insights, setInsights] = useState<Insights | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [edicao, setEdicao] = useState<Edicao | null>(null);
  const [salvando, setSalvando] = useState(false);

  const api = useCallback(
    async <T,>(path: string, init?: { method?: string; body?: unknown }): Promise<T> => {
      const res = await fetch(path, {
        method: init?.method ?? "GET",
        headers: { authorization: `Bearer ${token}`, ...(init?.body !== undefined ? { "content-type": "application/json" } : {}) },
        ...(init?.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
      });
      const data = (await res.json().catch(() => ({}))) as T & { error?: string };
      if (res.status === 401) setToken(null);
      if (!res.ok) throw new Error(data.error || `Erro ${res.status}`);
      return data;
    },
    [token],
  );
  const erro = (e: unknown, padrao: string) => setAviso({ tipo: "erro", texto: e instanceof Error ? e.message : padrao });

  const carregarResumo = useCallback(async () => {
    try {
      setResumo(await api<Resumo>("/api/admin/agente/resumo"));
    } catch (e) {
      erro(e, "Erro ao carregar o resumo.");
    }
  }, [api]);

  const carregarSessoes = useCallback(async () => {
    setCarregando(true);
    try {
      setSessoes((await api<{ sessoes: Sessao[] }>(`/api/admin/agente/sessoes?filtro=${filtro}`)).sessoes);
    } catch (e) {
      erro(e, "Erro ao carregar as conversas.");
    } finally {
      setCarregando(false);
    }
  }, [api, filtro]);

  const abrirSessao = useCallback(
    async (id: string) => {
      setSessaoAberta(id);
      setMensagens([]);
      try {
        setMensagens((await api<{ mensagens: Mensagem[] }>(`/api/admin/agente/sessao?id=${encodeURIComponent(id)}`)).mensagens);
      } catch (e) {
        erro(e, "Erro ao abrir a conversa.");
      }
    },
    [api],
  );

  const carregarKb = useCallback(async () => {
    setCarregando(true);
    try {
      const p = new URLSearchParams({ q: busca, categoria: filtroCategoria, origem: filtroOrigem });
      setKb((await api<{ itens: Kb[] }>(`/api/admin/agente/kb?${p.toString()}`)).itens);
    } catch (e) {
      erro(e, "Erro ao carregar a base.");
    } finally {
      setCarregando(false);
    }
  }, [api, busca, filtroCategoria, filtroOrigem]);

  const carregarInsights = useCallback(async () => {
    try {
      setInsights(await api<Insights>("/api/admin/agente/insights"));
    } catch (e) {
      erro(e, "Erro ao carregar os insights.");
    }
  }, [api]);

  useEffect(() => {
    if (token) void carregarResumo();
  }, [token, carregarResumo]);
  useEffect(() => {
    if (token && aba === "conversas") void carregarSessoes();
  }, [token, aba, carregarSessoes]);
  useEffect(() => {
    if (token && aba === "base") void carregarKb();
    // a busca de texto roda pelo botão/Enter; categoria e origem recarregam na hora
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, aba, filtroCategoria, filtroOrigem]);
  useEffect(() => {
    if (token && aba === "insights") void carregarInsights();
  }, [token, aba, carregarInsights]);
  // Atualiza o resumo e as sessões a cada 30 s para mostrar quem está conversando agora.
  useEffect(() => {
    if (!token) return;
    const t = setInterval(() => {
      void carregarResumo();
      if (aba === "conversas") void carregarSessoes();
    }, 30_000);
    return () => clearInterval(t);
  }, [token, aba, carregarResumo, carregarSessoes]);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setErroLogin("");
    setEntrando(true);
    try {
      const res = await fetch("/api/admin/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "login", password: senha }) });
      const body = (await res.json().catch(() => ({}))) as { token?: string; error?: string };
      if (!res.ok || !body.token) {
        setErroLogin(body.error || "Senha incorreta.");
        return;
      }
      setToken(body.token);
      setSenha("");
    } catch {
      setErroLogin("Erro de conexão ao entrar.");
    } finally {
      setEntrando(false);
    }
  }

  async function cargaInicial() {
    if (!window.confirm("Carregar as conversas do arquivo na base da Camila? Perguntas que já existem não são duplicadas.")) return;
    try {
      const r = await api<{ inseridas: number; jaExistiam: number }>("/api/admin/agente/seed", { method: "POST", body: {} });
      setAviso({ tipo: "ok", texto: `Carga concluída: ${r.inseridas} frases novas, ${r.jaExistiam} já estavam na base.` });
      void carregarResumo();
      if (aba === "base") void carregarKb();
    } catch (e) {
      erro(e, "Erro na carga inicial.");
    }
  }

  async function salvarEdicao(e: FormEvent) {
    e.preventDefault();
    if (!edicao) return;
    setSalvando(true);
    try {
      await api("/api/admin/agente/kb", { method: "POST", body: edicao });
      setAviso({ tipo: "ok", texto: edicao.conversa_id ? "Aprovada: a resposta entrou na base e a conversa ficou marcada como revisada." : "Frase salva na base." });
      setEdicao(null);
      void carregarResumo();
      if (aba === "conversas") {
        void carregarSessoes();
        if (sessaoAberta) void abrirSessao(sessaoAberta);
      } else void carregarKb();
    } catch (err) {
      erro(err, "Erro ao salvar.");
    } finally {
      setSalvando(false);
    }
  }

  async function alternarAtivo(item: Kb) {
    try {
      await api("/api/admin/agente/kb/ativo", { method: "POST", body: { id: item.id, ativo: !item.ativo } });
      setKb((lista) => lista.map((k) => (k.id === item.id ? { ...k, ativo: !k.ativo } : k)));
      void carregarResumo();
    } catch (e) {
      erro(e, "Erro ao atualizar.");
    }
  }

  async function excluir(item: Kb) {
    if (!window.confirm(`Excluir esta frase da base de vez?\n\n"${item.pergunta_cliente}"\n\nSe quiser só pausar, use Desativar.`)) return;
    try {
      await api("/api/admin/agente/kb/excluir", { method: "POST", body: { id: item.id } });
      setKb((lista) => lista.filter((k) => k.id !== item.id));
      void carregarResumo();
    } catch (e) {
      erro(e, "Erro ao excluir.");
    }
  }

  async function marcarRevisada(m: Mensagem) {
    try {
      await api("/api/admin/agente/conversa/revisada", { method: "POST", body: { id: m.id } });
      if (sessaoAberta) void abrirSessao(sessaoAberta);
      void carregarSessoes();
      void carregarResumo();
    } catch (e) {
      erro(e, "Erro ao atualizar.");
    }
  }

  if (!token) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#FFFDF9] p-4 text-[#1E120D]">
        <form onSubmit={entrar} className={`${card} w-full max-w-sm p-6`}>
          <h1 className="text-xl font-black">Conversas & IA da Camila</h1>
          <p className="mt-1 text-sm text-[#1E120D]/60">Entre com a mesma senha do painel de pedidos.</p>
          <label className="mt-5 block text-sm font-semibold" htmlFor="ag-senha">
            Senha do painel
          </label>
          <input id="ag-senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} className={`${campo} mt-1`} />
          {erroLogin && <p className="mt-2 text-sm text-[#C21A35]">{erroLogin}</p>}
          <button type="submit" disabled={entrando || !senha} className={`${btnPrim} mt-4 w-full`}>
            {entrando ? "Entrando…" : "Entrar"}
          </button>
          <a href="/admin/pedidos" className="mt-4 block text-center text-xs font-semibold text-[#1E120D]/60 hover:text-[#C21A35]">
            Ir para o painel de pedidos
          </a>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#FFFDF9] px-4 py-6 text-[#1E120D] sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black">Conversas & IA · Camila</h1>
            <p className="text-sm text-[#1E120D]/60">Quem conversou, o que perguntou, e a base que a Camila usa para responder e montar pedidos.</p>
          </div>
          <nav className="flex flex-wrap gap-2">
            <a href="/admin/pedidos" className={btnSec}>
              Pedidos
            </a>
            <a href="/admin/recuperacao" className={btnSec}>
              Recuperação & Gateways
            </a>
          </nav>
        </header>

        {aviso && (
          <div role="status" className={`mt-4 flex items-start justify-between gap-3 rounded-xl px-4 py-3 text-sm ${aviso.tipo === "ok" ? "bg-[#1E120D]/[0.05] text-[#C21A35]" : "bg-[#C21A35]/[0.08] text-[#C21A35]"}`}>
            <span>{aviso.texto}</span>
            <button type="button" onClick={() => setAviso(null)} className="font-bold" aria-label="Fechar aviso">
              ×
            </button>
          </div>
        )}

        <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Resumo">
          <div className={card}>
            <p className="text-sm text-[#1E120D]/60">Sessões que conversaram</p>
            <p className="mt-1 text-3xl font-black">{resumo?.totalSessoes ?? "—"}</p>
            <p className="text-xs text-[#1E120D]/60">{resumo ? `${resumo.totalMensagens} mensagens` : ""}</p>
          </div>
          <button type="button" onClick={() => { setAba("conversas"); setFiltro("ativas"); }} className={`${card} text-left hover:border-[#C21A35]`}>
            <p className="text-sm text-[#1E120D]/60">Ativas agora</p>
            <p className={`mt-1 text-3xl font-black ${resumo && resumo.sessoesAtivas > 0 ? "text-[#C21A35]" : ""}`}>{resumo?.sessoesAtivas ?? "—"}</p>
            <p className="text-xs text-[#1E120D]/60">Mensagem nos últimos 5 minutos</p>
          </button>
          <button type="button" onClick={() => { setAba("conversas"); setFiltro("baixa"); }} className={`${card} text-left hover:border-[#C21A35]`}>
            <p className="text-sm text-[#1E120D]/60">Precisam de revisão</p>
            <p className={`mt-1 text-3xl font-black ${resumo && resumo.baixaConfianca > 0 ? "text-[#C21A35]" : ""}`}>{resumo?.baixaConfianca ?? "—"}</p>
            <p className="text-xs text-[#1E120D]/60">Confiança abaixo de {LIMITE}</p>
          </button>
          <button type="button" onClick={() => setAba("base")} className={`${card} text-left hover:border-[#C21A35]`}>
            <p className="text-sm text-[#1E120D]/60">Frases ativas na base</p>
            <p className="mt-1 text-3xl font-black">{resumo?.kbAtivas ?? "—"}</p>
            <p className="text-xs text-[#1E120D]/60">{resumo ? (resumo.kbTotal === 0 ? "Base vazia: carregue as conversas do arquivo" : `${resumo.kbAprovadas} vieram de conversas reais`) : ""}</p>
          </button>
        </section>

        <div className="mt-6 flex gap-1 overflow-x-auto border-b border-[#1E120D]/12" role="tablist">
          {([
            ["conversas", "Conversas reais"],
            ["base", "Base de conhecimento"],
            ["insights", "Insights"],
          ] as const).map(([k, rotulo]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={aba === k}
              onClick={() => setAba(k)}
              className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2 text-sm font-bold ${aba === k ? "border-[#C21A35] text-[#C21A35]" : "border-transparent text-[#1E120D]/60 hover:text-[#1E120D]"}`}
            >
              {rotulo}
            </button>
          ))}
        </div>

        {aba === "conversas" && (
          <section className="mt-4">
            <div className="flex flex-wrap gap-2">
              {([
                ["todas", "Todas"],
                ["ativas", "Ativas agora"],
                ["baixa", "Baixa confiança (< 45)"],
                ["fora_base", "Ainda não na base"],
                ["revisadas", "Já revisadas"],
              ] as const).map(([k, rotulo]) => (
                <button key={k} type="button" onClick={() => setFiltro(k)} className={filtro === k ? btnPrim : btnSec}>
                  {rotulo}
                </button>
              ))}
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <div>
                {carregando && <p className="text-sm text-[#1E120D]/60">Carregando…</p>}
                {!carregando && sessoes.length === 0 && <p className={`${card} text-sm text-[#1E120D]/60`}>Nenhuma conversa neste filtro ainda.</p>}
                <ul className="space-y-2">
                  {sessoes.map((s) => (
                    <li key={s.session_id}>
                      <button
                        type="button"
                        onClick={() => abrirSessao(s.session_id)}
                        className={`${card} w-full text-left hover:border-[#C21A35] ${sessaoAberta === s.session_id ? "border-[#C21A35]" : ""}`}
                      >
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#1E120D]/60">
                          {s.ativa ? <span className="rounded-full bg-[#1E120D]/[0.05] px-2 py-0.5 font-bold text-[#C21A35]">Ativa agora</span> : <span>{quando(s.ultima)}</span>}
                          <Selo score={s.menor_score} />
                          {s.na_base && <span className="rounded-full bg-[#1E120D]/[0.05] px-2 py-0.5 font-bold text-[#1E120D]">Na base</span>}
                          {s.revisada && <span className="font-bold">· revisada</span>}
                        </div>
                        <p className="mt-2 line-clamp-2 text-sm font-semibold">{s.ultima_mensagem}</p>
                        <p className="mt-1 text-xs text-[#1E120D]/60">
                          {s.mensagens} {s.mensagens === 1 ? "mensagem" : "mensagens"} · {s.pagina || "/"} · {nomeGatilho(s.gatilho)}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="lg:sticky lg:top-4 lg:self-start">
                {!sessaoAberta ? (
                  <p className={`${card} text-sm text-[#1E120D]/60`}>Clique numa conversa para ver o histórico completo.</p>
                ) : (
                  <div className={card}>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-black">Histórico da conversa</h2>
                      <button type="button" className="text-xs font-bold text-[#1E120D]/60 hover:text-[#C21A35]" onClick={() => setSessaoAberta(null)}>
                        Fechar
                      </button>
                    </div>
                    {mensagens.length === 0 && <p className="mt-3 text-sm text-[#1E120D]/60">Carregando…</p>}
                    <ol className="mt-3 max-h-[70vh] space-y-3 overflow-y-auto pr-1">
                      {mensagens.map((m) => (
                        <li key={m.id} className="space-y-2">
                          <div className="flex justify-end">
                            <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[#C21A35] px-3 py-2 text-sm text-[#FFFDF9]">{m.mensagem_cliente}</div>
                          </div>
                          <div className="flex">
                            <div className="max-w-[85%] whitespace-pre-line rounded-2xl rounded-bl-sm bg-[#FFFDF9] px-3 py-2 text-sm">{m.resposta_camila}</div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#1E120D]/60">
                            <Selo score={m.score_confianca} />
                            <span>{quando(m.created_at)}</span>
                            {m.acao_exibida && <span>· botões: {m.acao_exibida}</span>}
                            {m.entrou_na_kb && <span className="font-bold text-[#1E120D]">· na base</span>}
                            {m.revisado && !m.entrou_na_kb && <span className="font-bold">· revisada</span>}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className={`${btnPrim} min-h-[34px] text-xs`}
                              onClick={() =>
                                setEdicao({
                                  conversa_id: m.id,
                                  categoria: "geral",
                                  desejo_primitivo: "",
                                  pergunta_cliente: m.mensagem_cliente,
                                  resposta_camila: m.score_confianca < LIMITE ? "" : m.resposta_camila,
                                  acao_sugerida: m.acao_exibida ?? "",
                                  ativo: true,
                                })
                              }
                            >
                              Aprovar / Melhorar e Enviar para a Base
                            </button>
                            {!m.revisado && (
                              <button type="button" className={`${btnSec} min-h-[34px] text-xs`} onClick={() => marcarRevisada(m)}>
                                Marcar como revisada
                              </button>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {aba === "base" && (
          <section className="mt-4">
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void carregarKb();
              }}
            >
              <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Pesquisar pergunta ou resposta" className={`${campo} min-w-[200px] max-w-sm flex-1`} aria-label="Pesquisar na base" />
              <select value={filtroCategoria} onChange={(e) => setFiltroCategoria(e.target.value)} className={`${campo} w-auto`} aria-label="Filtrar por categoria">
                <option value="">Todas as categorias</option>
                {CATEGORIAS.map(([k, rotulo]) => (
                  <option key={k} value={k}>
                    {rotulo}
                  </option>
                ))}
              </select>
              <select value={filtroOrigem} onChange={(e) => setFiltroOrigem(e.target.value)} className={`${campo} w-auto`} aria-label="Filtrar por origem">
                <option value="">Todas as origens</option>
                <option value="seed_1000">Arquivo de conversas</option>
                <option value="aprovada_admin">Aprovadas no admin</option>
              </select>
              <button type="submit" className={btnSec}>
                Pesquisar
              </button>
              <button
                type="button"
                className={btnPrim}
                onClick={() => setEdicao({ categoria: "fechamento_ao_vivo", desejo_primitivo: "", pergunta_cliente: "", resposta_camila: "", acao_sugerida: "", ativo: true })}
              >
                Adicionar frase
              </button>
              <button type="button" className={btnSec} onClick={cargaInicial}>
                Carregar 1.000 conversas do arquivo
              </button>
            </form>
            <p className="mt-2 text-xs text-[#1E120D]/60">{kb.length} frases nesta lista.</p>
            {carregando && <p className="mt-4 text-sm text-[#1E120D]/60">Carregando…</p>}
            {!carregando && kb.length === 0 && (
              <p className={`${card} mt-4 text-sm text-[#1E120D]/60`}>
                Nenhuma frase encontrada. Se a base estiver vazia, clique em <strong>Carregar 1.000 conversas do arquivo</strong>.
              </p>
            )}
            <ul className="mt-3 space-y-3">
              {kb.map((k) => (
                <li key={k.id} className={`${card} ${k.ativo ? "" : "opacity-60"}`}>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#1E120D]/60">
                    <span className="rounded-full bg-[#C21A35]/[0.08] px-2 py-0.5 font-bold text-[#1E120D]">{nomeCategoria(k.categoria)}</span>
                    <span className={`rounded-full px-2 py-0.5 font-bold ${k.origem === "aprovada_admin" ? "bg-[#1E120D]/[0.05] text-[#1E120D]" : "bg-[#1E120D]/[0.04] text-[#1E120D]/70"}`}>
                      {k.origem === "aprovada_admin" ? "Aprovada no admin" : "Arquivo"}
                    </span>
                    {k.desejo_primitivo && <span>{k.desejo_primitivo}</span>}
                    <span>· usada {k.usos}×</span>
                    {!k.ativo && <span className="font-bold text-[#C21A35]">· desativada</span>}
                  </div>
                  <p className="mt-2 text-sm">
                    <strong>Cliente:</strong> {k.pergunta_cliente}
                  </p>
                  <p className="mt-1 text-sm text-[#1E120D]/80">
                    <strong className="text-[#1E120D]">Camila:</strong> {k.resposta_camila}
                  </p>
                  {k.acao_sugerida && <p className="mt-1 break-all text-xs text-[#1E120D]/60">Botões: {k.acao_sugerida}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" className={btnSec} onClick={() => setEdicao({ ...k, acao_sugerida: k.acao_sugerida ?? "" })}>
                      Editar
                    </button>
                    <button type="button" className={btnSec} onClick={() => alternarAtivo(k)}>
                      {k.ativo ? "Desativar" : "Ativar"}
                    </button>
                    <button type="button" className={`${btnSec} text-[#C21A35]`} onClick={() => excluir(k)}>
                      Excluir
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {aba === "insights" && (
          <section className="mt-4 grid gap-4 lg:grid-cols-3">
            {!insights && <p className="text-sm text-[#1E120D]/60">Carregando…</p>}
            {insights && (
              <>
                <div className={card}>
                  <h2 className="text-base font-black">Perguntas mais frequentes</h2>
                  {insights.perguntas.length === 0 && <p className="mt-2 text-sm text-[#1E120D]/60">Ainda sem conversas.</p>}
                  <ol className="mt-3 space-y-2 text-sm">
                    {insights.perguntas.map((p, i) => (
                      <li key={i} className="flex justify-between gap-3">
                        <span>{p.texto}</span>
                        <strong className="shrink-0">{p.n}×</strong>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className={card}>
                  <h2 className="text-base font-black">Categorias mais procuradas</h2>
                  {insights.categorias.length === 0 && <p className="mt-2 text-sm text-[#1E120D]/60">Ainda sem conversas.</p>}
                  <ol className="mt-3 space-y-2 text-sm">
                    {insights.categorias.map((c) => (
                      <li key={c.categoria} className="flex justify-between gap-3">
                        <span>{nomeCategoria(c.categoria)}</span>
                        <strong className="shrink-0">{c.n}</strong>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className={card}>
                  <h2 className="text-base font-black">Gatilhos que mais viraram conversa</h2>
                  {insights.gatilhos.length === 0 && <p className="mt-2 text-sm text-[#1E120D]/60">Nenhum gatilho respondido ainda.</p>}
                  <ol className="mt-3 space-y-2 text-sm">
                    {insights.gatilhos.map((g) => (
                      <li key={g.gatilho} className="flex justify-between gap-3">
                        <span>{nomeGatilho(g.gatilho)}</span>
                        <strong className="shrink-0">
                          {g.sessoes} {g.sessoes === 1 ? "sessão" : "sessões"}
                        </strong>
                      </li>
                    ))}
                  </ol>
                </div>
              </>
            )}
          </section>
        )}
      </div>

      {edicao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(20,10,8,.55)] p-4" role="dialog" aria-modal="true" aria-label="Editar frase da Camila">
          <form onSubmit={salvarEdicao} className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-[#FFFDF9] p-5 shadow-xl">
            <h2 className="text-lg font-black">{edicao.conversa_id ? "Aprovar e enviar para a base" : edicao.id ? "Editar frase" : "Nova frase"}</h2>
            <label className="mt-4 block text-sm font-semibold" htmlFor="ag-pergunta">
              Pergunta do cliente
            </label>
            <textarea id="ag-pergunta" rows={2} value={edicao.pergunta_cliente} onChange={(e) => setEdicao({ ...edicao, pergunta_cliente: e.target.value })} className={`${campo} mt-1`} required />
            <label className="mt-3 block text-sm font-semibold" htmlFor="ag-resposta">
              Resposta ideal da Camila
            </label>
            <textarea id="ag-resposta" rows={4} value={edicao.resposta_camila} onChange={(e) => setEdicao({ ...edicao, resposta_camila: e.target.value })} className={`${campo} mt-1`} placeholder="1 a 3 frases curtas, tom leve, sem prometer o que a loja não tem." required />
            <p className="mt-1 text-xs text-[#1E120D]/60">Para quebrar em 2 balões, separe as partes com ||</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold" htmlFor="ag-cat">
                  Categoria
                </label>
                <select id="ag-cat" value={edicao.categoria} onChange={(e) => setEdicao({ ...edicao, categoria: e.target.value })} className={`${campo} mt-1`}>
                  {CATEGORIAS.map(([k, rotulo]) => (
                    <option key={k} value={k}>
                      {rotulo}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold" htmlFor="ag-desejo">
                  Desejo primitivo
                </label>
                <input id="ag-desejo" list="ag-desejos" value={edicao.desejo_primitivo} onChange={(e) => setEdicao({ ...edicao, desejo_primitivo: e.target.value })} className={`${campo} mt-1`} placeholder="Ex.: Atração + Status" />
                <datalist id="ag-desejos">
                  {DESEJOS.map((d) => (
                    <option key={d} value={d} />
                  ))}
                </datalist>
              </div>
            </div>
            <label className="mt-3 block text-sm font-semibold" htmlFor="ag-acao">
              Ação sugerida (opcional)
            </label>
            <input id="ag-acao" list="ag-acoes" value={edicao.acao_sugerida} onChange={(e) => setEdicao({ ...edicao, acao_sugerida: e.target.value })} className={`${campo} mt-1`} placeholder="Ex.: carrinho:kit-presente|endereco" />
            <datalist id="ag-acoes">
              {ACOES_EXEMPLO.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
            <p className="mt-1 text-xs text-[#1E120D]/60">
              Vira botão no chat. <strong>carrinho:id-do-kit</strong> adiciona ao carrinho, <strong>endereco</strong> abre o formulário de CEP, <strong>checkout</strong> leva ao pagamento. Separe vários com |
            </p>
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={edicao.ativo} onChange={(e) => setEdicao({ ...edicao, ativo: e.target.checked })} />
              Frase ativa (a Camila pode usar)
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className={btnSec} onClick={() => setEdicao(null)}>
                Cancelar
              </button>
              <button type="submit" className={btnPrim} disabled={salvando}>
                {salvando ? "Salvando…" : "Salvar na base"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
