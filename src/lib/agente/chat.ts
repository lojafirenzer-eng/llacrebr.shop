// Cérebro da Camila (assistente virtual da Lacrê). POST /api/chat-conversao
// Modo padrão, sem chave de IA: motor interno de correspondência sobre a base viva (Supabase agente_kb,
// com plano B no arquivo src/data/lacre_agente_1000_conversas.json). Cada troca é salva em chat_conversas.
// Opcional: com GEMINI_API_KEY, o Gemini escreve a resposta usando as frases mais parecidas como exemplo.
// @ts-expect-error plain browser module without type declarations
import { findKit, isSellableKit } from "../../../public/cart/cart-core.js";
import { carregarKbAtiva, KB_LOCAL, registrarUso, salvarConversa, type KbItem } from "./store";

export type Mensagem = { autor: "cliente" | "camila"; texto: string };
export type PedidoChat = { mensagem: string; historico?: Mensagem[]; paginaAtual?: string; gatilhoAtivo?: string | null; sessionId?: string };
export type Acao =
  | { tipo: "carrinho"; id: string; rotulo: string; preco: number }
  | { tipo: "checkout"; rotulo: string }
  | { tipo: "endereco"; rotulo: string }
  | { tipo: "abrir_carrinho"; rotulo: string };
export type RespostaChat = { respostas: string[]; fonte: "base" | "gemini" | "acolhimento"; score: number; categoria?: string; acao?: string | null; acoes?: Acao[] };

const brl = (n: number) => `R$ ${n.toFixed(2).replace(".", ",")}`;

/**
 * Transforma a ação da base em botões do chat. Formatos (separados por "|"):
 *   carrinho:<id do kit>  (ex.: carrinho:kit-trio-favoritos, carrinho:lacre-rubi, carrinho:leve2:leite.70)
 *   checkout · endereco · abrir_carrinho
 * Ids que não existem no carrinho são ignorados, então uma ação errada na base nunca vira botão quebrado.
 */
export function resolverAcoes(acao: string | null | undefined): Acao[] {
  if (!acao) return [];
  const out: Acao[] = [];
  for (const parte of acao.split("|").map((x) => x.trim()).filter(Boolean).slice(0, 4)) {
    if (parte.startsWith("carrinho:")) {
      const kit = findKit(parte.slice(9)) as { id: string; title: string; price: number } | null;
      if (kit && isSellableKit(kit)) out.push({ tipo: "carrinho", id: kit.id, rotulo: `Adicionar ${kit.title.replace(/^Leve \d+ · /, "")} (${brl(kit.price)})`, preco: kit.price });
    } else if (parte === "checkout") out.push({ tipo: "checkout", rotulo: "Ir para o pagamento" });
    else if (parte === "endereco") out.push({ tipo: "endereco", rotulo: "Preencher endereço aqui" });
    else if (parte === "abrir_carrinho") out.push({ tipo: "abrir_carrinho", rotulo: "Abrir meu carrinho" });
  }
  return out;
}

// Nota mínima (0 a 100) para usar a resposta da base. Abaixo disso a Camila acolhe e a conversa vai para revisão.
export const SCORE_MINIMO = 45;
export const RESPOSTA_ACOLHIMENTO =
  "Boa pergunta! Pra te passar isso certinho, me manda um e-mail em vendas@lacrebr.shop || ou me diz se sua dúvida é sobre sabor, entrega ou pagamento que já te ajudo aqui 😊";
const RESPOSTA_SAUDACAO = "Oi! Que bom te ver por aqui 😊 Você tá escolhendo sabor, pensando num presente ou com dúvida de entrega?";

export const GEMINI_MODEL_PADRAO = "gemini-2.5-flash";
export const GEMINI_TIMEOUT_MS = 9000;

const STOP = new Set(
  "a o as os um uma uns umas de da do das dos e é em no na nos nas pra para por com sem que se me te eu voce você vocês voces ele ela isso esse essa este esta ai aí lá la tem ter tá ta to tô ou mais muito mas meu minha seu sua qual quais como quando onde porque por quê pq já ja so só bem vai vou ser foi era são sao sim não nao oi olá ola boa bom dia tarde noite tudo moça moca camila obrigado obrigada".split(" "),
);
const PALAVRAS_SAUDACAO = new Set("oi oii oie ola bom boa dia tarde noite tudo bem td e ai eai hey opa camila moca".split(" "));
const ehSaudacao = (msg: string) => {
  const p = normalizar(msg).split(" ").filter(Boolean);
  return p.length > 0 && p.length <= 5 && p.every((w) => PALAVRAS_SAUDACAO.has(w));
};

