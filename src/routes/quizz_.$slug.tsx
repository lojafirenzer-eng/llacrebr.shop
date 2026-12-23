import { useMemo, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { StoreChrome } from "@/components/store/StoreChrome";
import { ProductImage } from "@/components/store/ProductImage";
import { getRelatedProducts, type CatalogProductRecord } from "@/lib/catalog";
import { getProdutoQuizMedia, processSteps, type ProdutoQuizMedia } from "@/lib/produto-quizz-media";
import {
  FREQUENCIA_OPTIONS,
  PARA_QUEM_OPTIONS,
  computeProdutoRecommendation,
  getQuizProduct,
  kitChoices,
  type Frequencia,
  type ParaQuem,
  type ProdutoQuizAnswers,
} from "@/lib/produto-quizz";
import { findKit } from "@/lib/cart";
import { absUrl } from "@/lib/site-url";

const WAITLIST_KEY = "lacre-waitlist-v1";

function saveQuizWaitlist(slug: string, email: string, items: { id: string; qty: number }[]): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(WAITLIST_KEY);
    const list: { slug: string; email: string; items: { id: string; qty: number }[]; savedAt: string }[] = raw
      ? JSON.parse(raw)
      : [];
    list.push({ slug, email: email.trim().toLowerCase(), items, savedAt: new Date().toISOString() });
    window.localStorage.setItem(WAITLIST_KEY, JSON.stringify(list));
  } catch {
    /* ignore storage errors */
  }
}

