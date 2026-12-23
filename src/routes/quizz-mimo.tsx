import { trackFunil } from "@/lib/vercel-analytics";
import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { StoreChrome, ensureStoreCartAssets, openStoreCart } from "@/components/store/StoreChrome";
import { ProductImage } from "@/components/store/ProductImage";
import {
  CHOCOLATE_OPTIONS,
  FLAVOR_PROFILES,
  HERO_MEDIA_SLIDES,
  HOME_COMPARISON_ROWS,
  HOME_FAQS,
  HOME_OCCASIONS,
  HOME_PROCESS_STEPS,
  HOME_SENSATIONS,
  OCCASION_OPTIONS,
  SUGAR_OPTIONS,
  computeQuizRecommendation,
  getFlavorKit,
  getFlavorProfile,
  type ChocolatePreference,
  type OccasionChoice,
  type QuizAnswers,
  type SugarPreference,
  MIMO_GUIAS,
  mimoParaRespostas,
  MOMENTO_OPTIONS,
  momentoKit,
  type MimoGuia,
} from "@/lib/quizz";
import { BRAND_TRANSPARENCY_PILLARS } from "@/lib/catalog";
import {
  DISPATCH_ORIGIN,
  MAX_INSTALLMENTS,
  SHIPPING_METHODS,
  addItem,
  consolidatePacks,
  formatBRL,
  isValidCep,
  loadCart,
  saveCart,
  setQty,
  summarize,
  type CartItem,
  type ShippingMethodId,
} from "@/lib/cart";
import { absUrl } from "@/lib/site-url";
import { trackXAddToCart } from "@/lib/x-events";