// Palavras que puxam a categoria certa mesmo quando o cliente escreve diferente da base.
const PISTAS: Record<string, string[]> = {
  sabor_primeira_compra: ["sabor", "recomenda", "indica", "primeira", "provar", "escolher", "doce", "leite", "branco", "rubi", "limao", "cacau", "zero", "kit", "quizz"],
  presente_surpresa: ["presente", "presentear", "namorad", "mae", "pai", "aniversario", "surpresa", "surpreender", "embalagem", "amig", "esposa", "marido"],
  confianca_seguranca: ["confiavel", "golpe", "seguro", "segura", "medo", "confiar", "suporte", "email", "dados", "robo", "pessoa", "humano", "atendente", "parcel", "cartao"],
  comparacao_diferencial: ["diferenca", "mercado", "comum", "normal", "bombom", "imitac", "parecido"],
  textura_liofilizacao: ["liofiliz", "lacrente", "murcho", "duro", "textura", "geladeira", "guardar", "derret", "calor", "validade"],
  ingredientes_saude: ["calori", "acucar", "gluten", "lactose", "vegan", "conservante", "saudavel", "dieta", "treino", "ingrediente", "alergi"],
  preco_objecoes: ["caro", "preco", "cupom", "desconto", "valor", "barato", "promoc", "taxa", "economiz"],
  frete_rastreamento: ["frete", "prazo", "chega", "demora", "entreg", "rastre", "codigo", "correios", "sedex", "endereco", "postad"],
  prova_social: ["pessoal", "gosta", "vendido", "avaliac", "nota", "clientes", "familia", "sucesso"],
  abandono_fechamento: ["depois", "pix", "pagar", "carrinho", "finalizar", "fechar", "cpf", "olhada", "concluir"],
};

export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9%\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokens(texto: string): string[] {
  return normalizar(texto)
    .split(" ")
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map((t) => (t.length > 4 && t.endsWith("s") ? t.slice(0, -1) : t));
}

function categoriaProvavel(tk: string[]): string | null {
  let melhor: string | null = null;
  let pontos = 0;
  for (const [cat, pistas] of Object.entries(PISTAS)) {
    const p = tk.filter((t) => pistas.some((x) => t.startsWith(x))).length;
    if (p > pontos) {
      pontos = p;
      melhor = cat;
    }
  }
  return melhor;
}

function categoriaDoGatilho(g?: string | null): string | null {
  switch (g) {
    case "abandono_carrinho":
    case "pix_pendente":
      return "abandono_fechamento";
    case "saida_checkout":
      return "confianca_seguranca";
    case "indecisao_sabores":
    case "inatividade":
    case "saida_rapida":
      return "sabor_primeira_compra";
    case "rolagem_profunda":
    case "retorno_aba":
      return "prova_social";
    default:
      return null;
  }
}

const parecida = (a: string, b: string) => a === b || (a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5));

/**
 * Nota de 0 a 100: quanto da mensagem a pergunta da base explica (cobertura) e quanto da pergunta
 * aparece na mensagem (precisão). Palavra igual vale 1; parecida (mesmo radical) vale 0,6. Categoria certa soma 8.
 */
export function pontuar(msgTk: string[], perguntaTk: string[], mesmaCategoria: boolean): number {
  if (!msgTk.length || !perguntaTk.length) return 0;
  const valor = (t: string, alvo: string[]) => (alvo.includes(t) ? 1 : alvo.some((a) => parecida(t, a)) ? 0.6 : 0);
  const cobertura = msgTk.reduce((s, t) => s + valor(t, perguntaTk), 0) / msgTk.length;
  const precisao = perguntaTk.reduce((s, t) => s + valor(t, msgTk), 0) / perguntaTk.length;
  if (cobertura === 0) return 0;
  return Math.min(100, Math.round((55 * cobertura + 45 * precisao + (mesmaCategoria ? 8 : 0)) * 100) / 100);
}

export function melhoresCorrespondencias(mensagem: string, kb: KbItem[], quantas = 7, gatilho?: string | null): { item: KbItem; score: number }[] {
  const tk = [...new Set(tokens(mensagem))];
  const cat = categoriaProvavel(tk) ?? categoriaDoGatilho(gatilho);
  return kb
    .map((item) => ({ item, score: pontuar(tk, [...new Set(tokens(item.pergunta_cliente))], !!cat && item.categoria === cat) }))
    .sort((a, b) => b.score - a.score || b.item.usos - a.item.usos)
    .slice(0, quantas);
}

