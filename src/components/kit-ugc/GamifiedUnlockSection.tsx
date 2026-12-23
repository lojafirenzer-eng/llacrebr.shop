import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, Copy, Download, Printer, RotateCcw, ShoppingBag } from "lucide-react";
import { ProductImage } from "@/components/store/ProductImage";
import {
  ALL_COLLECTION_PRODUCTS,
  KIT_CONFIG,
  buildPlaybookTextDocument,
  resolvePromptText,
  type KitPromptItem,
  type UnlockGoalOption,
} from "@/lib/kit-ugc-config";
import { formatBRL } from "@/lib/cart";

const UNLOCK_STORAGE_KEY = "lacre-kit-ugc-unlock-v1";

type SavedUnlockState = {
  unlocked: boolean;
  productId: string;
  goalId: UnlockGoalOption["id"];
  name: string;
  email: string;
  whatsapp: string;
};

type PromptBeatFilter = "Todos (18)" | KitPromptItem["beat"];

const PROMPT_FILTERS: PromptBeatFilter[] = [
  "Todos (18)",
  "Gancho (0–4s)",
  "Mostra (4–7s)",
  "Volta (7–10s)",
  "Produção & Luz",
];

export function GamifiedUnlockSection({
  selectedProductId,
  onSelectProductId,
  onAddProductToCart,
}: {
  selectedProductId: string;
  onSelectProductId: (productId: string) => void;
  onAddProductToCart: (cartId: string, productName: string) => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [goalId, setGoalId] = useState<UnlockGoalOption["id"]>("afiliado");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  const [promptFilter, setPromptFilter] = useState<PromptBeatFilter>("Todos (18)");
  const [copiedPromptId, setCopiedPromptId] = useState<string | null>(null);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(UNLOCK_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SavedUnlockState>;
      if (parsed.unlocked) {
        setUnlocked(true);
        if (parsed.productId) onSelectProductId(parsed.productId);
        if (
          parsed.goalId === "afiliado" ||
          parsed.goalId === "anuncios" ||
          parsed.goalId === "organico"
        ) {
          setGoalId(parsed.goalId);
        }
        if (typeof parsed.name === "string") setName(parsed.name);
        if (typeof parsed.email === "string") setEmail(parsed.email);
        if (typeof parsed.whatsapp === "string") setWhatsapp(parsed.whatsapp);
      }
    } catch {
      /* ignore blocked storage */
    }
  }, [onSelectProductId]);

  const selectedProduct = useMemo(
    () =>
      ALL_COLLECTION_PRODUCTS.find((p) => p.id === selectedProductId) ??
      KIT_CONFIG.heroProduct,
    [selectedProductId],
  );

  const defaultGoal: UnlockGoalOption = {
    id: "afiliado",
    label: "Vender como criador ou afiliado",
    description:
      "Ganchos de descoberta e recomendação orgânica para gerar comissões todos os dias.",
    ctaStyle: "Indicação natural estilo 'dica de amiga' com link direto para a loja.",
  };

  const selectedGoal = useMemo<UnlockGoalOption>(
    () =>
      KIT_CONFIG.unlockGoals.find((g) => g.id === goalId) ??
      KIT_CONFIG.unlockGoals[0] ??
      defaultGoal,
    [goalId],
  );

  const filteredPrompts = useMemo(() => {
    if (promptFilter === "Todos (18)") return KIT_CONFIG.prompts;
    return KIT_CONFIG.prompts.filter((p) => p.beat === promptFilter);
  }, [promptFilter]);

  const persistUnlock = (next: SavedUnlockState) => {
    try {
      localStorage.setItem(UNLOCK_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore quota/privacy errors */
    }
  };

  const handleUnlockSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    if (cleanName.length < 2) {
      setFormError("Informe seu nome para personalizar o Playbook.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setFormError("Digite um e-mail válido para liberar o download do kit.");
      return;
    }
    setFormError(null);
    setUnlocked(true);
    persistUnlock({
      unlocked: true,
      productId: selectedProduct.id,
      goalId: selectedGoal.id,
      name: cleanName,
      email: cleanEmail,
      whatsapp: whatsapp.trim(),
    });
  };

  const handleCopyPrompt = async (prompt: KitPromptItem) => {
    const resolved = resolvePromptText(
      prompt.template,
      selectedProduct.shortName,
      selectedGoal.label,
    );
    try {
      await navigator.clipboard.writeText(resolved);
      setCopiedPromptId(prompt.id);
      setTimeout(() => {
        setCopiedPromptId((curr) => (curr === prompt.id ? null : curr));
      }, 2200);
    } catch {
      setCopiedPromptId(prompt.id);
      setTimeout(() => setCopiedPromptId(null), 1800);
    }
  };

  const handleDownloadPlaybook = () => {
    const content = buildPlaybookTextDocument({
      userName: name.trim() || "Criador(a) Lacrê",
      productName: selectedProduct.name,
      goalLabel: selectedGoal.label,
    });
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `playbook-kit-ugc-lacre-${selectedProduct.id}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setDownloadNotice("Playbook completo baixado no seu dispositivo.");
    setTimeout(() => setDownloadNotice(null), 3500);
  };

  const handlePrintPdf = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  const handleResetSelection = () => {
    setUnlocked(false);
    setStep(1);
    try {
      localStorage.removeItem(UNLOCK_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  };

  const progressPct = unlocked ? 100 : step === 1 ? 33 : step === 2 ? 66 : 92;

  return (
    <section
      id="unlock"
      aria-labelledby="unlock-heading"
      className="scroll-mt-20 border-t border-[#1B3B2B]/12 bg-[#FBF9F5] py-16 md:py-20"
    >
      <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-bold tracking-[0.06em] text-[#C9A86A]">
            Acesso imediato · 100% gratuito
          </p>
          <h2
            id="unlock-heading"
            className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.025em] text-[#1B3B2B] sm:text-3xl md:text-[2.15rem]"
            style={{ textWrap: "balance" }}
          >
            {unlocked ? (
              <>
                Seu{" "}
                <em className="font-['Lora',Georgia,serif] font-bold italic text-[#C9A86A]">
                  Kit UGC com IA · Lacrê
                </em>{" "}
                está liberado.
              </>
            ) : (
              <>
                Desbloqueie o Playbook em{" "}
                <em className="font-['Lora',Georgia,serif] font-bold italic text-[#C9A86A]">
                  3 passos rápidos
                </em>
                .
              </>
            )}
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#1B3B2B]/70">
            {unlocked
              ? `Todos os 18 prompts abaixo foram adaptados automaticamente para ${selectedProduct.shortName} com foco em "${selectedGoal.label}". Copie com um clique ou baixe o playbook completo.`
              : "Personalizamos os 18 prompts copia-e-cola para o produto Lacrê que você escolher agora — zero custo, sem cartão e pronto para usar em menos de 10 minutos."}
          </p>
        </div>

        {/* Container principal de elevação única */}
        <div className="mt-8 overflow-hidden rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] shadow-[0_8px_24px_rgb(27_59_43_/_0.05)]">
          {/* Barra superior de progresso gamificado */}
          <div className="border-b border-[#1B3B2B]/12 bg-[#FBF9F5]/70 px-5 py-4 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
              <div className="flex items-center gap-4 text-[#1B3B2B]/70 tabular-nums">
                <span className={step === 1 && !unlocked ? "font-bold text-[#C9A86A]" : "text-[#1B3B2B]"}>
                  1. Produto foco
                </span>
                <span aria-hidden="true">·</span>
                <span className={step === 2 && !unlocked ? "font-bold text-[#C9A86A]" : step > 2 || unlocked ? "text-[#1B3B2B]" : ""}>
                  2. Objetivo do vídeo
                </span>
                <span aria-hidden="true">·</span>
                <span className={step === 3 && !unlocked ? "font-bold text-[#C9A86A]" : unlocked ? "text-[#C9A86A]" : ""}>
                  3. Liberar Playbook
                </span>
              </div>
              <span className="font-bold text-[#1B3B2B] tabular-nums">
                {unlocked ? "100% liberado" : `Passo ${step} de 3 · ${progressPct}%`}
              </span>
            </div>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#1B3B2B]/[0.04]">
              <div
                className="h-full rounded-full bg-[#C9A86A] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {!unlocked ? (
            <div className="p-5 sm:p-8">
              {/* PASSO 1: Escolher o produto foco */}
              {step === 1 && (
                <div>
                  <h3 className="text-lg font-extrabold text-[#1B3B2B] sm:text-xl">
                    Passo 1 — Qual peça da coleção você quer transformar em vídeo primeiro?
                  </h3>
                  <p className="mt-1 text-sm text-[#1B3B2B]/70">
                    Os prompts de luz, gancho e fechamento serão adaptados exatamente para a peça
                    escolhida.
                  </p>

                  <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {ALL_COLLECTION_PRODUCTS.map((product) => {
                      const active = selectedProduct.id === product.id;
                      return (
                        <button
                          key={product.id}
                          type="button"
                          onClick={() => onSelectProductId(product.id)}
                          className={`flex items-center gap-3.5 rounded-2xl border p-3.5 text-left transition-colors ${
                            active
                              ? "border-[#C9A86A] bg-[#1B3B2B]/[0.04]"
                              : "border-[#1B3B2B]/12 bg-[#FBF9F5] hover:border-[#C9A86A]/40"
                          }`}
                        >
                          <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-[#FBF9F5]">
                            <ProductImage
                              src={product.image}
                              alt={product.alt}
                              fallbackTitle={product.shortName}
                              width={96}
                              height={96}
                              className="size-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-[#1B3B2B]">
                              {product.shortName}
                            </p>
                            <p className="mt-0.5 text-xs text-[#1B3B2B]/70 tabular-nums">
                              {formatBRL(product.price)}
                              {product.freeShippingEligible ? " · Frete Grátis" : ""}
                            </p>
                            <p className="mt-1 truncate text-[11px] font-medium text-[#1B3B2B]/60">
                              {product.desireAnchor}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-7 flex flex-col items-stretch justify-between gap-3 border-t border-[#1B3B2B]/12 pt-6 sm:flex-row sm:items-center">
                    <p className="text-xs text-[#1B3B2B]/70">
                      Selecionado:{" "}
                      <strong className="font-semibold text-[#1B3B2B]">
                        {selectedProduct.name}
                      </strong>
                    </p>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-full bg-[#1B3B2B] px-7 text-sm font-bold text-[#FBF9F5] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70"
                    >
                      Continuar para o Passo 2
                    </button>
                  </div>
                </div>
              )}

              {/* PASSO 2: Escolher objetivo */}
              {step === 2 && (
                <div>
                  <h3 className="text-lg font-extrabold text-[#1B3B2B] sm:text-xl">
                    Passo 2 — Qual é o objetivo do seu vídeo com {selectedProduct.shortName}?
                  </h3>
                  <p className="mt-1 text-sm text-[#1B3B2B]/70">
                    Ajustamos o tom das 2 linhas de abertura e o fechamento CTA para o seu formato
                    de venda.
                  </p>

                  <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
                    {KIT_CONFIG.unlockGoals.map((goal) => {
                      const active = goalId === goal.id;
                      return (
                        <button
                          key={goal.id}
                          type="button"
                          onClick={() => setGoalId(goal.id)}
                          className={`flex flex-col rounded-2xl border p-5 text-left transition-colors ${
                            active
                              ? "border-[#C9A86A] bg-[#1B3B2B]/[0.04]"
                              : "border-[#1B3B2B]/12 bg-[#FBF9F5] hover:border-[#C9A86A]/40"
                          }`}
                        >
                          <p className="text-base font-extrabold text-[#1B3B2B]">{goal.label}</p>
                          <p className="mt-2 text-sm leading-relaxed text-[#1B3B2B]/70">
                            {goal.description}
                          </p>
                          <p className="mt-auto pt-4 text-xs font-medium text-[#1B3B2B]/60">
                            {goal.ctaStyle}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-7 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-[#1B3B2B]/12 pt-6 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-full border border-[#1B3B2B]/12 bg-[#FBF9F5] px-5 text-sm font-semibold text-[#1B3B2B] transition-colors hover:bg-[#FBF9F5]"
                    >
                      Voltar ao Passo 1
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-full bg-[#1B3B2B] px-7 text-sm font-bold text-[#FBF9F5] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70"
                    >
                      Ir para o passo final
                    </button>
                  </div>
                </div>
              )}

              {/* PASSO 3: Liberação imediata */}
              {step === 3 && (
                <form onSubmit={handleUnlockSubmit} noValidate>
                  <h3 className="text-lg font-extrabold text-[#1B3B2B] sm:text-xl">
                    Passo 3 — Libere agora seu Playbook + 18 prompts prontos
                  </h3>
                  <p className="mt-1 text-sm text-[#1B3B2B]/70">
                    Preencha seu nome e e-mail para desbloquear na hora o cofre interativo e baixar
                    o guia completo para{" "}
                    <strong className="font-semibold text-[#1B3B2B]">
                      {selectedProduct.shortName}
                    </strong>
                    .
                  </p>

                  <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label
                        htmlFor="ugc-unlock-name"
                        className="mb-1.5 block text-xs font-bold text-[#1B3B2B]"
                      >
                        Seu nome
                      </label>
                      <input
                        id="ugc-unlock-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ex.: Marina Costa"
                        className="co-input"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ugc-unlock-email"
                        className="mb-1.5 block text-xs font-bold text-[#1B3B2B]"
                      >
                        Seu melhor e-mail
                      </label>
                      <input
                        id="ugc-unlock-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="voce@exemplo.com"
                        className="co-input"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="ugc-unlock-whatsapp"
                        className="mb-1.5 block text-xs font-bold text-[#1B3B2B]"
                      >
                        WhatsApp (opcional)
                      </label>
                      <input
                        id="ugc-unlock-whatsapp"
                        type="tel"
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        placeholder="(11) 99999-0000"
                        className="co-input"
                      />
                    </div>
                  </div>

                  {formError && (
                    <p
                      role="alert"
                      className="mt-3 text-sm font-semibold text-[#C9A86A]"
                    >
                      {formError}
                    </p>
                  )}

                  <div className="mt-7 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-[#1B3B2B]/12 pt-6 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex h-11 items-center justify-center whitespace-nowrap rounded-full border border-[#1B3B2B]/12 bg-[#FBF9F5] px-5 text-sm font-semibold text-[#1B3B2B] transition-colors hover:bg-[#FBF9F5]"
                    >
                      Voltar ao Passo 2
                    </button>
                    <button
                      type="submit"
                      className="inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full bg-[#1B3B2B] px-8 text-sm font-bold text-[#FBF9F5] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70"
                    >
                      Desbloquear Kit UGC Grátis Agora
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            /* ESTADO DESBLOQUEADO: Cofre interativo dos 18 prompts + Download do Playbook */
            <div className="p-5 sm:p-8">
              <div className="flex flex-col gap-5 border-b border-[#1B3B2B]/12 pb-6 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="text-xs font-bold text-[#C9A86A]">
                    Desbloqueado para {name || "você"} · {selectedProduct.shortName} ·{" "}
                    {selectedGoal.label}
                  </p>
                  <h3 className="mt-1 text-xl font-extrabold text-[#1B3B2B]">
                    Biblioteca dos 18 Prompts Prontos para Copiar
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadPlaybook}
                    className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#1B3B2B] px-5 text-xs font-bold text-[#FBF9F5] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 sm:text-sm"
                  >
                    <Download className="size-4" aria-hidden="true" />
                    Baixar Playbook Completo
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    className="inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#1B3B2B]/20 bg-[#FBF9F5] px-4 text-xs font-bold text-[#1B3B2B] transition-colors hover:border-[#C9A86A] hover:text-[#C9A86A] sm:text-sm"
                  >
                    <Printer className="size-4" aria-hidden="true" />
                    Salvar em PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleResetSelection}
                    className="inline-flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#1B3B2B]/12 bg-[#FBF9F5] px-4 text-xs font-semibold text-[#1B3B2B]/70 transition-colors hover:text-[#1B3B2B]"
                  >
                    <RotateCcw className="size-3.5" aria-hidden="true" />
                    Trocar produto
                  </button>
                </div>
              </div>

              {downloadNotice && (
                <p
                  role="status"
                  className="mt-4 text-sm font-semibold text-[#C9A86A]"
                >
                  {downloadNotice}
                </p>
              )}

              {/* Filtros por etapa do vídeo */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                <div
                  role="tablist"
                  aria-label="Filtrar prompts por etapa do vídeo"
                  className="flex flex-wrap items-center gap-1 rounded-xl bg-[#1B3B2B]/[0.04] p-1"
                >
                  {PROMPT_FILTERS.map((filter) => {
                    const active = promptFilter === filter;
                    return (
                      <button
                        key={filter}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setPromptFilter(filter)}
                        className={`h-9 shrink-0 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                          active
                            ? "bg-[#FBF9F5] text-[#1B3B2B] shadow-xs"
                            : "text-[#1B3B2B]/70 hover:text-[#1B3B2B]"
                        }`}
                      >
                        {filter}
                      </button>
                    );
                  })}
                </div>

                <span className="text-xs font-medium text-[#1B3B2B]/60 tabular-nums">
                  {filteredPrompts.length} prompts prontos exibidos
                </span>
              </div>

              {/* Lista limpa de prompts (whitespace + divisores, sem cards-dentro-de-cards) */}
              <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-6 divide-y divide-[#1B3B2B]/12 md:grid-cols-2 md:divide-y-0">
                {filteredPrompts.map((prompt) => {
                  const text = resolvePromptText(
                    prompt.template,
                    selectedProduct.shortName,
                    selectedGoal.label,
                  );
                  const copied = copiedPromptId === prompt.id;
                  return (
                    <article
                      key={prompt.id}
                      className="flex flex-col border-b border-[#1B3B2B]/12 pb-6 pt-4 md:pt-0"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-[#1B3B2B]/60">
                            {prompt.chapter} · {prompt.beat} · {prompt.desire}
                          </p>
                          <h4 className="mt-1 text-base font-bold text-[#1B3B2B]">
                            {prompt.title}
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyPrompt(prompt)}
                          className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-xs font-bold transition-colors ${
                            copied
                              ? "bg-[#1B3B2B] text-[#FBF9F5]"
                              : "bg-[#FBF9F5] text-[#1B3B2B] hover:bg-[#1B3B2B] hover:text-[#FBF9F5]"
                          }`}
                        >
                          {copied ? (
                            <>
                              <Check className="size-3.5" aria-hidden="true" />
                              Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="size-3.5" aria-hidden="true" />
                              Copiar
                            </>
                          )}
                        </button>
                      </div>
                      <p className="mt-2.5 text-sm leading-relaxed text-[#1B3B2B]/80">
                        {text}
                      </p>
                    </article>
                  );
                })}
              </div>

              {/* Cross-sell natural para gravar com o produto real em mãos */}
              <div className="mt-8 flex flex-col items-start justify-between gap-5 rounded-2xl bg-[#FBF9F5] p-5 sm:flex-row sm:items-center sm:p-6">
                <div className="flex items-center gap-4">
                  <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-[#FBF9F5]">
                    <ProductImage
                      src={selectedProduct.image}
                      alt={selectedProduct.alt}
                      fallbackTitle={selectedProduct.shortName}
                      width={96}
                      height={96}
                      className="size-full object-cover"
                    />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#C9A86A]">
                      Quer gravar com a peça real em mãos?
                    </p>
                    <p className="mt-0.5 text-base font-extrabold text-[#1B3B2B]">
                      {selectedProduct.name} ·{" "}
                      <span className="tabular-nums">{formatBRL(selectedProduct.price)}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-[#1B3B2B]/70">
                      {selectedProduct.highlightNote}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onAddProductToCart(selectedProduct.cartId, selectedProduct.shortName)
                  }
                  className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#1B3B2B] px-5 text-sm font-bold text-[#FBF9F5] transition-colors hover:bg-[#C9A86A] hover:text-[#1B3B2B] sm:w-auto"
                >
                  <ShoppingBag className="size-4" aria-hidden="true" />
                  Adicionar à sacola
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