export const Route = createFileRoute("/quizz-mimo")({
  head: () => ({
    meta: [
      { title: "Seu momento Lacrê | Quiz + guia interativo — Lacrê" },
      {
        name: "description",
        content:
          "Responda 3 perguntas rápidas e descubra qual sabor de morango liofilizado com chocolate Lacrê combina com você. 7 sabores, 250 g por R$ 35,89 e Correios Grátis.",
      },
      { property: "og:title", content: "Descubra seu Lacrê | Quiz de Sabor" },
      {
        property: "og:description",
        content:
          "Experiência consultiva Lacrê: encontre seu sabor ideal de morango lacrente com chocolate, monte seu mix de 3 pacotes e finalize no Pix ou no cartão.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: absUrl("/lacre/embalagens/linha-completa.webp?v=4") },
      { name: "twitter:image", content: absUrl("/lacre/embalagens/linha-completa.webp?v=4") },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QuizzMimoPage,
});

type FunnelStage = "entrada" | "diagnostico" | "recomendacao" | "finalizacao" | "guia";

function formatCepMask(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

function QuizzMimoPage() {
  const navigate = useNavigate();
  const funnelTopRef = useRef<HTMLDivElement | null>(null);
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);
  const sensationVideoRef = useRef<HTMLVideoElement | null>(null);
  const processVideoRef = useRef<HTMLVideoElement | null>(null);

  const [stage, setStage] = useState<FunnelStage>("entrada");
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [heroMuted, setHeroMuted] = useState(true);
  const [sensationMuted, setSensationMuted] = useState(true);
  const [processStepIdx, setProcessStepIdx] = useState(0);
  const [processMuted, setProcessMuted] = useState(true);

  const [answers, setAnswers] = useState<QuizAnswers>({
    chocolate: null,
    occasion: null,
    sugar: null,
  });
  const [showAllFlavors, setShowAllFlavors] = useState(false);

  // /quizz-mimo: momento escolhido no passo 1 e altura do guia embutido
  const [momento, setMomento] = useState<MimoGuia | null>(null);
  const [guiaAltura, setGuiaAltura] = useState(900);
  const [guiaVisivel, setGuiaVisivel] = useState(false);
  const guiaRef = useRef<HTMLIFrameElement | null>(null);

  // Mix customizável de 3 pacotes na tela de recomendação
  const [customMixIds, setCustomMixIds] = useState<[string, string, string]>([
    "lacre-leite",
    "lacre-rubi",
    "lacre-limao",
  ]);
  const [editingSlot, setEditingSlot] = useState<number | null>(null);

  // Seleção ativa para a tela 4 (Fechamento humanizado)
  const [selectedItems, setSelectedItems] = useState<CartItem[]>([{ id: "lacre-leite", qty: 1 }]);
  const [cep, setCep] = useState("");
  const [cepLookup, setCepLookup] = useState<{ status: "idle" | "loading" | "ok" | "error"; city?: string; uf?: string }>({
    status: "idle",
  });
  const [selectedShip, setSelectedShip] = useState<ShippingMethodId>("correios-gratis");
  const [bagAddedToast, setBagAddedToast] = useState(false);

  const recommendation = useMemo(() => computeQuizRecommendation(answers), [answers]);

  // Keep customMix synced whenever recommendation changes after completing diagnosis
  useEffect(() => {
    const [m0, m1, m2] = recommendation.mix;
    if (m0 && m1 && m2) {
      setCustomMixIds([m0.kitId, m1.kitId, m2.kitId]);
    }
  }, [recommendation]);

  // Reload saved CEP from existing cart if present
  useEffect(() => {
    ensureStoreCartAssets();
    const saved = loadCart();
    if (saved.cep && isValidCep(saved.cep)) {
      setCep(formatCepMask(saved.cep));
    }
  }, []);

  // Real CEP lookup via ViaCEP whenever 8 digits are typed
  useEffect(() => {
    const clean = cep.replace(/\D/g, "");
    if (!isValidCep(clean)) {
      setCepLookup({ status: "idle" });
      return;
    }
    let cancelled = false;
    setCepLookup({ status: "loading" });
    void fetch(`https://viacep.com.br/ws/${clean}/json/`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (!data || data.erro) {
          setCepLookup({ status: "error" });
          return;
        }
        setCepLookup({
          status: "ok",
          city: data.localidade || "",
          uf: data.uf || "",
        });
      })
      .catch(() => {
        if (!cancelled) setCepLookup({ status: "ok" });
      });
    return () => {
      cancelled = true;
    };
  }, [cep]);

  // Keep process video playing when switching steps
  useEffect(() => {
    const vid = processVideoRef.current;
    if (!vid) return;
    vid.muted = processMuted;
    const p = vid.play();
    if (p) p.catch(() => {});
  }, [processStepIdx, processMuted]);

  const scrollToFunnel = () => {
    funnelTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const goStage = (next: FunnelStage) => {
    setStage(next);
    requestAnimationFrame(() => scrollToFunnel());
  };

  const handleSelectChocolate = (value: ChocolatePreference) => {
    setAnswers((prev) => ({ ...prev, chocolate: value }));
  };

  const handleSelectOccasion = (value: OccasionChoice) => {
    setAnswers((prev) => ({ ...prev, occasion: value }));
  };

  const handleSelectSugar = (value: SugarPreference) => {
    setAnswers((prev) => ({ ...prev, sugar: value }));
  };

  // Guia embutido avisa a altura e pede para rolar até o topo dele ao trocar de capítulo
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || !e.data || typeof e.data !== "object") return;
      if (e.data.tipo === "mimo-altura" && typeof e.data.altura === "number") {
        setGuiaAltura(Math.max(320, Math.min(20000, Math.ceil(e.data.altura) + 4)));
      }
      if (e.data.tipo === "mimo-topo") guiaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  useEffect(() => {
    if (stage !== "guia") {
      setGuiaVisivel(false);
      return;
    }
    const t = setTimeout(() => setGuiaVisivel(true), 30);
    return () => clearTimeout(t);
  }, [stage, momento]);

  const handleSelectMomento = (value: MimoGuia) => {
    setMomento(value);
    // o resto do quiz (recomendação) continua sabendo a ocasião
    setAnswers((prev) => ({ ...prev, occasion: value === "presente" ? "presentear" : value === "anfitria" ? "compartilhar" : "para-mim" }));
  };

  const handleRevelarGuia = () => {
    if (!momento) return;
    trackFunil("quizz-mimo-guia");
    goStage("guia");
  };

  const handleRefazer = () => {
    setMomento(null);
    setAnswers({ chocolate: null, occasion: null, sugar: null });
    goStage("diagnostico");
  };

  const handleEscolherKit = (kitId: string) => {
    const existing = loadCart();
    const nextCart = { ...existing, items: addItem(existing.items, kitId, 1), coupon: null, pix: null };
    saveCart(nextCart);
    trackFunil("adicionou-ao-carrinho");
    trackXAddToCart([{ id: kitId, qty: 1 }]);
    window.dispatchEvent(new CustomEvent("lacre:cart-updated", { detail: { count: summarize(nextCart.items).count } }));
    window.__lacreCart?.sync?.();
    void navigate({ to: "/checkout" });
  };

  const handleRevealRecommendation = () => {
    const rec = computeQuizRecommendation(answers);
    const [m0, m1, m2] = rec.mix;
    if (m0 && m1 && m2) setCustomMixIds([m0.kitId, m1.kitId, m2.kitId]);
    setSelectedItems([{ id: rec.primary.kitId, qty: 1 }]);
    goStage("recomendacao");
  };

  const handleChooseSingleToFinish = (kitId: string) => {
    setSelectedItems([{ id: kitId, qty: 1 }]);
    goStage("finalizacao");
  };

  const handleChooseMixToFinish = () => {
    let nextItems: CartItem[] = [];
    for (const id of customMixIds) {
      nextItems = addItem(nextItems, id, 1);
    }
    setSelectedItems(consolidatePacks(nextItems));
    goStage("finalizacao");
  };

  const handleUpgradeSelectionTo3Pack = () => {
    let next = [...selectedItems];
    const currentCount = summarize(next).count;
    const needed = Math.max(0, 3 - currentCount);
    const candidates = [
      ...customMixIds,
      "lacre-rubi",
      "lacre-limao",
      "lacre-leite",
    ].filter((id) => !next.some((item) => item.id === id));

    for (let i = 0; i < needed; i++) {
      const pick = candidates[i] ?? customMixIds[i % customMixIds.length] ?? "lacre-rubi";
      next = addItem(next, pick, 1);
    }
    setSelectedItems(consolidatePacks(next));
  };

  const commitToRealStoreCart = (mode: "checkout" | "drawer") => {
    if (selectedItems.length === 0) return;
    const existing = loadCart();
    const cleanCep = cep.replace(/\D/g, "");
    const nextCart = {
      ...existing,
      items: selectedItems,
      coupon: null,
      cep: isValidCep(cleanCep) ? cleanCep : existing.cep,
      pix: null,
    };
    saveCart(nextCart);
    trackFunil("adicionou-ao-carrinho");
    trackXAddToCart(selectedItems);
    try {
      sessionStorage.setItem("ps-checkout-shipping-v1", selectedShip);
    } catch {
      /* ignore */
    }
    const count = summarize(nextCart.items).count;
    window.dispatchEvent(new CustomEvent("lacre:cart-updated", { detail: { count } }));
    window.__lacreCart?.sync?.();

    if (mode === "checkout") {
      void navigate({ to: "/checkout" });
    } else {
      setBagAddedToast(true);
      setTimeout(() => setBagAddedToast(false), 1800);
      openStoreCart();
    }
  };

  // Real summaries (100% parity with cart-core.js)
  const singlePrimaryPix = useMemo(
    () => summarize([{ id: recommendation.primary.kitId, qty: 1 }], { coupon: null }),
    [recommendation.primary.kitId],
  );
  const singlePrimaryCard = useMemo(
    () => summarize([{ id: recommendation.primary.kitId, qty: 1 }], { coupon: null, method: "card" }),
    [recommendation.primary.kitId],
  );

  const mixCartItems = useMemo(() => {
    let items: CartItem[] = [];
    for (const id of customMixIds) items = addItem(items, id, 1);
    return consolidatePacks(items);
  }, [customMixIds]);

  const mixPixSummary = useMemo(
    () => summarize(mixCartItems, { coupon: null }),
    [mixCartItems],
  );
  const mixCardSummary = useMemo(
    () => summarize(mixCartItems, { coupon: null, method: "card" }),
    [mixCartItems],
  );

  const finalPixSummary = useMemo(
    () =>
      summarize(selectedItems, {
        coupon: null,
        cep: isValidCep(cep) ? cep : null,
        shippingMethod: isValidCep(cep) ? selectedShip : null,
      }),
    [selectedItems, cep, selectedShip],
  );
  const finalCardSummary = useMemo(
    () =>
      summarize(selectedItems, {
        coupon: null,
        method: "card",
        cep: isValidCep(cep) ? cep : null,
        shippingMethod: isValidCep(cep) ? selectedShip : null,
      }),
    [selectedItems, cep, selectedShip],
  );

  const activeHeroSlide = HERO_MEDIA_SLIDES[heroSlideIdx] ?? HERO_MEDIA_SLIDES[0]!;
  const activeProcessStep = HOME_PROCESS_STEPS[processStepIdx] ?? HOME_PROCESS_STEPS[0]!;

  const stageStepNumber = stage === "entrada" ? 1 : stage === "diagnostico" ? 2 : 3;

  const toggleHeroSound = () => {
    const vid = heroVideoRef.current;
    if (!vid) return;
    const nextMuted = !heroMuted;
    vid.muted = nextMuted;
    if (!nextMuted) {
      vid.currentTime = 0;
      const p = vid.play();
      if (p) p.catch(() => {});
    }
    setHeroMuted(nextMuted);
  };

  const toggleSensationSound = () => {
    const vid = sensationVideoRef.current;
    if (!vid) return;
    const nextMuted = !sensationMuted;
    vid.muted = nextMuted;
    if (!nextMuted) {
      vid.currentTime = 0;
      const p = vid.play();
      if (p) p.catch(() => {});
    }
    setSensationMuted(nextMuted);
  };

  return (
    <StoreChrome activeNav="quizz">
      {/* Barra de progresso do funil consultivo (visível nas etapas 2–4) */}
      <div ref={funnelTopRef} className="scroll-mt-20">
        {stage !== "entrada" && (
          <div className="border-b border-[#1B3B2B]/12 bg-[#FBF9F5]">
            <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3 text-xs font-semibold text-[#1B3B2B]/70 sm:text-sm">
                <button
                  type="button"
                  onClick={() =>
                    goStage(stage === "diagnostico" ? "entrada" : "diagnostico")
                  }
                  className="inline-flex items-center gap-1.5 font-bold text-[#1B3B2B] transition-colors hover:text-[#C9A86A] whitespace-nowrap shrink-0"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M15 18l-6-6 6-6" />
                  </svg>
                  Voltar
                </button>
                <span aria-hidden="true" className="text-[#1B3B2B]/30">·</span>
                <span className="tabular-nums text-[#1B3B2B]">
                  Etapa {stageStepNumber} de 3
                </span>
                <span aria-hidden="true" className="hidden text-[#1B3B2B]/30 sm:inline">·</span>
                <span className="hidden text-[#1B3B2B]/60 sm:inline">
                  {stage === "diagnostico" ? "Seu momento Lacrê" : "Seu guia interativo"}
                </span>
              </div>

              <div className="flex items-center gap-4">
                <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[#1B3B2B]/[0.04] sm:w-40" aria-hidden="true">
                  <div
                    className="h-full rounded-full bg-[#C9A86A] transition-all duration-300"
                    style={{ width: `${(stageStepNumber / 3) * 100}%` }}
                  />
                </div>
                <a
                  href="/produtos"
                  className="text-xs font-bold text-[#1B3B2B]/70 underline-offset-4 transition-colors hover:text-[#C9A86A] hover:underline whitespace-nowrap shrink-0"
                >
                  Ver os 7 sabores
                </a>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            TELA 1 — ENTRADA EMOCIONAL DE IMPACTO (com vídeo & fotos reais em alta definição)
           ============================================================ */}
        {stage === "entrada" && (
          <section className="mx-auto max-w-[1160px] px-4 py-10 sm:px-6 md:py-16" aria-labelledby="quizz-hero-title">
            <div className="grid items-stretch gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
              {/* Coluna Editorial + CTA Consultivo */}
              <div className="flex flex-col justify-center">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#1B3B2B]/60 sm:text-[13px]">
                  <span className="font-bold text-[#C9A86A]">Experiência Lacrê</span>
                  <span aria-hidden="true">·</span>
                  <span>7 sabores de morango</span>
                  <span aria-hidden="true">·</span>
                  <span>Pacote 250 g</span>
                </div>

                <h1
                  id="quizz-hero-title"
                  className="mt-3 text-[clamp(2.1rem,4.2vw,3.45rem)] font-extrabold leading-[1.06] tracking-[-0.03em] text-[#1B3B2B]"
                  style={{ textWrap: "balance" }}
                >
                  Você ainda não experimentou um{" "}
                  <em className="font-['Lora',Georgia,serif] font-semibold italic text-[#C9A86A]">
                    morango assim
                  </em>
                  .
                </h1>

                <p className="mt-4 max-w-xl text-base leading-relaxed text-[#1B3B2B]/80 sm:text-lg">
                  Uma combinação surpreendente: a crocância do morango inteiro liofilizado de verdade com a cobertura irresistível de chocolate.
                </p>

                <p className="mt-3 text-sm font-semibold text-[#1B3B2B] sm:text-[15px]">
                  Em 20 segundos, o quiz indica o sabor (ou o mix de 3 pacotes) feito para o seu paladar.
                </p>

                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => goStage("diagnostico")}
                    className="inline-flex h-13 items-center justify-center gap-2.5 rounded-full bg-[#1B3B2B] px-8 text-[15px] font-extrabold tracking-[0.02em] text-[#FBF9F5] shadow-[0_10px_24px_rgb(27_59_43_/_0.28)] transition-all duration-150 hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 active:scale-[0.99] whitespace-nowrap shrink-0"
                  >
                    Descobrir meu Lacrê
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12h14M13 5l7 7-7 7" />
                    </svg>
                  </button>

                  <a
                    href="/produtos"
                    className="inline-flex h-13 items-center justify-center rounded-full border border-[#1B3B2B]/12 bg-[#FBF9F5] px-6 text-sm font-bold text-[#1B3B2B] transition-colors hover:border-[#C9A86A] hover:text-[#C9A86A] whitespace-nowrap shrink-0"
                  >
                    Já sei o que quero · ver 7 sabores
                  </a>
                </div>

                {/* Destaques objetivos da loja */}
                <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#1B3B2B]/12 pt-5 text-xs text-[#1B3B2B]/70 sm:text-[13px]">
                  <a href="#transparencia-quizz" className="font-semibold text-[#1B3B2B] hover:text-[#C9A86A]">
                    7 sabores oficiais (250 g)
                  </a>
                  <span aria-hidden="true">·</span>
                  <span>Pix ou cartão em até 5x</span>
                  <span aria-hidden="true">·</span>
                  <span>Correios Grátis para todo o Brasil</span>
                </div>
              </div>

              {/* Coluna Visual 4K (Vídeo real do estalo + galeria real da página inicial) */}
              <div className="flex flex-col">
                <div className="relative aspect-square w-full overflow-hidden rounded-3xl border border-[#1B3B2B]/12 bg-[#1B3B2B] shadow-[0_14px_36px_rgb(27_59_43_/_0.12)] lg:h-full">
                  {activeHeroSlide.type === "video" ? (
                    <>
                      <video
                        ref={heroVideoRef}
                        src={activeHeroSlide.src}
                        poster={activeHeroSlide.poster}
                        autoPlay
                        muted={heroMuted}
                        playsInline
                        loop
                        preload="auto"
                        aria-label={activeHeroSlide.caption}
                        className="size-full object-cover"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#1B3B2B]/80 via-[#1B3B2B]/35 to-transparent" />
                      <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 sm:inset-x-5 sm:bottom-5">
                        <p className="max-w-[75%] text-xs font-medium leading-snug text-[#FBF9F5] sm:text-sm">
                          {activeHeroSlide.caption}
                        </p>
                        <button
                          type="button"
                          onClick={toggleHeroSound}
                          aria-pressed={!heroMuted}
                          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#FBF9F5]/95 px-3.5 text-xs font-bold text-[#1B3B2B] shadow-sm transition-colors hover:bg-[#FBF9F5] whitespace-nowrap"
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            {heroMuted ? (
                              <>
                                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                                <path d="M23 9l-6 6M17 9l6 6" />
                              </>
                            ) : (
                              <>
                                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                                <path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" />
                              </>
                            )}
                          </svg>
                          {heroMuted ? "Ouvir o estalo" : "Som ligado"}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <ProductImage
                        src={activeHeroSlide.src}
                        alt={activeHeroSlide.caption}
                        fallbackTitle="Lacrê"
                        width={1000}
                        height={1000}
                        loading="eager"
                        className={`size-full ${
                          activeHeroSlide.id === "linha-completa" || activeHeroSlide.id === "mix-3"
                            ? "bg-[#FBF9F5] object-contain p-4 sm:p-6"
                            : "object-cover"
                        }`}
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#1B3B2B]/75 via-[#1B3B2B]/30 to-transparent" />
                      <p className="absolute inset-x-5 bottom-4 text-xs font-medium text-[#FBF9F5] sm:text-sm">
                        {activeHeroSlide.caption}
                      </p>
                    </>
                  )}
                </div>

                {/* Miniaturas reais da página inicial */}
                <div className="mt-3 grid grid-cols-5 gap-2" role="group" aria-label="Galeria de mídia Lacrê">
                  {HERO_MEDIA_SLIDES.map((slide, idx) => {
                    const active = idx === heroSlideIdx;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => setHeroSlideIdx(idx)}
                        aria-label={`Visualizar: ${slide.label}`}
                        aria-current={active ? "true" : undefined}
                        className={`relative aspect-square overflow-hidden rounded-xl border-2 bg-[#FBF9F5] transition-all ${
                          active
                            ? "border-[#C9A86A] shadow-xs"
                            : "border-[#1B3B2B]/12 opacity-75 hover:border-[#C9A86A]/50 hover:opacity-100"
                        }`}
                      >
                        <ProductImage
                          src={slide.thumb}
                          alt=""
                          fallbackTitle={slide.label}
                          width={160}
                          height={160}
                          className="size-full object-cover"
                        />
                        {slide.type === "video" && (
                          <span
                            className="absolute inset-0 flex items-center justify-center bg-[#1B3B2B]/25 text-[#FBF9F5]"
                            aria-hidden="true"
                          >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                              <path d="M8 5v14l11-7z" />
                            </svg>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================
            TELA 2 — O DIAGNÓSTICO DE SABOR (Consultor Lacrê — Conversa Interativa)
           ============================================================ */}
        {stage === "diagnostico" && (
          <section className="mx-auto max-w-[960px] px-4 py-10 sm:px-6 md:py-14" aria-labelledby="quizz-diag-title">
            <div className="rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] shadow-[0_12px_32px_rgb(27_59_43_/_0.06)]">
              {/* Cabeçalho do Consultor Lacrê */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1B3B2B]/12 bg-[#FBF9F5] px-5 py-4 rounded-t-3xl sm:px-7">
                <div className="flex items-center gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-full border border-[#1B3B2B]/12 bg-[#FBF9F5] p-2">
                    <img src="/lacre/symbol.svg" alt="" width="28" height="28" className="size-full object-contain" />
                  </div>
                  <div>
                    <h1 id="quizz-diag-title" className="text-base font-extrabold text-[#1B3B2B]">
                      Seu momento Lacrê
                    </h1>
                    <p className="text-xs text-[#1B3B2B]/70">
                      Quiz de sabor · 3 perguntas rápidas
                    </p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#1B3B2B]/60">
                  Atendimento guiado · Sem compromisso
                </span>
              </div>

              {/* Fluxo conversacional */}
              <div className="space-y-8 p-5 sm:p-8">
                {/* Pergunta 1: o momento (define o guia interativo) */}
                <div className="space-y-4">
                  <div className="max-w-xl rounded-2xl rounded-tl-sm bg-[#FBF9F5] px-5 py-4 text-[15px] leading-relaxed text-[#1B3B2B]">
                    <p className="font-bold">Vamos montar o seu momento Lacrê?</p>
                    <p className="mt-1 text-[#1B3B2B]/80">
                      Primeiro, me conta: <strong className="font-bold text-[#1B3B2B]">para qual momento você quer o seu Lacrê hoje?</strong>
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label="Para qual momento você quer o seu Lacrê hoje?">
                    {MOMENTO_OPTIONS.map((opt) => {
                      const active = momento === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => handleSelectMomento(opt.value)}
                          className={`flex flex-col rounded-2xl border p-4 text-left transition-all ${
                            active
                              ? "border-[#C9A86A] bg-[#1B3B2B]/[0.04] shadow-xs"
                              : "border-[#1B3B2B]/12 bg-[#FBF9F5] hover:border-[#C9A86A]/50 hover:bg-[#FBF9F5]/60"
                          }`}
                        >
                          <span className="text-sm font-extrabold text-[#1B3B2B]">{opt.label}</span>
                          <span className="mt-1 text-xs leading-relaxed text-[#1B3B2B]/70">Seu guia: {MIMO_GUIAS[opt.value].titulo}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Pergunta 2: chocolate (revelada após o momento) */}
                {momento && (
                <div className="space-y-4 border-t border-[#1B3B2B]/12 pt-7">
                  <div className="flex justify-end">
                    <p className="rounded-2xl rounded-tr-sm bg-[#1B3B2B] px-4 py-2.5 text-xs font-semibold text-[#FBF9F5] sm:text-sm">
                      Momento: {MOMENTO_OPTIONS.find((o) => o.value === momento)?.label}
                    </p>
                  </div>
                  <div className="max-w-xl rounded-2xl rounded-tl-sm bg-[#FBF9F5] px-5 py-4 text-[15px] leading-relaxed text-[#1B3B2B]">
                    <p>
                      Que delícia! Agora: <strong className="font-bold">qual tipo de chocolate você mais gosta?</strong>
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Qual tipo de chocolate você mais gosta?">
                    {CHOCOLATE_OPTIONS.map((opt) => {
                      const active = answers.chocolate === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => handleSelectChocolate(opt.value)}
                          className={`group flex items-center gap-3.5 rounded-2xl border p-3.5 text-left transition-all ${
                            active
                              ? "border-[#C9A86A] bg-[#1B3B2B]/[0.04] shadow-xs"
                              : "border-[#1B3B2B]/12 bg-[#FBF9F5] hover:border-[#C9A86A]/50 hover:bg-[#FBF9F5]/60"
                          }`}
                        >
                          <div className="size-14 shrink-0 overflow-hidden rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-1">
                            <ProductImage
                              src={opt.previewImage}
                              alt=""
                              fallbackTitle={opt.label}
                              width={96}
                              height={96}
                              className="size-full object-contain"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className="inline-block size-2.5 shrink-0 rounded-full border border-[#1B3B2B]/15"
                                style={{ backgroundColor: opt.swatch }}
                                aria-hidden="true"
                              />
                              <span className="text-sm font-extrabold text-[#1B3B2B] sm:text-[15px]">
                                {opt.label}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs leading-snug text-[#1B3B2B]/70">{opt.hint}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                )}

                {/* Pergunta 3: tradicional ou Zero (revelada após o chocolate) */}
                {momento && answers.chocolate && (
                  <div className="space-y-4 border-t border-[#1B3B2B]/12 pt-7">
                    <div className="flex justify-end">
                      <p className="rounded-2xl rounded-tr-sm bg-[#1B3B2B] px-4 py-2.5 text-xs font-semibold text-[#FBF9F5] sm:text-sm">
                        Prefiro: {CHOCOLATE_OPTIONS.find((o) => o.value === answers.chocolate)?.label}
                      </p>
                    </div>

                    <div className="max-w-xl rounded-2xl rounded-tl-sm bg-[#FBF9F5] px-5 py-4 text-[15px] leading-relaxed text-[#1B3B2B]">
                      <p>
                        Último detalhe: <strong className="font-bold">você prefere tradicional ou Zero Açúcar &amp; Vegano?</strong>
                      </p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Preferência de açúcar">
                      {SUGAR_OPTIONS.map((opt) => {
                        const active = answers.sugar === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleSelectSugar(opt.value)}
                            className={`flex flex-col rounded-2xl border p-4 text-left transition-all ${
                              active
                                ? "border-[#C9A86A] bg-[#1B3B2B]/[0.04] shadow-xs"
                                : "border-[#1B3B2B]/12 bg-[#FBF9F5] hover:border-[#C9A86A]/50 hover:bg-[#FBF9F5]/60"
                            }`}
                          >
                            <span className="text-sm font-extrabold text-[#1B3B2B]">{opt.label}</span>
                            <span className="mt-1 text-xs leading-relaxed text-[#1B3B2B]/70">{opt.hint}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-col items-stretch justify-between gap-3 pt-4 sm:flex-row sm:items-center">
                      <p className="text-xs text-[#1B3B2B]/70">
                        Seu guia interativo abre aqui mesmo, com checklist e jogos salvos no seu celular.
                      </p>
                      <button
                        type="button"
                        onClick={handleRevelarGuia}
                        disabled={!answers.sugar}
                        className="inline-flex h-13 items-center justify-center gap-2 rounded-full bg-[#1B3B2B] px-8 text-[15px] font-extrabold text-[#FBF9F5] shadow-[0_8px_22px_rgb(27_59_43_/_0.26)] transition-all hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 whitespace-nowrap shrink-0"
                      >
                        Abrir meu guia
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M5 12h14M13 5l7 7-7 7" />
                        </svg>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* ============================================================
            /quizz-mimo — PASSO 3: guia interativo na própria página + Combinação Ideal
           ============================================================ */}
        {stage === "guia" && momento && (() => {
          const guia = MIMO_GUIAS[momento];
          const kit = momentoKit(momento, answers.sugar);
          return (
            <section className="mx-auto max-w-[1060px] px-4 py-8 sm:px-6 md:py-12" aria-labelledby="quizz-mimo-guia-title">
              <div className="mx-auto max-w-2xl text-center">
                <p className="text-xs font-bold tracking-[0.06em] text-[#C9A86A]">Seu guia está pronto</p>
                <h1 id="quizz-mimo-guia-title" className="mt-2 font-serif text-[28px] font-bold leading-tight text-[#1B3B2B]/80 sm:text-[36px]">
                  {guia.titulo}
                </h1>
                <p className="mt-2 text-[15px] leading-relaxed text-[#1B3B2B]/70">
                  {guia.resumo} O que você marcar fica salvo neste aparelho.
                </p>
              </div>

              <div
                className={`mt-6 overflow-hidden rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] shadow-[0_12px_32px_rgb(27_59_43_/_0.06)] transition-all duration-500 ${guiaVisivel ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}
              >
                <iframe
                  ref={guiaRef}
                  key={momento}
                  src={`${guia.href}?embed=1`}
                  title={guia.titulo}
                  className="block w-full scroll-mt-24 border-0"
                  style={{ height: guiaAltura }}
                  loading="eager"
                />
              </div>

              {/* Combinação Ideal para o Seu Momento */}
              <div className="mt-8 rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5 shadow-[0_12px_32px_rgb(27_59_43_/_0.06)] sm:p-8" data-combinacao-ideal>
                <h2 className="text-center font-serif text-[24px] font-bold text-[#1B3B2B]/80 sm:text-[28px]">
                  Combinação Ideal para o Seu Momento
                </h2>
                <p className="mx-auto mt-2 max-w-xl text-center text-sm leading-relaxed text-[#1B3B2B]/70">{kit.porque}</p>
                <div className="mx-auto mt-6 grid max-w-2xl grid-cols-3 gap-3 sm:gap-5">
                  {kit.pacotes.map((p) => (
                    <figure key={p.slug} className="flex flex-col items-center rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-2 sm:p-4">
                      <img src={p.foto} alt={`Pacote Lacrê ${p.nome}`} width={240} height={240} loading="lazy" className="aspect-square w-full object-contain" />
                      <figcaption className="mt-2 text-center text-xs font-bold leading-snug text-[#1B3B2B]/80 sm:text-sm">{p.nome}</figcaption>
                    </figure>
                  ))}
                </div>
                <p className="mt-5 text-center text-sm text-[#1B3B2B]/80">
                  <strong className="text-lg font-extrabold">R$&nbsp;96,90</strong>{" "}
                  <span className="text-[#1B3B2B]/70">os 3 pacotes (10% off) · frete Correios grátis</span>
                </p>
                <div className="mt-5 flex flex-col items-stretch gap-3 sm:flex-row sm:justify-center">
                  <button
                    type="button"
                    onClick={() => handleEscolherKit(kit.id)}
                    className="inline-flex h-13 items-center justify-center rounded-full bg-[#1B3B2B] px-8 text-[15px] font-extrabold text-[#FBF9F5] shadow-[0_8px_22px_rgb(27_59_43_/_0.26)] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70"
                  >
                    Escolher meu kit na Lacrê →
                  </button>
                  <button
                    type="button"
                    onClick={handleRefazer}
                    className="inline-flex h-13 items-center justify-center rounded-full border border-[#1B3B2B]/12 bg-[#FBF9F5] px-6 text-sm font-bold text-[#1B3B2B]/80 transition-colors hover:border-[#C9A86A]"
                  >
                    Refazer escolha / Voltar ao início
                  </button>
                </div>
              </div>
            </section>
          );
        })()}

        {/* ============================================================
            TELA 3 — A RECOMENDAÇÃO PERSONALIZADA (+ MIX 3 SABORES + 7 SABORES)
           ============================================================ */}
        {stage === "recomendacao" && (
          <section className="mx-auto max-w-[1160px] px-4 py-10 sm:px-6 md:py-14" aria-labelledby="quizz-rec-title">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold tracking-[0.08em] text-[#C9A86A]">Sua combinação</p>
              <h1
                id="quizz-rec-title"
                className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.025em] text-[#1B3B2B] sm:text-4xl"
                style={{ textWrap: "balance" }}
              >
                {recommendation.headline}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#1B3B2B]/80 sm:text-base">
                {recommendation.occasionTip}
              </p>
            </div>

            {/* Guia interativo grátis da ocasião escolhida (/mimo/*) */}
            {(() => {
              const guias = mimoParaRespostas(answers.occasion, answers.sugar);
              const g = MIMO_GUIAS[guias.principal];
              return (
                <div className="mx-auto mt-6 max-w-2xl rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-4 text-left sm:p-5">
                  <p className="text-xs font-bold text-[#C9A86A]">Seu guia grátis para essa ocasião</p>
                  <a href={g.href} className="mt-1 block text-base font-extrabold text-[#1B3B2B] underline-offset-2 hover:underline sm:text-lg">
                    {g.titulo}
                  </a>
                  <p className="mt-1 text-sm text-[#1B3B2B]/70">{g.resumo}</p>
                  <a
                    href={g.href}
                    className="mt-3 inline-flex min-h-[40px] items-center justify-center rounded-full bg-[#1B3B2B] px-5 text-sm font-bold text-[#FBF9F5] hover:bg-[#1B3B2B]"
                  >
                    Abrir o guia
                  </a>
                  <p className="mt-3 text-xs text-[#1B3B2B]/70">
                    Outros guias:{" "}
                    {guias.outros.map((k, i) => (
                      <span key={k}>
                        <a href={MIMO_GUIAS[k].href} className="font-semibold text-[#1B3B2B] underline underline-offset-2 hover:text-[#C9A86A]">
                          {MIMO_GUIAS[k].titulo}
                        </a>
                        {i < guias.outros.length - 1 ? " · " : ""}
                      </span>
                    ))}
                  </p>
                </div>
              );
            })()}

            {/* Card Principal: Sabor Recomendado (1 pacote) + Card Mix 3 Sabores (Frete Grátis) */}
            <div className="mt-9 grid items-stretch gap-6 lg:grid-cols-2">
              {/* Opção A: 1 Pacote do Sabor Ideal */}
              <article className="flex flex-col justify-between rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-6 shadow-[0_8px_24px_rgb(27_59_43_/_0.05)] sm:p-7">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#1B3B2B]/60">
                    <span className="font-bold text-[#C9A86A]">Escolha individual · 1 pacote</span>
                    <span>Pacote selado 250 g</span>
                  </div>

                  <div className="mt-4 grid items-center gap-5 sm:grid-cols-[0.95fr_1.15fr]">
                    <div className="aspect-square w-full overflow-hidden rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-4">
                      <ProductImage
                        src={recommendation.primary.image}
                        alt={recommendation.primary.name}
                        fallbackTitle={recommendation.primary.name}
                        width={460}
                        height={460}
                        className="size-full object-contain"
                      />
                    </div>
                    <div>
                      <h2 className="text-xl font-extrabold text-[#1B3B2B] sm:text-2xl">
                        {recommendation.primary.name}
                      </h2>
                      <p className="mt-1 text-xs font-semibold text-[#C9A86A]">
                        {recommendation.primary.tagline}
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-[#1B3B2B]/80">
                        {recommendation.consultantReason}
                      </p>
                      <p className="mt-2.5 text-xs italic text-[#1B3B2B]/60">
                        {recommendation.primary.tastingNote}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 border-t border-[#1B3B2B]/12 pt-5">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 tabular-nums">
                    <span className="text-3xl font-extrabold text-[#C9A86A]">
                      {formatBRL(singlePrimaryPix.total)}
                    </span>
                    <span className="text-xs font-bold text-[#1B3B2B]">no Pix ou no cartão</span>
                  </div>
                  <p className="mt-1 text-xs text-[#1B3B2B]/70 tabular-nums">
                    Mesmo preço no Pix e no cartão · ou {MAX_INSTALLMENTS}x de{" "}
                    {formatBRL(singlePrimaryCard.installment)} no cartão
                  </p>

                  <button
                    type="button"
                    onClick={() => handleChooseSingleToFinish(recommendation.primary.kitId)}
                    className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-full border-2 border-[#1B3B2B] bg-[#FBF9F5] px-6 text-sm font-extrabold text-[#1B3B2B] transition-colors hover:bg-[#1B3B2B] hover:text-[#FBF9F5]"
                  >
                    Minha escolha · 1 pacote (250 g)
                  </button>
                </div>
              </article>

              {/* Opção B: Mix Personalizado de 3 Sabores (750 g) */}
              <article className="flex flex-col justify-between rounded-3xl border-2 border-[#C9A86A] bg-[#FBF9F5] p-6 shadow-[0_12px_30px_rgb(27_59_43_/_0.1)] sm:p-7">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-[#C9A86A]">Mix 3 sabores · 750 g</span>
                    <span className="font-bold text-[#C9A86A]">Correios Grátis para todo o Brasil</span>
                  </div>

                  <h2 className="mt-2.5 text-xl font-extrabold text-[#1B3B2B] sm:text-2xl">
                    Monte seu mix com 3 sabores
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#1B3B2B]/80">
                    Selecionamos 3 pacotes que conversam com o seu perfil. Toque em qualquer sabor abaixo se quiser trocar antes de continuar.
                  </p>

                  {/* 3 slots editáveis com fotos reais */}
                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    {customMixIds.map((kitId, slotIdx) => {
                      const prof = getFlavorProfile(kitId);
                      const isEditing = editingSlot === slotIdx;
                      return (
                        <button
                          key={`${slotIdx}-${kitId}`}
                          type="button"
                          onClick={() => setEditingSlot(isEditing ? null : slotIdx)}
                          aria-expanded={isEditing}
                          className={`flex flex-col items-center rounded-2xl border bg-[#FBF9F5] p-2.5 text-center transition-all ${
                            isEditing
                              ? "border-[#C9A86A] ring-2 ring-[#C9A86A]/20"
                              : "border-[#1B3B2B]/12 hover:border-[#C9A86A]/50"
                          }`}
                        >
                          <div className="aspect-square w-full max-w-[92px]">
                            <ProductImage
                              src={prof.image}
                              alt={prof.name}
                              fallbackTitle={prof.shortName}
                              width={140}
                              height={140}
                              className="size-full object-contain"
                            />
                          </div>
                          <span className="mt-2 text-xs font-extrabold leading-tight text-[#1B3B2B]">
                            {prof.shortName}
                          </span>
                          <span className="mt-0.5 text-[11px] font-semibold text-[#C9A86A]">
                            {isEditing ? "Fechar" : "Trocar"}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Seletor rápido para trocar o sabor do slot clicado */}
                  {editingSlot !== null && (
                    <div className="mt-3 rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-3">
                      <p className="text-xs font-bold text-[#1B3B2B]">
                        Escolha o sabor para o pacote {editingSlot + 1}:
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {FLAVOR_PROFILES.map((f) => {
                          const current = customMixIds[editingSlot] === f.kitId;
                          return (
                            <button
                              key={f.kitId}
                              type="button"
                              onClick={() => {
                                setCustomMixIds((prev) => {
                                  const copy: [string, string, string] = [...prev] as [string, string, string];
                                  copy[editingSlot] = f.kitId;
                                  return copy;
                                });
                                setEditingSlot(null);
                              }}
                              className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                                current
                                  ? "border-[#C9A86A] bg-[#1B3B2B] text-[#FBF9F5]"
                                  : "border-[#1B3B2B]/12 bg-[#FBF9F5] text-[#1B3B2B] hover:border-[#C9A86A]"
                              }`}
                            >
                              {f.shortName}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-6 border-t border-[#1B3B2B]/12 pt-5">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 tabular-nums">
                    <span className="text-3xl font-extrabold text-[#C9A86A]">
                      {formatBRL(mixPixSummary.total)}
                    </span>
                    <span className="text-xs font-bold text-[#1B3B2B]">3 pacotes · 750 g</span>
                  </div>
                  <p className="mt-1 text-xs text-[#1B3B2B]/80 tabular-nums">
                    Correios Grátis para todo o Brasil · ou {MAX_INSTALLMENTS}x de{" "}
                    {formatBRL(mixCardSummary.installment)} no cartão
                  </p>

                  <button
                    type="button"
                    onClick={handleChooseMixToFinish}
                    className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-full bg-[#1B3B2B] px-6 text-sm font-extrabold text-[#FBF9F5] shadow-[0_8px_20px_rgb(27_59_43_/_0.26)] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70"
                  >
                    Quero este mix de 3 sabores
                  </button>
                </div>
              </article>
            </div>

            {/* Alternativa direta: Conhecer todos os 7 sabores */}
            <div className="mt-10 rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-6 sm:p-8">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-bold tracking-[0.08em] text-[#C9A86A]">Linha completa de morango</p>
                  <h3 className="mt-1 text-xl font-extrabold text-[#1B3B2B]">
                    Ou conheça os outros 6 sabores
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAllFlavors((v) => !v)}
                    className="inline-flex h-10 items-center justify-center rounded-full border border-[#1B3B2B]/12 bg-[#FBF9F5] px-5 text-xs font-bold text-[#1B3B2B] transition-colors hover:border-[#C9A86A] hover:text-[#C9A86A] whitespace-nowrap shrink-0"
                  >
                    {showAllFlavors ? "Ocultar sabores" : "Conhecer os 7 sabores"}
                  </button>
                  <button
                    type="button"
                    onClick={() => goStage("diagnostico")}
                    className="text-xs font-bold text-[#1B3B2B]/70 underline-offset-4 hover:text-[#C9A86A] hover:underline whitespace-nowrap shrink-0"
                  >
                    Refazer o quiz
                  </button>
                </div>
              </div>

              {showAllFlavors && (
                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {FLAVOR_PROFILES.map((flavor) => {
                    const kit = getFlavorKit(flavor.kitId);
                    const pixUnit = summarize([{ id: flavor.kitId, qty: 1 }], { coupon: null }).total;
                    return (
                      <article
                        key={flavor.kitId}
                        className="flex flex-col justify-between rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-4"
                      >
                        <div>
                          <div className="aspect-square w-full overflow-hidden rounded-xl bg-[#FBF9F5] p-3">
                            <ProductImage
                              src={flavor.image}
                              alt={flavor.name}
                              fallbackTitle={flavor.name}
                              width={320}
                              height={320}
                              className="size-full object-contain"
                            />
                          </div>
                          <div className="mt-3 flex items-center justify-between gap-2 text-xs text-[#1B3B2B]/60">
                            <span>250 g</span>
                            {flavor.badge && <span className="font-bold text-[#C9A86A]">{flavor.badge}</span>}
                          </div>
                          <h4 className="mt-1 text-base font-extrabold text-[#1B3B2B]">{flavor.name}</h4>
                          <p className="mt-1 text-xs leading-relaxed text-[#1B3B2B]/70">{flavor.description}</p>
                        </div>

                        <div className="mt-4 border-t border-[#1B3B2B]/12 pt-3">
                          <div className="flex items-baseline gap-2 tabular-nums">
                            <span className="text-lg font-extrabold text-[#C9A86A]">{formatBRL(pixUnit)}</span>
                            <span className="text-[11px] font-semibold text-[#1B3B2B]">o pacote</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleChooseSingleToFinish(flavor.kitId)}
                            className="mt-2.5 inline-flex h-10 w-full items-center justify-center rounded-full bg-[#1B3B2B] px-4 text-xs font-bold text-[#FBF9F5] transition-colors hover:bg-[#C9A86A] hover:text-[#1B3B2B]"
                          >
                            Escolher {flavor.shortName}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* ============================================================
            TELA 4 — O FECHAMENTO HUMANIZADO (Resumo, CEP, Upgrade 3 sabores e Checkout Real)
           ============================================================ */}
        {stage === "finalizacao" && (
          <section className="mx-auto max-w-[1160px] px-4 py-10 sm:px-6 md:py-14" aria-labelledby="quizz-close-title">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold tracking-[0.08em] text-[#C9A86A]">Última etapa · Finalização</p>
              <h1
                id="quizz-close-title"
                className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.025em] text-[#1B3B2B] sm:text-4xl"
                style={{ textWrap: "balance" }}
              >
                Seu momento Lacrê está{" "}
                <em className="font-['Lora',Georgia,serif] font-semibold italic text-[#C9A86A]">chegando</em>!
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#1B3B2B]/80 sm:text-base">
                Olha só o que preparamos para você! Você escolheu uma experiência diferente, e queremos que ela chegue até você da melhor maneira.
              </p>
            </div>

            <div className="mt-9 grid items-start gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
              {/* Coluna Esquerda: Seus sabores escolhidos + Sugestão de mix com 3 sabores */}
              <div className="space-y-6">
                <div className="rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5 shadow-[0_8px_24px_rgb(27_59_43_/_0.05)] sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1B3B2B]/12 pb-4">
                    <h2 className="text-lg font-extrabold text-[#1B3B2B]">Seus sabores escolhidos</h2>
                    <span className="text-xs font-bold tabular-nums text-[#1B3B2B]/60">
                      {finalPixSummary.count} {finalPixSummary.count === 1 ? "pacote" : "pacotes"} ·{" "}
                      {finalPixSummary.count * 250} g
                    </span>
                  </div>

                  {finalPixSummary.lines.length === 0 ? (
                    <div className="py-8 text-center">
                      <p className="text-sm text-[#1B3B2B]/70">Nenhum pacote selecionado ainda.</p>
                      <button
                        type="button"
                        onClick={() => handleChooseSingleToFinish(recommendation.primary.kitId)}
                        className="mt-3 inline-flex h-10 items-center justify-center rounded-full bg-[#1B3B2B] px-5 text-xs font-bold text-[#FBF9F5]"
                      >
                        Restaurar {recommendation.primary.name}
                      </button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#1B3B2B]/12">
                      {finalPixSummary.lines.map((line) => (
                        <li key={line.id} className="flex items-center gap-4 py-4">
                          <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-1.5">
                            <ProductImage
                              src={line.kit.image}
                              alt={line.kit.title}
                              fallbackTitle={line.kit.title}
                              width={120}
                              height={120}
                              className="size-full object-contain"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-extrabold text-[#1B3B2B]">
                              Lacrê {line.kit.title}
                            </p>
                            <p className="text-xs text-[#1B3B2B]/60 tabular-nums">
                              Pacote 250 g · {formatBRL(line.kit.price)} un.
                            </p>
                          </div>
                          <div className="inline-flex items-center rounded-full border border-[#1B3B2B]/12 bg-[#FBF9F5] p-0.5">
                            <button
                              type="button"
                              onClick={() => setSelectedItems((prev) => setQty(prev, line.id, line.qty - 1))}
                              aria-label={`Diminuir quantidade de ${line.kit.title}`}
                              className="inline-flex size-8 items-center justify-center rounded-full text-sm font-bold text-[#1B3B2B] hover:bg-[#FBF9F5]"
                            >
                              −
                            </button>
                            <span className="min-w-7 text-center text-xs font-extrabold tabular-nums text-[#1B3B2B]">
                              {line.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => setSelectedItems((prev) => setQty(prev, line.id, Math.min(20, line.qty + 1)))}
                              aria-label={`Aumentar quantidade de ${line.kit.title}`}
                              className="inline-flex size-8 items-center justify-center rounded-full text-sm font-bold text-[#1B3B2B] hover:bg-[#FBF9F5]"
                            >
                              +
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Adicionar outro sabor com 1 clique */}
                  <div className="mt-4 border-t border-[#1B3B2B]/12 pt-4">
                    <p className="text-xs font-bold text-[#1B3B2B]/70">Quer acrescentar mais um sabor?</p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {FLAVOR_PROFILES.map((f) => (
                        <button
                          key={f.kitId}
                          type="button"
                          onClick={() => setSelectedItems((prev) => addItem(prev, f.kitId, 1))}
                          className="rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-2.5 py-1.5 text-xs font-semibold text-[#1B3B2B] transition-colors hover:border-[#C9A86A] hover:text-[#C9A86A]"
                        >
                          + {f.shortName}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Convite contextual para montar mix com 3 sabores (quando < 3 pacotes) */}
                {finalPixSummary.count > 0 && finalPixSummary.count < 3 && (
                  <div className="grid items-center gap-4 rounded-3xl border border-[#1B3B2B]/12 bg-[#1B3B2B]/[0.04] p-5 sm:grid-cols-[110px_1fr] sm:p-6">
                    <div className="aspect-square w-24 overflow-hidden rounded-2xl bg-[#FBF9F5] p-2 sm:w-full">
                      <ProductImage
                        src="/lacre/embalagens/mix-3-sabores.webp?v=4"
                        alt="Mix Lacrê com 3 sabores"
                        fallbackTitle="Mix 3 sabores"
                        width={240}
                        height={240}
                        className="size-full object-contain"
                      />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-[#C9A86A]">Sugestão do quiz</p>
                      <h3 className="mt-1 text-base font-extrabold text-[#1B3B2B]">
                        Que tal aproveitar e montar seu mix com 3 sabores?
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#1B3B2B]/80 sm:text-sm">
                        Assim você conhece 3 combinações (750 g) no mesmo pedido — todos os envios contam com Correios Grátis para todo o Brasil.
                      </p>
                      <button
                        type="button"
                        onClick={handleUpgradeSelectionTo3Pack}
                        className="mt-3 inline-flex h-10 items-center justify-center rounded-full bg-[#1B3B2B] px-5 text-xs font-extrabold text-[#FBF9F5] transition-colors hover:bg-[#C9A86A] hover:text-[#1B3B2B]"
                      >
                        Completar meu mix com 3 sabores
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Coluna Direita: Previsão pelo CEP + Resumo Financeiro + CTA Checkout */}
              <div className="rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5 shadow-[0_10px_28px_rgb(27_59_43_/_0.06)] sm:p-7">
                {/* Previsão de entrega pelo CEP */}
                <div>
                  <label htmlFor="quizz-cep" className="block text-sm font-extrabold text-[#1B3B2B]">
                    Previsão de entrega calculada pelo CEP
                  </label>
                  <p className="mt-0.5 text-xs text-[#1B3B2B]/70">
                    Despacho de {DISPATCH_ORIGIN} em até 24 h úteis após a confirmação.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <input
                      id="quizz-cep"
                      type="text"
                      inputMode="numeric"
                      placeholder="00000-000"
                      value={cep}
                      onChange={(e) => setCep(formatCepMask(e.target.value))}
                      className="h-11 flex-1 rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] px-4 text-sm font-semibold tabular-nums text-[#1B3B2B] outline-none transition-colors focus:border-[#C9A86A] focus:bg-[#FBF9F5]"
                    />
                  </div>

                  {cepLookup.status === "loading" && (
                    <p className="mt-2 text-xs text-[#1B3B2B]/70">Consultando CEP…</p>
                  )}
                  {cepLookup.status === "error" && (
                    <p className="mt-2 text-xs font-semibold text-[#C9A86A]">
                      CEP não localizado. Você ainda pode confirmar o endereço completo no checkout.
                    </p>
                  )}
                  {cepLookup.status === "ok" && (
                    <div className="mt-3 space-y-2">
                      {cepLookup.city && (
                        <p className="text-xs font-bold text-[#C9A86A]">
                          Entrega disponível para {cepLookup.city} - {cepLookup.uf}
                        </p>
                      )}
                      <div className="space-y-1.5" role="radiogroup" aria-label="Opções de envio">
                        {SHIPPING_METHODS.map((m) => {
                          const chosen = selectedShip === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              role="radio"
                              aria-checked={chosen}
                              onClick={() => setSelectedShip(m.id as ShippingMethodId)}
                              className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                                chosen
                                  ? "border-[#C9A86A] bg-[#1B3B2B]/[0.04]"
                                  : "border-[#1B3B2B]/12 bg-[#FBF9F5]/60 hover:border-[#C9A86A]/40"
                              }`}
                            >
                              <span>
                                <strong className="block font-bold text-[#1B3B2B]">{m.name}</strong>
                                <span className="text-[#1B3B2B]/70">{m.eta}</span>
                              </span>
                              <strong className={`tabular-nums ${m.price === 0 ? "text-[#C9A86A]" : "text-[#1B3B2B]"}`}>
                                {m.price === 0 ? "Grátis" : formatBRL(m.price)}
                              </strong>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Valor do pedido */}
                <div className="mt-6 space-y-2.5 border-t border-[#1B3B2B]/12 pt-5 text-sm tabular-nums">
                  <div className="flex items-center justify-between text-[#1B3B2B]/80">
                    <span>
                      Subtotal ({finalPixSummary.count} {finalPixSummary.count === 1 ? "pacote" : "pacotes"})
                    </span>
                    <span>{formatBRL(finalPixSummary.subtotal)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#1B3B2B]/80">
                    <span>Frete estimado</span>
                    <span className="font-semibold text-[#C9A86A]">
                      {finalPixSummary.shipping === null
                        ? "Correios Grátis no checkout"
                        : finalPixSummary.shipping === 0
                          ? "Grátis"
                          : formatBRL(finalPixSummary.shipping)}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between border-t border-[#1B3B2B]/12 pt-3">
                    <span className="text-base font-extrabold text-[#1B3B2B]">Total</span>
                    <span className="text-2xl font-extrabold text-[#C9A86A]">
                      {formatBRL(finalPixSummary.total)}
                    </span>
                  </div>
                  <p className="text-right text-xs text-[#1B3B2B]/70">
                    no Pix ou em {MAX_INSTALLMENTS}x de {formatBRL(finalCardSummary.installment)} no cartão de crédito
                  </p>
                </div>

                {/* CTAs reais */}
                <div className="mt-6 space-y-2.5">
                  <button
                    type="button"
                    disabled={selectedItems.length === 0}
                    onClick={() => commitToRealStoreCart("checkout")}
                    className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-[#1B3B2B] px-7 text-[15px] font-extrabold text-[#FBF9F5] shadow-[0_10px_22px_rgb(27_59_43_/_0.28)] transition-all hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 disabled:opacity-45"
                  >
                    Finalizar meu pedido
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12h14M13 5l7 7-7 7" />
                    </svg>
                  </button>

                  <button
                    type="button"
                    disabled={selectedItems.length === 0}
                    onClick={() => commitToRealStoreCart("drawer")}
                    className="inline-flex h-11 w-full items-center justify-center rounded-full border border-[#1B3B2B]/12 bg-[#FBF9F5] px-6 text-xs font-bold text-[#1B3B2B] transition-colors hover:border-[#C9A86A] hover:text-[#C9A86A] disabled:opacity-45"
                  >
                    {bagAddedToast ? "Adicionado à sacola!" : "Abrir na sacola para revisar"}
                  </button>
                </div>

                <p className="mt-4 text-center text-xs leading-relaxed text-[#1B3B2B]/70">
                  Pagamento seguro via Pix ou Cartão em até 5x · Código de rastreio enviado após o despacho ·{" "}
                  <a href="/garantia" className="font-semibold text-[#1B3B2B] underline underline-offset-2 hover:text-[#C9A86A]">
                    Trocas e devoluções
                  </a>
                </p>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* ============================================================
          SEÇÕES COMPLETAS DA PÁGINA INICIAL (Vídeos, Fotos, Provas, Comparativo e FAQ)
         ============================================================ */}

      {/* A Experiência — Vídeo real do estalo + 3 sensações */}
      <section className="border-t border-[#1B3B2B]/12 bg-[#1B3B2B]/[0.04] py-14 md:py-20" aria-labelledby="quizz-sensacao-title">
        <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold tracking-[0.08em] text-[#C9A86A]">A experiência</p>
            <h2
              id="quizz-sensacao-title"
              className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-[#1B3B2B] sm:text-4xl"
              style={{ textWrap: "balance" }}
            >
              Uma mordida,{" "}
              <em className="font-['Lora',Georgia,serif] font-semibold italic text-[#C9A86A]">
                três sensações
              </em>
              .
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#1B3B2B]/80 sm:text-base">
              Não é bombom, não é bala. É o morango inteiro, leve e lacrente, dentro de uma casquinha de chocolate.
            </p>
          </div>

          {/* Palco do vídeo real Lacrê */}
          <div className="mx-auto mt-8 max-w-[360px]">
            <div className="relative aspect-[9/16] w-full overflow-hidden rounded-3xl border border-[#1B3B2B]/12 bg-[#1B3B2B] shadow-[0_12px_30px_rgb(27_59_43_/_0.12)]">
              <video
                ref={sensationVideoRef}
                src="/assets/aistudio/Substituir_produto_e_traduzir_le__b14a78ec_t0-4.4_deb80231.mp4"
                poster="/lacre/video/rubi-abertura-poster.webp"
                autoPlay
                muted={sensationMuted}
                playsInline
                loop
                preload="metadata"
                aria-label="Abrindo o pacote Lacrê Rubi e servindo os morangos liofilizados cobertos com chocolate na tigela"
                className="size-full object-cover"
              />
              <button
                type="button"
                onClick={toggleSensationSound}
                aria-pressed={!sensationMuted}
                className="absolute bottom-4 right-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-[#FBF9F5]/95 px-4 text-xs font-bold text-[#1B3B2B] shadow-sm transition-colors hover:bg-[#FBF9F5]"
              >
                {sensationMuted ? "Ouvir vídeo" : "Som ligado"}
              </button>
            </div>
            <p className="mt-3 text-center text-sm text-[#1B3B2B]/80">
              A casquinha estala e o morango liofilizado aparece, <strong className="text-[#1B3B2B]">leve e lacrente</strong>.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {HOME_SENSATIONS.map((card) => (
              <article
                key={card.num}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] shadow-[0_6px_20px_rgb(27_59_43_/_0.04)]"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#FBF9F5]">
                  <ProductImage
                    src={card.image}
                    alt={card.alt}
                    fallbackTitle={card.title}
                    width={800}
                    height={600}
                    className="size-full object-cover"
                  />
                </div>
                <div className="p-5">
                  <span className="text-xs font-extrabold tracking-wider text-[#C9A86A] tabular-nums">{card.num}</span>
                  <h3 className="mt-1.5 text-lg font-extrabold text-[#1B3B2B]">{card.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#1B3B2B]/70">{card.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Como é feito — 4 etapas interativas com os vídeos reais da página inicial */}
      <section className="bg-[#1B3B2B] py-14 text-[#FBF9F5] md:py-20" aria-labelledby="quizz-como-title">
        <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
          <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
            <div className="relative overflow-hidden rounded-3xl border border-[#FBF9F5]/15 bg-[#1B3B2B] shadow-[0_18px_40px_rgb(27_59_43_/_0.3)]">
              <div className="aspect-video w-full overflow-hidden lg:aspect-[4/3]">
                <video
                  ref={processVideoRef}
                  key={activeProcessStep.videoSrc}
                  src={activeProcessStep.videoSrc}
                  poster={activeProcessStep.poster}
                  autoPlay
                  muted={processMuted}
                  playsInline
                  loop
                  preload="metadata"
                  aria-label={`Vídeo da etapa ${activeProcessStep.title}`}
                  className="size-full object-cover"
                />
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-[#FBF9F5]/10 bg-[#1B3B2B]/95 px-5 py-3.5 text-xs sm:text-sm">
                <span className="font-bold text-[#FBF9F5]/80">{activeProcessStep.badge}</span>
                <button
                  type="button"
                  onClick={() => setProcessMuted((m) => !m)}
                  aria-pressed={!processMuted}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#FBF9F5]/20 px-3 text-xs font-bold text-[#FBF9F5] transition-colors hover:bg-[#FBF9F5]/10"
                >
                  {processMuted ? "Ouvir vídeo" : "Som ligado"}
                </button>
              </div>
            </div>

            <div>
              <p className="text-xs font-bold tracking-[0.08em] text-[#FBF9F5]/80">Como é feito</p>
              <h2
                id="quizz-como-title"
                className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-[#FBF9F5] sm:text-4xl"
                style={{ textWrap: "balance" }}
              >
                Do morango fresco ao{" "}
                <em className="font-['Lora',Georgia,serif] font-semibold italic text-[#FBF9F5]/80">lacrente</em>.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#FBF9F5]/80 sm:text-base">
                O segredo da textura está na liofilização, um processo que tira a água da fruta sem cozinhar.
              </p>

              <ol className="mt-6 space-y-2.5" role="list">
                {HOME_PROCESS_STEPS.map((item, idx) => {
                  const isActive = idx === processStepIdx;
                  return (
                    <li key={item.step}>
                      <button
                        type="button"
                        onClick={() => setProcessStepIdx(idx)}
                        aria-pressed={isActive}
                        className={`flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition-all ${
                          isActive
                            ? "border-[#FBF9F5]/50 bg-[#FBF9F5]/12 text-[#FBF9F5]"
                            : "border-[#FBF9F5]/10 bg-[#FBF9F5]/[0.03] text-[#FBF9F5]/80 hover:border-[#FBF9F5]/25 hover:bg-[#FBF9F5]/[0.07]"
                        }`}
                      >
                        <span
                          className={`mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tabular-nums ${
                            isActive ? "bg-[#1B3B2B] text-[#FBF9F5]" : "bg-[#FBF9F5]/12 text-[#FBF9F5]/80"
                          }`}
                        >
                          {item.step}
                        </span>
                        <span className="block">
                          <strong className="block text-sm font-extrabold text-[#FBF9F5] sm:text-[15px]">
                            {item.title}
                          </strong>
                          <span className="mt-1 block text-xs leading-relaxed text-[#FBF9F5]/75 sm:text-[13px]">
                            {item.description}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Transparência Lacrê — Fatos claros sobre processo, rotulagem e compra segura */}
      <section id="transparencia-quizz" className="bg-[#FBF9F5] py-14 md:py-16" aria-labelledby="quizz-transparency-title">
        <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold tracking-[0.08em] text-[#C9A86A]">Transparência Lacrê</p>
            <h2
              id="quizz-transparency-title"
              className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-[#1B3B2B] sm:text-4xl"
            >
              O que você recebe em{" "}
              <em className="font-['Lora',Georgia,serif] font-semibold italic text-[#C9A86A]">
                cada pacote
              </em>
              .
            </h2>
            <p className="mt-3 text-sm text-[#1B3B2B]/70 sm:text-base">
              Informações claras sobre processo, rotulagem, envio e direitos do consumidor antes de finalizar o pedido.
            </p>
          </div>

          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {BRAND_TRANSPARENCY_PILLARS.map((pillar) => (
              <div
                key={pillar.num}
                className="flex flex-col rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-6"
              >
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#C9A86A]">
                  {pillar.num} · {pillar.tag}
                </span>
                <h3 className="mt-2 text-base font-extrabold text-[#1B3B2B]">{pillar.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#1B3B2B]/70">{pillar.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Diferenças entre produtos (Tabela informativa + 4 ocasiões de consumo) */}
      <section className="border-t border-[#1B3B2B]/12 bg-[#FBF9F5] py-14 md:py-16" aria-labelledby="quizz-compare-title">
        <div className="mx-auto max-w-[1000px] px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold tracking-[0.08em] text-[#C9A86A]">Entenda a diferença</p>
            <h2
              id="quizz-compare-title"
              className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-[#1B3B2B] sm:text-3xl"
            >
              Por que o Lacrê é diferente do{" "}
              <em className="font-['Lora',Georgia,serif] font-semibold italic text-[#C9A86A]">morango fresco com chocolate</em>?
            </h2>
            <p className="mt-2.5 text-sm text-[#1B3B2B]/70 sm:text-base">
              São produtos diferentes, com processos de fabricação e conservação distintos: o Lacrê passa por liofilização a frio antes do banho de chocolate, dispensando geladeira enquanto fechado e seguindo a validade impressa no rótulo.
            </p>
          </div>

          <div className="mt-8 overflow-x-auto rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5]">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#1B3B2B]/12 bg-[#FBF9F5]">
                  <th scope="col" className="px-5 py-3.5 font-bold text-[#1B3B2B]/60">
                    Característica
                  </th>
                  <th scope="col" className="bg-[#1B3B2B]/[0.04] px-5 py-3.5 font-extrabold text-[#C9A86A]">
                    Lacrê
                  </th>
                  <th scope="col" className="px-5 py-3.5 font-bold text-[#1B3B2B]/70">
                    Morango fresco com chocolate
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1B3B2B]/12">
                {HOME_COMPARISON_ROWS.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="px-5 py-3.5 font-bold text-[#1B3B2B]">
                      {row.label}
                    </th>
                    <td className="bg-[#1B3B2B]/[0.04] px-5 py-3.5 font-semibold text-[#1B3B2B]">{row.lacre}</td>
                    <td className="px-5 py-3.5 text-[#1B3B2B]/70">{row.fresh}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HOME_OCCASIONS.map((moment, idx) => (
              <div key={moment.title} className="rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5">
                <p className="text-xs font-extrabold tabular-nums text-[#C9A86A]">0{idx + 1}</p>
                <h3 className="mt-2 text-base font-extrabold text-[#1B3B2B]">{moment.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[#1B3B2B]/70">{moment.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Perguntas frequentes + Chamada final para o diagnóstico */}
      <section className="border-t border-[#1B3B2B]/12 bg-[#FBF9F5] py-14 md:py-16" aria-labelledby="quizz-faq-title">
        <div className="mx-auto max-w-[820px] px-4 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-bold tracking-[0.08em] text-[#C9A86A]">Dúvidas</p>
            <h2 id="quizz-faq-title" className="mt-2 text-2xl font-extrabold tracking-[-0.02em] text-[#1B3B2B] sm:text-3xl">
              Perguntas frequentes
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {HOME_FAQS.map((item) => (
              <details
                key={item.q}
                className="group rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] px-5 py-4"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-bold text-[#1B3B2B] marker:content-none">
                  <span>{item.q}</span>
                  <span
                    className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[#FBF9F5] text-[#C9A86A] transition-transform group-open:rotate-45"
                    aria-hidden="true"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 border-t border-[#1B3B2B]/12 pt-3 text-sm leading-relaxed text-[#1B3B2B]/80">
                  {item.a}
                </p>
              </details>
            ))}
          </div>

          <div className="mt-12 rounded-3xl bg-[#1B3B2B] p-8 text-center text-[#FBF9F5] sm:p-10">
            <h2 className="text-2xl font-extrabold leading-tight sm:text-3xl" style={{ textWrap: "balance" }}>
              Pronto para descobrir o seu{" "}
              <em className="font-['Lora',Georgia,serif] italic text-[#FBF9F5]/80">Lacrê ideal</em>?
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#FBF9F5]/80 sm:text-base">
              Responda ao quiz em segundos ou explore também nossa nova coleção completa de produtos.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => goStage("diagnostico")}
                className="inline-flex h-12 items-center justify-center rounded-full bg-[#1B3B2B] px-7 text-sm font-extrabold text-[#FBF9F5] transition-colors hover:bg-[#C9A86A] hover:text-[#1B3B2B]"
              >
                Começar o quiz de sabor
              </button>
              <Link
                to="/produtos"
                className="inline-flex h-12 items-center justify-center rounded-full border border-[#FBF9F5]/25 px-6 text-sm font-bold text-[#FBF9F5] transition-colors hover:bg-[#FBF9F5]/10"
              >
                Ver catálogo completo
              </Link>
            </div>
          </div>
        </div>
      </section>
    </StoreChrome>
  );
}