/** Quebra respostas maiores em até 2 balões, como alguém digitando no WhatsApp. */
export function quebrar(texto: string): string[] {
  const limpo = texto.replace(/\s+/g, " ").trim();
  if (limpo.includes("||")) return limpo.split("||").map((s) => s.trim()).filter(Boolean).slice(0, 2);
  if (limpo.length <= 150) return [limpo];
  const frases = limpo.match(/[^.!?]+[.!?]+["')]*\s*|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [limpo];
  if (frases.length < 2) return [limpo];
  let corte = 1;
  let soma = frases[0]!.length;
  while (corte < frases.length - 1 && soma < limpo.length / 2) soma += frases[corte++]!.length;
  return [frases.slice(0, corte).join(" "), frases.slice(corte).join(" ")];
}

/** Motor interno: escolhe a melhor frase da base ou acolhe quando nada bate o suficiente. */
export function responderPelaBase(mensagem: string, kb: KbItem[], gatilho?: string | null): RespostaChat & { kbId: string | null } {
  if (ehSaudacao(mensagem)) return { respostas: [RESPOSTA_SAUDACAO], fonte: "base", score: 100, kbId: null };
  const [top] = melhoresCorrespondencias(mensagem, kb, 1, gatilho);
  if (!top || top.score < SCORE_MINIMO) {
    return { respostas: quebrar(RESPOSTA_ACOLHIMENTO), fonte: "acolhimento", score: top?.score ?? 0, kbId: null };
  }
  return { respostas: quebrar(top.item.resposta_camila), fonte: "base", score: top.score, categoria: top.item.categoria, kbId: top.item.id, acao: top.item.acao_sugerida };
}

export function montarSystemInstruction(exemplos: KbItem[], paginaAtual?: string, gatilho?: string | null): string {
  const exs = exemplos.map((c) => `Cliente: ${c.pergunta_cliente}\nCamila: ${c.resposta_camila}\n(desejo: ${c.desejo_primitivo})`).join("\n\n");
  return `Você é a Camila, da equipe Lacrê (lacrebr.shop), no chat da loja. Fala como uma pessoa brasileira de verdade: leve, acolhedora, consultiva, direta. Nada de frases de robô ("Como posso ajudar hoje?", menus, "Digite 1").

TRANSPARÊNCIA: você é a assistente virtual da Lacrê. Se perguntarem se é robô, IA ou pessoa, diga com leveza que é a assistente virtual e que a equipe humana atende em vendas@lacrebr.shop. Nunca diga que é humana.

FORMATO: 1 a 3 frases curtas, português do Brasil natural, no máximo 1 emoji sutil. Se precisar de mais de uma ideia, separe em 2 balões com "||". Termine guiando para uma escolha simples (um sabor, um kit, o /quizz ou o checkout), sem pressão.

MENTALIDADE (8 desejos primitivos): principais Atração e Status; apoio: Proteger quem ama, Livre do medo e da dor, Vida confortável, Aprovação social, Comida e bebida, Vida e saúde.

FATOS DA LOJA (use só estes; se não souber, diga que confirma com a equipe em vendas@lacrebr.shop):
- Morango inteiro liofilizado coberto de chocolate. Pacote de 250 g por R$ 35,89. Mesmo preço no Pix e no cartão (até 5x).
- 7 sabores: Ao Leite, Branco, Rubi, Limão Siciliano, 70% Cacau, Preto Zero Açúcar & Vegano, Branco Zero Açúcar & Vegano.
- Kits: 2 pacotes R$ 68,19 (5%), 3 pacotes R$ 96,90 (10%), Leve 5 R$ 152,53 (15%), Degustação 7 sabores R$ 200,98 (20%). Prontos: Dupla Clássica, Dupla Frutada, Trio Favoritos, Trio Intenso & Zero, Kit Presente.
- Frete: Correios Grátis para todo o Brasil em qualquer pedido (11 a 14 dias úteis); SEDEX R$ 25,45 (9 a 12) e Expresso R$ 27,36 (6 a 8). Despacho em até 24 h úteis.
- Código de rastreio por e-mail quando o pedido é postado; consulta em /rastreio. Arrependimento: 7 dias após receber. Suporte: vendas@lacrebr.shop.

PEDIDO: você pode montar o pedido pelos botões do chat (adicionar kit ao carrinho, preencher o endereço pelo CEP e levar ao pagamento). O pagamento, CPF e dados do cartão são preenchidos pelo cliente no checkout, nunca no chat.

PROIBIDO: inventar códigos de rastreio, prazos, estoque, números de vendas, avaliações, cupons ou promoções. Não peça CPF ou cartão no chat.

CONTEXTO: página ${paginaAtual || "/"}${gatilho ? `, conversa iniciada pelo gatilho ${gatilho}` : ""}.

EXEMPLOS DA BASE LACRÊ (siga este estilo):
${exs}`;
}

function limparHistorico(h: unknown): Mensagem[] {
  if (!Array.isArray(h)) return [];
  return h
    .filter((m): m is Mensagem => !!m && (m.autor === "cliente" || m.autor === "camila") && typeof m.texto === "string")
    .slice(-8)
    .map((m) => ({ autor: m.autor, texto: m.texto.slice(0, 500) }));
}

async function perguntarGemini(chave: string, pedido: PedidoChat, historico: Mensagem[], exemplos: KbItem[]): Promise<string | null> {
  const modelo = (process.env["GEMINI_MODEL"] || GEMINI_MODEL_PADRAO).trim();
  const contents = [
    ...historico.map((m) => ({ role: m.autor === "cliente" ? "user" : "model", parts: [{ text: m.texto }] })),
    { role: "user", parts: [{ text: pedido.mensagem }] },
  ];
  while (contents.length && contents[0]!.role !== "user") contents.shift();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), GEMINI_TIMEOUT_MS);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", "x-goog-api-key": chave },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: montarSystemInstruction(exemplos, pedido.paginaAtual, pedido.gatilhoAtivo) }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 300, thinkingConfig: { thinkingBudget: 0 } },
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as any;
    const texto = (data?.candidates?.[0]?.content?.parts ?? []).map((p: any) => (typeof p?.text === "string" ? p.text : "")).join("").trim();
    return texto || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function responder(pedido: PedidoChat): Promise<RespostaChat & { kbId: string | null }> {
  let kb: KbItem[];
  try {
    kb = (await carregarKbAtiva()).itens;
  } catch {
    kb = KB_LOCAL;
  }
  const pelaBase = responderPelaBase(pedido.mensagem, kb, pedido.gatilhoAtivo);
  const chave = (typeof process !== "undefined" ? process.env["GEMINI_API_KEY"] : "")?.trim();
  if (chave) {
    const exemplos = melhoresCorrespondencias(pedido.mensagem, kb, 7, pedido.gatilhoAtivo).map((x) => x.item);
    const texto = await perguntarGemini(chave, pedido, limparHistorico(pedido.historico), exemplos);
    if (texto) return { respostas: quebrar(texto), fonte: "gemini", score: pelaBase.score, kbId: pelaBase.kbId, acao: pelaBase.acao ?? null };
  }
  return pelaBase;
}

// Limite simples por IP (protege contra abuso): 40 mensagens a cada 10 minutos.
const janela = new Map<string, { inicio: number; n: number }>();
function permitido(ip: string, agora = Date.now()): boolean {
  const j = janela.get(ip);
  if (!j || agora - j.inicio > 10 * 60_000) {
    janela.set(ip, { inicio: agora, n: 1 });
    if (janela.size > 5000) janela.clear();
    return true;
  }
  j.n += 1;
  return j.n <= 40;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

export async function handleChatConversao(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as Partial<PedidoChat> | null;
  const mensagem = typeof body?.mensagem === "string" ? body.mensagem.trim().slice(0, 600) : "";
  if (!mensagem) return json({ error: "Mensagem vazia." }, 400);
  const ip = ((request.headers.get("x-forwarded-for") || request.headers.get("cf-connecting-ip") || "").split(",")[0] || "anon").trim();
  if (!permitido(ip)) return json({ respostas: ["Recebi bastante mensagem agora 😅 Me dá um minutinho, ou escreve pra vendas@lacrebr.shop."], fonte: "acolhimento", score: 0 });
  const pagina = typeof body?.paginaAtual === "string" ? body.paginaAtual.slice(0, 120) : "/";
  const gatilho = typeof body?.gatilhoAtivo === "string" ? body.gatilhoAtivo.slice(0, 40) : null;
  const sessionId = typeof body?.sessionId === "string" && /^[A-Za-z0-9_-]{6,64}$/.test(body.sessionId) ? body.sessionId : `anon-${Date.now().toString(36)}`;

  const r = await responder({ mensagem, historico: body?.historico as Mensagem[], paginaAtual: pagina, gatilhoAtivo: gatilho, sessionId });
  await Promise.all([
    r.kbId && r.fonte !== "acolhimento" ? registrarUso(r.kbId) : Promise.resolve(),
    salvarConversa({
      session_id: sessionId,
      pagina_atual: pagina,
      gatilho_ativo: gatilho,
      mensagem_cliente: mensagem,
      resposta_camila: r.respostas.join("\n"),
      acao_exibida: r.acao ?? null,
      kb_id_usado: r.kbId,
      score_confianca: Math.max(0, Math.min(100, r.score)),
    }),
  ]);
  const { kbId: _kb, acao, ...publico } = r;
  return json({ ...publico, acoes: resolverAcoes(acao) });
}