export const Route = createFileRoute("/quizz_/$slug")({
  loader: ({ params }) => {
    const product = getQuizProduct(params.slug);
    if (!product) throw notFound();
    return { slug: product.slug };
  },
  head: ({ loaderData }) => {
    const product = loaderData ? getQuizProduct(loaderData.slug) : null;
    if (!product) return { meta: [{ title: "Lacrê" }] };
    const short = product.name.replace(/^Lacrê\s+/, "");
    return {
      meta: [
        { title: `Descubra seu ${short} (Pré-lançamento) | Quiz Lacrê` },
        {
          name: "description",
          content: `${product.shortDescription} Prévia interativa de pré-lançamento — cadastre seu interesse para o lançamento oficial.`,
        },
        { property: "og:title", content: `Descubra seu ${short} | Lacrê` },
        { property: "og:image", content: absUrl(product.mainImage) },
      { name: "twitter:image", content: absUrl(product.mainImage) },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: ProdutoQuizPage,
});

type FunnelStage = "entrada" | "diagnostico" | "recomendacao" | "finalizacao";

type SelectionLine = { id: string; qty: number };

function addSelection(items: SelectionLine[], id: string, qty = 1): SelectionLine[] {
  const idx = items.findIndex((i) => i.id === id);
  if (idx >= 0) {
    return items.map((item, i) => (i === idx ? { ...item, qty: Math.min(20, item.qty + qty) } : item));
  }
  return [...items, { id, qty: Math.max(1, qty) }];
}

function setSelectionQty(items: SelectionLine[], id: string, qty: number): SelectionLine[] {
  if (qty <= 0) return items.filter((i) => i.id !== id);
  return items.map((i) => (i.id === id ? { ...i, qty: Math.min(20, qty) } : i));
}

const ARROW = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 5l7 7-7 7" />
  </svg>
);

function ProdutoQuizPage() {
  const { slug } = Route.useLoaderData();
  const product = getQuizProduct(slug) as CatalogProductRecord;
  const media = getProdutoQuizMedia(slug) as ProdutoQuizMedia;
  return <ProdutoQuizFunnel key={product.slug} product={product} media={media} />;
}

function ProdutoQuizFunnel({ product, media }: { product: CatalogProductRecord; media: ProdutoQuizMedia }) {
  const funnelTopRef = useRef<HTMLDivElement | null>(null);
  const short = product.name.replace(/^Lacrê\s+/, "");
  const choices = useMemo(() => kitChoices(product), [product]);
  const related = useMemo(() => getRelatedProducts(product), [product]);

  const [stage, setStage] = useState<FunnelStage>("entrada");
  const [heroIdx, setHeroIdx] = useState(0);
  const [heroMuted, setHeroMuted] = useState(true);
  const [sensationMuted, setSensationMuted] = useState(true);
  const [processIdx, setProcessIdx] = useState(0);
  const [processMuted, setProcessMuted] = useState(true);
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);
  const sensationVideoRef = useRef<HTMLVideoElement | null>(null);
  const [answers, setAnswers] = useState<ProdutoQuizAnswers>({ momento: null, paraQuem: null, frequencia: null });
  const recommendation = useMemo(() => computeProdutoRecommendation(product, answers), [product, answers]);

  const [kitIds, setKitIds] = useState<[string, string, string]>(recommendation.kitIds);
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [selectedItems, setSelectedItems] = useState<SelectionLine[]>([{ id: product.id, qty: 1 }]);
  const [waitlistEmail, setWaitlistEmail] = useState("");
  const [waitlistSaved, setWaitlistSaved] = useState(false);

  const goStage = (next: FunnelStage) => {
    setStage(next);
    requestAnimationFrame(() => funnelTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const reveal = () => {
    const rec = computeProdutoRecommendation(product, answers);
    setKitIds(rec.kitIds);
    setSelectedItems([{ id: product.id, qty: rec.qty }]);
    goStage("recomendacao");
  };

  const chooseSingle = (qty: number) => {
    setSelectedItems([{ id: product.id, qty }]);
    setWaitlistSaved(false);
    goStage("finalizacao");
  };

  const chooseKit = () => {
    let next: SelectionLine[] = [];
    for (const id of kitIds) next = addSelection(next, id, 1);
    setSelectedItems(next);
    setWaitlistSaved(false);
    goStage("finalizacao");
  };

  const handleWaitlistSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = waitlistEmail.trim();
    if (!trimmed || !trimmed.includes("@")) return;
    saveQuizWaitlist(product.slug, trimmed, selectedItems);
    setWaitlistSaved(true);
    setWaitlistEmail("");
  };

  const totalCount = selectedItems.reduce((sum, item) => sum + item.qty, 0);

  const heroSlide = media.heroSlides[heroIdx] ?? media.heroSlides[0]!;
  const steps = processSteps(product, media);
  const activeStep = steps[processIdx] ?? steps[0]!;
  const toggleVideo = (ref: React.RefObject<HTMLVideoElement | null>, muted: boolean, set: (v: boolean) => void) => {
    const vid = ref.current;
    if (!vid) return;
    vid.muted = !muted;
    if (muted) {
      vid.currentTime = 0;
      void vid.play().catch(() => {});
    }
    set(!muted);
  };
  const stageNum = stage === "entrada" ? 1 : stage === "diagnostico" ? 2 : stage === "recomendacao" ? 3 : 4;
  const kitTitle = (id: string) => (findKit(id)?.title ?? id).replace(/^Lacrê\s+/, "");

  return (
    <StoreChrome activeNav="quizz">
      <div ref={funnelTopRef} className="scroll-mt-20">
        {stage !== "entrada" && (
          <div className="border-b border-[#1B3B2B]/12 bg-[#FBF9F5]">
            <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3 text-xs font-semibold text-[#1B3B2B]/70 sm:text-sm">
                <button
                  type="button"
                  onClick={() => goStage(stage === "diagnostico" ? "entrada" : stage === "recomendacao" ? "diagnostico" : "recomendacao")}
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-bold text-[#1B3B2B] transition-colors hover:text-[#C9A86A]"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M15 18l-6-6 6-6" />
                  </svg>
                  Voltar
                </button>
                <span aria-hidden="true" className="text-[#1B3B2B]/30">·</span>
                <span className="tabular-nums text-[#1B3B2B]">Etapa {stageNum} de 4</span>
                <span aria-hidden="true" className="hidden text-[#1B3B2B]/30 sm:inline">·</span>
                <span className="hidden text-[#1B3B2B]/60 sm:inline">
                  {stage === "diagnostico" ? "Quiz" : stage === "recomendacao" ? "Seu perfil ideal" : "Lista de aviso do lançamento"}
                </span>
              </div>
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[#1B3B2B]/[0.04] sm:w-40" aria-hidden="true">
                <div className="h-full rounded-full bg-[#C9A86A] transition-all duration-300" style={{ width: `${(stageNum / 4) * 100}%` }} />
              </div>
            </div>
          </div>
        )}

        {/* TELA 1 — ENTRADA */}
        {stage === "entrada" && (
          <section className="mx-auto max-w-[1160px] px-4 py-10 sm:px-6 md:py-16" aria-labelledby="pq-hero-title">
            <div className="grid items-stretch gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
              <div className="flex flex-col justify-center">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#1B3B2B]/60 sm:text-[13px]">
                  <span className="font-bold text-[#C9A86A]">Pré-lançamento Lacrê</span>
                  <span aria-hidden="true">·</span>
                  <span>{product.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>Vendas suspensas até aprovação do rótulo</span>
                </div>
                <h1
                  id="pq-hero-title"
                  className="mt-3 text-[clamp(2.1rem,4.2vw,3.45rem)] font-extrabold leading-[1.06] tracking-[-0.03em] text-[#1B3B2B]"
                  style={{ textWrap: "balance" }}
                >
                  {media.heroTitle.before}
                  <em className="font-['Lora',Georgia,serif] font-semibold italic text-[#C9A86A]">{media.heroTitle.italic}</em>
                  {media.heroTitle.after}
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-[#1B3B2B]/80 sm:text-lg">{media.heroLead}</p>
                <p className="mt-3 text-sm font-semibold text-[#1B3B2B] sm:text-[15px]">
                  Em 20 segundos, descubra a combinação ideal de {short} e entre na lista de aviso para quando a ficha técnica oficial for liberada.
                </p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => goStage("diagnostico")}
                    className="inline-flex h-13 shrink-0 items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-[#1B3B2B] px-8 text-[15px] font-extrabold tracking-[0.02em] text-[#FBF9F5] shadow-[0_10px_24px_rgb(27_59_43_/_0.28)] transition-all duration-150 hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 active:scale-[0.99]"
                  >
                    Descobrir meu {short}
                    {ARROW}
                  </button>
                  <a
                    href="/#comprar"
                    className="inline-flex h-13 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-[#1B3B2B]/12 bg-[#FBF9F5] px-6 text-sm font-bold text-[#1B3B2B] transition-colors hover:border-[#C9A86A] hover:text-[#C9A86A]"
                  >
                    Comprar Morango disponível hoje
                  </a>
                </div>
                <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#1B3B2B]/12 pt-5 text-xs text-[#1B3B2B]/70 sm:text-[13px]">
                  <span>Rotulagem oficial em validação</span>
                  <span aria-hidden="true">·</span>
                  <span>Correios Grátis para todo o Brasil</span>
                  <span aria-hidden="true">·</span>
                  <span>Sem cobrança nesta prévia</span>
                </div>
              </div>

              <div className="flex flex-col">
                <div className="relative aspect-square w-full overflow-hidden rounded-3xl border border-[#1B3B2B]/12 bg-[#1B3B2B] shadow-[0_14px_36px_rgb(27_59_43_/_0.12)] lg:h-full">
                  {heroSlide.type === "video" ? (
                    <>
                      <video ref={heroVideoRef} src={heroSlide.src} poster={heroSlide.poster} autoPlay muted={heroMuted} playsInline loop preload="auto" aria-label={heroSlide.caption} className="size-full object-cover" />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#1B3B2B]/80 via-[#1B3B2B]/35 to-transparent" />
                      <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 sm:inset-x-5 sm:bottom-5">
                        <p className="max-w-[75%] text-xs font-medium leading-snug text-[#FBF9F5] sm:text-sm">{heroSlide.caption}</p>
                        <button type="button" onClick={() => toggleVideo(heroVideoRef, heroMuted, setHeroMuted)} aria-pressed={!heroMuted} className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FBF9F5]/95 px-3.5 text-xs font-bold text-[#1B3B2B] shadow-sm transition-colors hover:bg-[#FBF9F5]">
                          {heroMuted ? "Ouvir" : "Som ligado"}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <ProductImage src={heroSlide.src} alt={heroSlide.caption} fallbackTitle={product.name} width={1000} height={1000} loading="eager" className="size-full object-cover" />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#1B3B2B]/75 via-[#1B3B2B]/30 to-transparent" />
                      <p className="absolute inset-x-5 bottom-4 text-xs font-medium text-[#FBF9F5] sm:text-sm">{heroSlide.caption}</p>
                    </>
                  )}
                </div>
                <div className="mt-3 grid grid-cols-5 gap-2" role="group" aria-label={`Galeria ${product.name}`}>
                  {media.heroSlides.map((slide, idx) => {
                    const active = idx === heroIdx;
                    return (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => setHeroIdx(idx)}
                        aria-label={`Visualizar: ${slide.label}`}
                        aria-current={active ? "true" : undefined}
                        className={`relative aspect-square overflow-hidden rounded-xl border-2 bg-[#FBF9F5] transition-all ${active ? "border-[#C9A86A] shadow-xs" : "border-[#1B3B2B]/12 opacity-75 hover:border-[#C9A86A]/50 hover:opacity-100"}`}
                      >
                        <ProductImage src={slide.thumb} alt="" fallbackTitle={slide.label} width={160} height={160} className="size-full object-cover" />
                        {slide.type === "video" && (
                          <span className="absolute inset-0 flex items-center justify-center bg-[#1B3B2B]/25 text-[#FBF9F5]" aria-hidden="true">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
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

        {/* TELA 2 — DIAGNÓSTICO */}
        {stage === "diagnostico" && (
          <section className="mx-auto max-w-[960px] px-4 py-10 sm:px-6 md:py-14" aria-labelledby="pq-diag-title">
            <div className="rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] shadow-[0_12px_32px_rgb(27_59_43_/_0.06)]">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-3xl border-b border-[#1B3B2B]/12 bg-[#FBF9F5] px-5 py-4 sm:px-7">
                <div className="flex items-center gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-full border border-[#1B3B2B]/12 bg-[#FBF9F5] p-2">
                    <img src="/lacre/symbol.svg" alt="" width="28" height="28" className="size-full object-contain" />
                  </div>
                  <div>
                    <h1 id="pq-diag-title" className="text-base font-extrabold text-[#1B3B2B]">Quiz de sabor Lacrê</h1>
                    <p className="text-xs text-[#1B3B2B]/70">{product.name} · Prévia de pré-lançamento</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-[#1B3B2B]/60">3 perguntas rápidas · Sem cobrança</span>
              </div>

              <div className="space-y-8 p-5 sm:p-8">
                <div className="space-y-4">
                  <div className="max-w-xl rounded-2xl rounded-tl-sm bg-[#FBF9F5] px-5 py-4 text-[15px] leading-relaxed text-[#1B3B2B]">
                    <p className="font-bold">Vamos montar seu perfil de pré-lançamento para o {short}?</p>
                    <p className="mt-1 text-[#1B3B2B]/80">
                      Primeiro: <strong className="font-bold text-[#1B3B2B]">em que momento você pretende aproveitar?</strong>
                    </p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Em que momento você pretende aproveitar?">
                    {product.consumptionMoments.map((m, idx) => {
                      const active = answers.momento === idx;
                      return (
                        <button
                          key={m.title}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setAnswers((p) => ({ ...p, momento: idx }))}
                          className={`group flex items-center gap-3.5 rounded-2xl border p-3.5 text-left transition-all ${
                            active ? "border-[#C9A86A] bg-[#1B3B2B]/[0.04] shadow-xs" : "border-[#1B3B2B]/12 bg-[#FBF9F5] hover:border-[#C9A86A]/50 hover:bg-[#FBF9F5]/60"
                          }`}
                        >
                          <div className="size-14 shrink-0 overflow-hidden rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5]">
                            <ProductImage src={media.heroSlides[idx % 3]!.thumb} alt="" fallbackTitle={m.title} width={96} height={96} className="size-full object-cover" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="block text-sm font-extrabold text-[#1B3B2B] sm:text-[15px]">{m.title}</span>
                            <span className="mt-0.5 block text-xs leading-snug text-[#1B3B2B]/70">{m.description}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {answers.momento !== null && (
                  <div className="space-y-4 border-t border-[#1B3B2B]/12 pt-7">
                    <div className="flex justify-end">
                      <p className="rounded-2xl rounded-tr-sm bg-[#1B3B2B] px-4 py-2.5 text-xs font-semibold text-[#FBF9F5] sm:text-sm">
                        {product.consumptionMoments[answers.momento]?.title}
                      </p>
                    </div>
                    <div className="max-w-xl rounded-2xl rounded-tl-sm bg-[#FBF9F5] px-5 py-4 text-[15px] leading-relaxed text-[#1B3B2B]">
                      <p>
                        Ótima escolha! E <strong className="font-bold">para quem é?</strong>
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Para quem é?">
                      {PARA_QUEM_OPTIONS.map((opt) => {
                        const active = answers.paraQuem === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setAnswers((p) => ({ ...p, paraQuem: opt.value as ParaQuem }))}
                            className={`flex flex-col rounded-2xl border p-4 text-left transition-all ${
                              active ? "border-[#C9A86A] bg-[#1B3B2B]/[0.04] shadow-xs" : "border-[#1B3B2B]/12 bg-[#FBF9F5] hover:border-[#C9A86A]/50 hover:bg-[#FBF9F5]/60"
                            }`}
                          >
                            <span className="text-sm font-extrabold text-[#1B3B2B]">{opt.label}</span>
                            <span className="mt-1 text-xs leading-relaxed text-[#1B3B2B]/70">{opt.hint}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {answers.momento !== null && answers.paraQuem && (
                  <div className="space-y-4 border-t border-[#1B3B2B]/12 pt-7">
                    <div className="flex justify-end">
                      <p className="rounded-2xl rounded-tr-sm bg-[#1B3B2B] px-4 py-2.5 text-xs font-semibold text-[#FBF9F5] sm:text-sm">
                        {PARA_QUEM_OPTIONS.find((o) => o.value === answers.paraQuem)?.label}
                      </p>
                    </div>
                    <div className="max-w-xl rounded-2xl rounded-tl-sm bg-[#FBF9F5] px-5 py-4 text-[15px] leading-relaxed text-[#1B3B2B]">
                      <p>
                        Último detalhe: <strong className="font-bold">com que frequência você belisca um doce?</strong>
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Com que frequência você belisca um doce?">
                      {FREQUENCIA_OPTIONS.map((opt) => {
                        const active = answers.frequencia === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setAnswers((p) => ({ ...p, frequencia: opt.value as Frequencia }))}
                            className={`flex flex-col rounded-2xl border p-4 text-left transition-all ${
                              active ? "border-[#C9A86A] bg-[#1B3B2B]/[0.04] shadow-xs" : "border-[#1B3B2B]/12 bg-[#FBF9F5] hover:border-[#C9A86A]/50 hover:bg-[#FBF9F5]/60"
                            }`}
                          >
                            <span className="text-sm font-extrabold text-[#1B3B2B]">{opt.label}</span>
                            <span className="mt-1 text-xs leading-relaxed text-[#1B3B2B]/70">{opt.hint}</span>
                          </button>
                        );
                      })}
                    </div>
                    {answers.frequencia && (
                      <div className="flex flex-col items-stretch justify-between gap-3 pt-4 sm:flex-row sm:items-center">
                        <p className="text-xs text-[#1B3B2B]/70">Sem cobrança: apenas para salvar sua preferência no lançamento.</p>
                        <button
                          type="button"
                          onClick={reveal}
                          className="inline-flex h-13 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#1B3B2B] px-8 text-[15px] font-extrabold text-[#FBF9F5] shadow-[0_8px_22px_rgb(27_59_43_/_0.26)] transition-all hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70"
                        >
                          Ver meu perfil ideal
                          {ARROW}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* TELA 3 — RECOMENDAÇÃO DE PRÉ-LANÇAMENTO */}
        {stage === "recomendacao" && (
          <section className="mx-auto max-w-[1160px] px-4 py-10 sm:px-6 md:py-14" aria-labelledby="pq-rec-title">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold tracking-[0.08em] text-[#C9A86A]">Perfil sugerido · Pré-lançamento</p>
              <h1 id="pq-rec-title" className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.025em] text-[#1B3B2B] sm:text-4xl" style={{ textWrap: "balance" }}>
                {recommendation.headline}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#1B3B2B]/80 sm:text-base">{recommendation.momentTip}</p>
            </div>

            <div className="mt-9 grid items-stretch gap-6 lg:grid-cols-2">
              <article className="flex flex-col justify-between rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-6 shadow-[0_8px_24px_rgb(27_59_43_/_0.05)] sm:p-7">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#1B3B2B]/60">
                    <span className="font-bold text-[#C9A86A]">
                      Sugestão para você · {recommendation.qty} {recommendation.qty === 1 ? "pacote" : "pacotes"}
                    </span>
                    <span>Pré-lançamento</span>
                  </div>
                  <div className="mt-4 grid items-center gap-5 sm:grid-cols-[0.95fr_1.15fr]">
                    <div className="aspect-square w-full overflow-hidden rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5]">
                      <ProductImage src={product.mainImage} alt={product.name} fallbackTitle={product.name} width={460} height={460} className="size-full object-cover" />
                    </div>
                    <div>
                      <h2 className="text-xl font-extrabold text-[#1B3B2B] sm:text-2xl">{product.name}</h2>
                      <p className="mt-1 text-xs font-semibold text-[#C9A86A]">{product.shortDescription}</p>
                      <p className="mt-3 text-sm leading-relaxed text-[#1B3B2B]/80">{recommendation.reason}</p>
                    </div>
                  </div>
                </div>
                <div className="mt-6 border-t border-[#1B3B2B]/12 pt-5">
                  <p className="text-xs font-bold text-[#1B3B2B]">Vendas suspensas até conclusão da ficha técnica oficial</p>
                  <p className="mt-1 text-xs text-[#1B3B2B]/70">
                    Preço, peso líquido definitivo, ingredientes e alergênicos serão divulgados na abertura das vendas.
                  </p>
                  <button
                    type="button"
                    onClick={() => chooseSingle(recommendation.qty)}
                    className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-full border-2 border-[#1B3B2B] bg-[#FBF9F5] px-6 text-sm font-extrabold text-[#1B3B2B] transition-colors hover:bg-[#1B3B2B] hover:text-[#FBF9F5]"
                  >
                    Salvar interesse · {recommendation.qty} {recommendation.qty === 1 ? "pacote" : "pacotes"} de {short}
                  </button>
                </div>
              </article>

              <article className="flex flex-col justify-between rounded-3xl border-2 border-[#C9A86A] bg-[#FBF9F5] p-6 shadow-[0_12px_30px_rgb(27_59_43_/_0.1)] sm:p-7">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-[#C9A86A]">Combinação de 3 pacotes</span>
                    <span className="font-bold text-[#1B3B2B]/60">Pré-lançamento · Personalizável</span>
                  </div>
                  <h2 className="mt-2.5 text-xl font-extrabold text-[#1B3B2B] sm:text-2xl">{short} + uma combinação para conhecer</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#1B3B2B]/80">
                    Dois pacotes de {short} e um item relacionado. Toque em qualquer pacote para personalizar sua lista de aviso.
                  </p>
                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    {kitIds.map((id, slotIdx) => {
                      const isEditing = editingSlot === slotIdx;
                      const kit = findKit(id);
                      return (
                        <button
                          key={`${slotIdx}-${id}`}
                          type="button"
                          onClick={() => setEditingSlot(isEditing ? null : slotIdx)}
                          aria-expanded={isEditing}
                          className={`flex flex-col items-center rounded-2xl border bg-[#FBF9F5] p-2.5 text-center transition-all ${
                            isEditing ? "border-[#C9A86A] ring-2 ring-[#C9A86A]/20" : "border-[#1B3B2B]/12 hover:border-[#C9A86A]/50"
                          }`}
                        >
                          <div className="aspect-square w-full max-w-[92px] overflow-hidden rounded-lg">
                            <ProductImage src={kit?.image ?? product.mainImage} alt={kitTitle(id)} fallbackTitle={kitTitle(id)} width={140} height={140} className="size-full object-cover" />
                          </div>
                          <span className="mt-2 text-xs font-extrabold leading-tight text-[#1B3B2B]">{kitTitle(id)}</span>
                          <span className="mt-0.5 text-[11px] font-semibold text-[#C9A86A]">{isEditing ? "Fechar" : "Trocar"}</span>
                        </button>
                      );
                    })}
                  </div>
                  {editingSlot !== null && (
                    <div className="mt-3 rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-3">
                      <p className="text-xs font-bold text-[#1B3B2B]">Escolha o produto para o pacote {editingSlot + 1}:</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {choices.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setKitIds((prev) => {
                                const copy = [...prev] as [string, string, string];
                                copy[editingSlot] = c.id;
                                return copy;
                              });
                              setEditingSlot(null);
                            }}
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                              kitIds[editingSlot] === c.id ? "border-[#C9A86A] bg-[#1B3B2B] text-[#FBF9F5]" : "border-[#1B3B2B]/12 bg-[#FBF9F5] text-[#1B3B2B] hover:border-[#C9A86A]"
                            }`}
                          >
                            {c.name.replace(/^Lacrê\s+/, "")}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="mt-6 border-t border-[#1B3B2B]/12 pt-5">
                  <p className="text-xs font-bold text-[#1B3B2B]">Receba o aviso com ficha técnica completa no lançamento</p>
                  <p className="mt-1 text-xs text-[#1B3B2B]/80">
                    Correios Grátis para todo o Brasil em qualquer pedido quando as vendas forem liberadas.
                  </p>
                  <button
                    type="button"
                    onClick={chooseKit}
                    className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-full bg-[#1B3B2B] px-6 text-sm font-extrabold text-[#FBF9F5] shadow-[0_8px_20px_rgb(27_59_43_/_0.26)] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70"
                  >
                    Salvar interesse nesta combinação
                  </button>
                </div>
              </article>
            </div>

            <div className="mt-6 text-center">
              <button type="button" onClick={() => goStage("diagnostico")} className="text-xs font-bold text-[#1B3B2B]/70 underline-offset-4 hover:text-[#C9A86A] hover:underline">
                Refazer o quiz
              </button>
            </div>
          </section>
        )}

        {/* TELA 4 — LISTA DE AVISO DO LANÇAMENTO */}
        {stage === "finalizacao" && (
          <section className="mx-auto max-w-[1160px] px-4 py-10 sm:px-6 md:py-14" aria-labelledby="pq-close-title">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-bold tracking-[0.08em] text-[#C9A86A]">Última etapa · Lista de aviso</p>
              <h1 id="pq-close-title" className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.025em] text-[#1B3B2B] sm:text-4xl" style={{ textWrap: "balance" }}>
                Avise-me quando o <em className="font-['Lora',Georgia,serif] font-semibold italic text-[#C9A86A]">{short}</em> abrir vendas
              </h1>
            </div>

            <div className="mt-9 grid items-start gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-10">
              <div className="space-y-6">
                <div className="rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5 shadow-[0_8px_24px_rgb(27_59_43_/_0.05)] sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1B3B2B]/12 pb-4">
                    <h2 className="text-lg font-extrabold text-[#1B3B2B]">Sua seleção de interesse</h2>
                    <span className="text-xs font-bold tabular-nums text-[#1B3B2B]/60">
                      {totalCount} {totalCount === 1 ? "pacote" : "pacotes"} · Pré-lançamento
                    </span>
                  </div>
                  {selectedItems.length === 0 ? (
                    <div className="py-8 text-center">
                      <p className="text-sm text-[#1B3B2B]/70">Nenhum item selecionado ainda.</p>
                      <button type="button" onClick={() => chooseSingle(1)} className="mt-3 inline-flex h-10 items-center justify-center rounded-full bg-[#1B3B2B] px-5 text-xs font-bold text-[#FBF9F5]">
                        Selecionar {short}
                      </button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#1B3B2B]/12">
                      {selectedItems.map((line) => {
                        const kit = findKit(line.id);
                        const title = kit?.title ?? short;
                        const image = kit?.image ?? product.mainImage;
                        return (
                          <li key={line.id} className="flex items-center gap-4 py-4">
                            <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5]">
                              <ProductImage src={image} alt={title} fallbackTitle={title} width={120} height={120} className="size-full object-cover" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-extrabold text-[#1B3B2B]">Lacrê {title}</p>
                              <p className="text-xs text-[#1B3B2B]/60">Pré-lançamento · Preço e rótulo a confirmar</p>
                            </div>
                            <div className="inline-flex items-center rounded-full border border-[#1B3B2B]/12 bg-[#FBF9F5] p-0.5">
                              <button type="button" onClick={() => setSelectedItems((p) => setSelectionQty(p, line.id, line.qty - 1))} aria-label={`Diminuir quantidade de ${title}`} className="inline-flex size-8 items-center justify-center rounded-full text-sm font-bold text-[#1B3B2B] hover:bg-[#FBF9F5]">
                                −
                              </button>
                              <span className="min-w-7 text-center text-xs font-extrabold tabular-nums text-[#1B3B2B]">{line.qty}</span>
                              <button type="button" onClick={() => setSelectedItems((p) => setSelectionQty(p, line.id, Math.min(20, line.qty + 1)))} aria-label={`Aumentar quantidade de ${title}`} className="inline-flex size-8 items-center justify-center rounded-full text-sm font-bold text-[#1B3B2B] hover:bg-[#FBF9F5]">
                                +
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <div className="mt-4 border-t border-[#1B3B2B]/12 pt-4">
                    <p className="text-xs font-bold text-[#1B3B2B]/70">Adicionar outro pré-lançamento à lista:</p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {choices.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedItems((p) => addSelection(p, c.id, 1))}
                          className="rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] px-2.5 py-1.5 text-xs font-semibold text-[#1B3B2B] transition-colors hover:border-[#C9A86A] hover:text-[#C9A86A]"
                        >
                          + {c.name.replace(/^Lacrê\s+/, "")}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5 shadow-[0_10px_28px_rgb(27_59_43_/_0.06)] sm:p-7">
                <p className="text-xs font-extrabold uppercase tracking-[0.06em] text-[#C9A86A]">
                  Vendas suspensas até confirmação do rótulo oficial
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[#1B3B2B]/80">
                  Não abrimos cobrança para alimentos sem ingredientes, tabela nutricional, alergênicos e validade definitivos. Deixe seu e-mail para ser avisado em primeira mão quando o {product.name} for lançado.
                </p>

                {waitlistSaved ? (
                  <div className="mt-5 rounded-2xl border border-[#C9A86A]/25 bg-[#1B3B2B]/[0.05] p-5 text-sm text-[#C9A86A]" role="status">
                    <strong className="block font-extrabold">Preferência salva na lista de aviso!</strong>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#C9A86A]">
                      Assim que a ficha técnica oficial do {product.name} for aprovada e as vendas abrirem, enviaremos um aviso para você.
                    </p>
                  </div>
                ) : (
                  <form onSubmit={handleWaitlistSubmit} className="mt-5 space-y-3">
                    <label htmlFor="pq-waitlist-email" className="block text-sm font-extrabold text-[#1B3B2B]">
                      Seu melhor e-mail
                    </label>
                    <input
                      id="pq-waitlist-email"
                      type="email"
                      required
                      placeholder="seu@email.com.br"
                      value={waitlistEmail}
                      onChange={(e) => setWaitlistEmail(e.target.value)}
                      className="h-12 w-full rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] px-4 text-sm font-medium text-[#1B3B2B] outline-none transition-colors focus:border-[#C9A86A] focus:bg-[#FBF9F5]"
                    />
                    <button
                      type="submit"
                      disabled={selectedItems.length === 0}
                      className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-[#1B3B2B] px-7 text-[15px] font-extrabold text-[#FBF9F5] shadow-[0_10px_22px_rgb(27_59_43_/_0.28)] transition-all hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 disabled:opacity-45"
                    >
                      Salvar interesse e avisar no lançamento
                      {ARROW}
                    </button>
                  </form>
                )}

                <div className="mt-6 border-t border-[#1B3B2B]/12 pt-5">
                  <p className="text-xs font-bold text-[#1B3B2B]">Quer pedir Lacrê hoje mesmo?</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#1B3B2B]/70">
                    Nossa linha oficial de Morango Lacrente com Chocolate (7 sabores · 250 g) já está disponível com Correios Grátis para todo o Brasil.
                  </p>
                  <div className="mt-3 flex flex-col gap-2">
                    <Link
                      to="/quizz"
                      className="inline-flex h-11 w-full items-center justify-center rounded-full bg-[#1B3B2B] px-6 text-xs font-extrabold text-[#FBF9F5] transition-colors hover:bg-[#C9A86A] hover:text-[#1B3B2B]"
                    >
                      Fazer quizz da linha de Morango (disponível hoje)
                    </Link>
                    <a
                      href="/#comprar"
                      className="inline-flex h-10 w-full items-center justify-center rounded-full border border-[#1B3B2B]/12 bg-[#FBF9F5] px-6 text-xs font-bold text-[#1B3B2B] transition-colors hover:border-[#C9A86A] hover:text-[#C9A86A]"
                    >
                      Ver os 7 sabores de Morango na página inicial
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* A experiência — mídia central + 3 sensações */}
      <section className="border-t border-[#1B3B2B]/12 bg-[#1B3B2B]/[0.04] py-14 md:py-20" aria-labelledby="pq-sensacao-title">
        <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold tracking-[0.08em] text-[#C9A86A]">A experiência</p>
            <h2 id="pq-sensacao-title" className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-[#1B3B2B] sm:text-4xl" style={{ textWrap: "balance" }}>
              {media.sensationTitle.before}
              <em className="font-['Lora',Georgia,serif] font-semibold italic text-[#C9A86A]">{media.sensationTitle.italic}</em>
              {media.sensationTitle.after}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#1B3B2B]/80 sm:text-base">{media.sensationLead}</p>
          </div>

          <div className="mx-auto mt-8 max-w-lg">
            <div className="relative aspect-square w-full overflow-hidden rounded-3xl border border-[#1B3B2B]/12 bg-[#1B3B2B] shadow-[0_12px_30px_rgb(27_59_43_/_0.12)]">
              {media.sensationMedia.type === "video" ? (
                <>
                  <video ref={sensationVideoRef} src={media.sensationMedia.src} poster={media.sensationMedia.poster} autoPlay muted={sensationMuted} playsInline loop preload="metadata" aria-label={media.sensationMedia.caption} className="size-full object-cover" />
                  <button type="button" onClick={() => toggleVideo(sensationVideoRef, sensationMuted, setSensationMuted)} aria-pressed={!sensationMuted} className="absolute bottom-4 right-4 inline-flex h-10 items-center gap-1.5 rounded-full bg-[#FBF9F5]/95 px-4 text-xs font-bold text-[#1B3B2B] shadow-sm transition-colors hover:bg-[#FBF9F5]">
                    {sensationMuted ? "Ouvir" : "Som ligado"}
                  </button>
                </>
              ) : (
                <ProductImage src={media.sensationMedia.src} alt={media.sensationMedia.caption} fallbackTitle={product.name} width={1000} height={1000} className="size-full object-cover" />
              )}
            </div>
            <p className="mt-3 text-center text-sm text-[#1B3B2B]/80">{media.sensationCaption}</p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {product.experienceCards.map((card) => (
              <article key={card.num} className="flex flex-col overflow-hidden rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] shadow-[0_6px_20px_rgb(27_59_43_/_0.04)]">
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#FBF9F5]">
                  <ProductImage src={card.image} alt={card.alt} fallbackTitle={card.title} width={800} height={600} className="size-full object-cover" />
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

      {/* Como é feito */}
      <section className="bg-[#1B3B2B] py-14 text-[#FBF9F5] md:py-20" aria-labelledby="pq-como-title">
        <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
          <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
            <div className="relative overflow-hidden rounded-3xl border border-[#FBF9F5]/15 bg-[#1B3B2B] shadow-[0_18px_40px_rgb(27_59_43_/_0.3)]">
              <div className="aspect-video w-full overflow-hidden lg:aspect-[4/3]">
                {activeStep.type === "video" ? (
                  <video key={activeStep.src} src={activeStep.src} poster={activeStep.poster} autoPlay muted={processMuted} playsInline loop preload="metadata" aria-label={`Vídeo da etapa ${activeStep.title}`} className="size-full object-cover" />
                ) : (
                  <ProductImage src={activeStep.src} alt={activeStep.alt} fallbackTitle={activeStep.title} width={960} height={720} className="size-full object-cover" />
                )}
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-[#FBF9F5]/10 bg-[#1B3B2B]/95 px-5 py-3.5 text-xs sm:text-sm">
                <span className="font-bold text-[#FBF9F5]/80">{activeStep.badge}</span>
                {activeStep.type === "video" && (
                  <button type="button" onClick={() => setProcessMuted((m) => !m)} aria-pressed={!processMuted} className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[#FBF9F5]/20 px-3 text-xs font-bold text-[#FBF9F5] transition-colors hover:bg-[#FBF9F5]/10">
                    {processMuted ? "Ouvir vídeo" : "Som ligado"}
                  </button>
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold tracking-[0.08em] text-[#FBF9F5]/80">Como é feito</p>
              <h2 id="pq-como-title" className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-[#FBF9F5] sm:text-4xl" style={{ textWrap: "balance" }}>
                {media.processTitle.before}
                <em className="font-['Lora',Georgia,serif] font-semibold italic text-[#FBF9F5]/80">{media.processTitle.italic}</em>
                {media.processTitle.after}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#FBF9F5]/80 sm:text-base">{product.howItIsMade.lead}</p>
              <ol className="mt-6 space-y-2.5" role="list">
                {steps.map((item, idx) => {
                  const isActive = idx === processIdx;
                  return (
                    <li key={item.step}>
                      <button
                        type="button"
                        onClick={() => setProcessIdx(idx)}
                        aria-pressed={isActive}
                        className={`flex w-full items-start gap-3.5 rounded-2xl border p-4 text-left transition-all ${isActive ? "border-[#FBF9F5]/50 bg-[#FBF9F5]/12 text-[#FBF9F5]" : "border-[#FBF9F5]/10 bg-[#FBF9F5]/[0.03] text-[#FBF9F5]/80 hover:border-[#FBF9F5]/25 hover:bg-[#FBF9F5]/[0.07]"}`}
                      >
                        <span className={`mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tabular-nums ${isActive ? "bg-[#1B3B2B] text-[#FBF9F5]" : "bg-[#FBF9F5]/12 text-[#FBF9F5]/80"}`}>{item.step}</span>
                        <span className="block">
                          <strong className="block text-sm font-extrabold text-[#FBF9F5] sm:text-[15px]">{item.title}</strong>
                          <span className="mt-1 block text-xs leading-relaxed text-[#FBF9F5]/75 sm:text-[13px]">{item.description}</span>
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

      {/* Pré-lançamento — sem avaliações inventadas */}
      <section className="bg-[#FBF9F5] py-14 md:py-16" aria-labelledby="pq-lancamento-title">
        <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold tracking-[0.08em] text-[#C9A86A]">Pré-lançamento transparente</p>
            <h2 id="pq-lancamento-title" className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-[#1B3B2B] sm:text-4xl">
              Seja um dos <em className="font-['Lora',Georgia,serif] font-semibold italic text-[#C9A86A]">primeiros</em> a saber.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#1B3B2B]/70 sm:text-base">
              O {short} está em validação de ficha técnica. As avaliações reais deste produto serão publicadas aqui somente após a entrega dos primeiros pedidos.
            </p>
          </div>
          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {product.highlights.slice(0, 3).map((h, idx) => (
              <div key={h} className="flex flex-col rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-6">
                <span className="text-xs font-extrabold tabular-nums text-[#C9A86A]">0{idx + 1}</span>
                <p className="mt-3 text-[15px] font-bold leading-relaxed text-[#1B3B2B]">{h}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Comparativo de proposta + momentos */}
      <section className="border-t border-[#1B3B2B]/12 bg-[#FBF9F5] py-14 md:py-16" aria-labelledby="pq-compare-title">
        <div className="mx-auto max-w-[1000px] px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold tracking-[0.08em] text-[#C9A86A]">Diferenças de proposta</p>
            <h2 id="pq-compare-title" className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-[#1B3B2B] sm:text-3xl">
              {media.compareTitle.before}
              <em className="font-['Lora',Georgia,serif] font-semibold italic text-[#C9A86A]">{media.compareTitle.italic}</em>
              {media.compareTitle.after}
            </h2>
            <p className="mt-2.5 text-sm text-[#1B3B2B]/70 sm:text-base">{media.compareLead}</p>
          </div>
          <div className="mt-8 overflow-x-auto rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5]">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#1B3B2B]/12 bg-[#FBF9F5]">
                  <th scope="col" className="px-5 py-3.5 font-bold text-[#1B3B2B]/60">Característica</th>
                  <th scope="col" className="bg-[#1B3B2B]/[0.04] px-5 py-3.5 font-extrabold text-[#C9A86A]">{product.name}</th>
                  <th scope="col" className="px-5 py-3.5 font-bold text-[#1B3B2B]/70">{media.competitor}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1B3B2B]/12">
                {media.compareRows.map((row) => (
                  <tr key={row.label}>
                    <th scope="row" className="px-5 py-3.5 font-bold text-[#1B3B2B]">{row.label}</th>
                    <td className="bg-[#1B3B2B]/[0.04] px-5 py-3.5 font-semibold text-[#1B3B2B]">{row.lacre}</td>
                    <td className="px-5 py-3.5 text-[#1B3B2B]/70">{row.other}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {product.consumptionMoments.map((m, idx) => (
              <div key={m.title} className="rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5">
                <p className="text-xs font-extrabold tabular-nums text-[#C9A86A]">0{idx + 1}</p>
                <h3 className="mt-2 text-base font-extrabold text-[#1B3B2B]">{m.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[#1B3B2B]/70">{m.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Perguntas frequentes + chamada final */}
      <section className="border-t border-[#1B3B2B]/12 bg-[#FBF9F5] py-14 md:py-16" aria-labelledby="pq-faq-title">
        <div className="mx-auto max-w-[820px] px-4 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-bold tracking-[0.08em] text-[#C9A86A]">Dúvidas</p>
            <h2 id="pq-faq-title" className="mt-2 text-2xl font-extrabold tracking-[-0.02em] text-[#1B3B2B] sm:text-3xl">Perguntas frequentes</h2>
          </div>
          <div className="mt-8 space-y-3">
            {product.faqs.map((item) => (
              <details key={item.question} className="group rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-bold text-[#1B3B2B] marker:content-none">
                  <span>{item.question}</span>
                  <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-[#FBF9F5] text-[#C9A86A] transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 border-t border-[#1B3B2B]/12 pt-3 text-sm leading-relaxed text-[#1B3B2B]/80">{item.answer}</p>
              </details>
            ))}
          </div>

          <div className="mt-12 rounded-3xl bg-[#1B3B2B] p-8 text-center text-[#FBF9F5] sm:p-10">
            <h2 className="text-2xl font-extrabold leading-tight sm:text-3xl" style={{ textWrap: "balance" }}>
              {media.finalTitle.before}
              <em className="font-['Lora',Georgia,serif] italic text-[#FBF9F5]/80">{media.finalTitle.italic}</em>
              {media.finalTitle.after}
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#FBF9F5]/80 sm:text-base">
              Responda ao quiz de pré-lançamento ou conheça os 7 sabores de Morango disponíveis para compra hoje.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={() => goStage("diagnostico")} className="inline-flex h-12 items-center justify-center rounded-full bg-[#1B3B2B] px-7 text-sm font-extrabold text-[#FBF9F5] transition-colors hover:bg-[#C9A86A] hover:text-[#1B3B2B]">
                Começar o quiz
              </button>
              <Link to="/produtos" className="inline-flex h-12 items-center justify-center rounded-full border border-[#FBF9F5]/25 px-6 text-sm font-bold text-[#FBF9F5] transition-colors hover:bg-[#FBF9F5]/10">
                Ver catálogo completo
              </Link>
            </div>
          </div>

          <div className="mt-12">
            <p className="text-center text-xs font-bold tracking-[0.08em] text-[#C9A86A]">Descubra também</p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {related.map((r) => (
                <Link key={r.slug} to="/quizz/$slug" params={{ slug: r.slug }} className="group overflow-hidden rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] transition-shadow hover:shadow-[0_10px_24px_rgb(27_59_43_/_0.08)]">
                  <ProductImage src={r.mainImage} alt={r.name} fallbackTitle={r.name} width={300} height={300} className="aspect-square w-full object-cover" />
                  <p className="p-3 text-xs font-extrabold text-[#1B3B2B] group-hover:text-[#C9A86A]">{r.name}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </StoreChrome>
  );
}
