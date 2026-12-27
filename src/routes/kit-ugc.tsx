import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDown,
  Camera,
  Check,
  Menu,
  Play,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { ProductImage } from "@/components/store/ProductImage";
import {
  addToStoreCart,
  ensureStoreCartAssets,
  openStoreCart,
} from "@/components/store/StoreChrome";
import { VideoShowcaseSection } from "@/components/kit-ugc/VideoShowcaseSection";
import { GamifiedUnlockSection } from "@/components/kit-ugc/GamifiedUnlockSection";
import {
  FREE_SHIPPING_THRESHOLD,
  KIT_CONFIG,
  type CollectionProduct,
} from "@/lib/kit-ugc-config";
import { formatBRL, loadCart, summarize } from "@/lib/cart";
import { COMPANY_INFO } from "@/lib/company";
import { FooterFiscalInfo } from "@/components/store/FooterFiscalInfo";
import { absUrl } from "@/lib/site-url";

export const Route = createFileRoute("/kit-ugc")({
  head: () => ({
    meta: [
      { title: "Kit UGC com IA · Lacrê — Nova Coleção Atelier & Playbook Gratuito" },
      {
        name: "description",
        content:
          "Conheça a nova Coleção Atelier Lacrê (Cesta Branca Atelier e 5 complementos gourmet) e desbloqueie grátis o Kit UGC com IA: 8 capítulos, 27 passos, 18 prompts prontos e 12 vídeos reais de prova social.",
      },
      { property: "og:title", content: "Kit UGC com IA · Lacrê — Nova Coleção & Playbook Gratuito" },
      {
        property: "og:description",
        content:
          "Transforme uma foto da Cesta Branca Atelier em vídeos verticais com cara de campanha de luxo — mesmo sem aparecer e sem câmera cara.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: absUrl("/lacre/presentes/carta-secreta-macro.webp") },
      { name: "twitter:image", content: absUrl("/lacre/presentes/carta-secreta-macro.webp") },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: KitUgcPage,
});

function scrollToSection(id: string) {
  if (typeof document === "undefined") return;
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "start" });
}

function ComplementaryProductCard({
  product,
  recentlyAdded,
  onAddToCart,
  onUseInKit,
}: {
  product: CollectionProduct;
  recentlyAdded: boolean;
  onAddToCart: (cartId: string, name: string) => void;
  onUseInKit: (productId: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const activeSrc = hovered && product.secondaryImage ? product.secondaryImage : product.image;

  return (
    <article
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group flex flex-col overflow-hidden rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgb(27_59_43_/_0.08)]"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-[#1B3B2B]/12 bg-[#FBF9F5]">
        <ProductImage
          src={activeSrc}
          alt={product.alt}
          fallbackTitle={product.shortName}
          width={800}
          height={600}
          className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
        />
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-medium text-[#1B3B2B]/60">{product.desireAnchor}</p>

        <h3 className="mt-1.5 text-lg font-extrabold leading-snug text-[#1B3B2B]">
          {product.name}
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-[#1B3B2B]/70">{product.description}</p>

        <div className="mt-auto pt-5">
          <div className="flex items-baseline justify-between gap-2 border-t border-[#1B3B2B]/12 pt-4">
            <div className="tabular-nums">
              <span className="text-xl font-extrabold text-[#1B3B2B]">
                {formatBRL(product.price)}
              </span>
              <span className="mt-0.5 block text-xs text-[#1B3B2B]/60">
                {product.freeShippingEligible
                  ? "Frete Grátis garantido · até 5x"
                  : `ou 5x de ${formatBRL(product.price / 5)} sem juros`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onUseInKit(product.id)}
              className="shrink-0 whitespace-nowrap text-xs font-semibold text-[#C9A86A] underline-offset-4 transition-colors hover:underline"
            >
              Usar no Kit
            </button>
          </div>

          <button
            type="button"
            onClick={() => onAddToCart(product.cartId, product.shortName)}
            className={`mt-4 inline-flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-sm font-bold transition-colors ${
              recentlyAdded
                ? "bg-[#1B3B2B] text-[#FBF9F5]"
                : "bg-[#1B3B2B] text-[#FBF9F5] hover:bg-[#C9A86A] hover:text-[#1B3B2B]"
            }`}
          >
            {recentlyAdded ? (
              <>
                <Check className="size-4" aria-hidden="true" />
                Adicionado à sacola
              </>
            ) : (
              <>
                <ShoppingBag className="size-4" aria-hidden="true" />
                Adicionar à sacola
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

function KitUgcPage() {
  const [cartCount, setCartCount] = useState(0);
  const [cartSubtotal, setCartSubtotal] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [heroImageMode, setHeroImageMode] = useState<"macro" | "aberta">("macro");
  const [selectedAngleIdx, setSelectedAngleIdx] = useState(0);
  const [selectedUnlockProductId, setSelectedUnlockProductId] = useState(
    KIT_CONFIG.heroProduct.id,
  );
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [cartToast, setCartToast] = useState<string | null>(null);

  useEffect(() => {
    ensureStoreCartAssets();
    const sync = () => {
      const state = loadCart();
      const summary = summarize(state.items);
      setCartCount(summary.count);
      setCartSubtotal(summary.subtotal);
    };
    sync();

    const onUpdated = () => sync();
    window.addEventListener("lacre:cart-updated", onUpdated);
    window.addEventListener("storage", onUpdated);
    return () => {
      window.removeEventListener("lacre:cart-updated", onUpdated);
      window.removeEventListener("storage", onUpdated);
    };
  }, []);

  const handleAddProductToCart = useCallback((cartId: string, label: string) => {
    addToStoreCart(cartId, 1);
    setRecentlyAddedId(cartId);
    setCartToast(`${label} adicionado à sua sacola Lacrê.`);
    setTimeout(() => {
      setRecentlyAddedId((curr) => (curr === cartId ? null : curr));
    }, 2200);
    setTimeout(() => {
      setCartToast((curr) => (curr?.startsWith(label) ? null : curr));
    }, 3200);
  }, []);

  const handleSelectForKit = useCallback((productId: string) => {
    setSelectedUnlockProductId(productId);
    scrollToSection("unlock");
  }, []);

  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - cartSubtotal);
  const freeShippingProgress = Math.min(100, (cartSubtotal / FREE_SHIPPING_THRESHOLD) * 100);
  const activeAngle =
    KIT_CONFIG.creatorAngles[selectedAngleIdx] ?? KIT_CONFIG.creatorAngles[0];

  const heroProduct = KIT_CONFIG.heroProduct;
  const heroProductImage =
    heroImageMode === "aberta" && heroProduct.secondaryImage
      ? heroProduct.secondaryImage
      : heroProduct.image;

  return (
    <div className="flex min-h-screen flex-col bg-[#FBF9F5] text-[#1B3B2B]">
      {/* 1. CABEÇALHO LIMPO (Navbar — contrato exato de 3 zonas) */}
      <header className="sticky top-0 z-40 border-b border-[#1B3B2B]/12 bg-[#FBF9F5]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1160px] items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zona 1: Logo Lacrê */}
          <a
            href="/"
            className="shrink-0 whitespace-nowrap"
            aria-label="Lacrê — página inicial"
          >
            <img
              src="/logo-lacre.png"
              alt="Lacrê"
              width={120}
              height={34}
              className="h-8 w-auto sm:h-[34px]"
            />
          </a>

          {/* Zona 2: Links de âncora suaves */}
          <nav
            aria-label="Navegação da página"
            className="hidden items-center gap-7 text-sm font-medium text-[#1B3B2B] md:flex"
          >
            <a
              href="#colecao"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("colecao");
              }}
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#C9A86A]"
            >
              Coleção
            </a>
            <a
              href="#showcase"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("showcase");
              }}
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#C9A86A]"
            >
              Showcase
            </a>
            <a
              href="#inside"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("inside");
              }}
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#C9A86A]"
            >
              Por dentro do kit
            </a>
            <a
              href="#unlock"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("unlock");
              }}
              className="shrink-0 whitespace-nowrap transition-colors hover:text-[#C9A86A]"
            >
              Garantir o kit
            </a>
          </nav>

          {/* Zona 3: Ação primária + sacola */}
          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => openStoreCart()}
              aria-label={`Abrir sacola (${cartCount} ${cartCount === 1 ? "item" : "itens"})`}
              className="relative inline-flex size-10 items-center justify-center rounded-full text-[#1B3B2B] transition-colors hover:bg-[#1B3B2B]/5"
            >
              <ShoppingBag className="size-5" aria-hidden="true" />
              <span className="js-cart-widget-amount absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1B3B2B] px-1 text-[11px] font-bold tabular-nums text-[#1B3B2B]">
                {cartCount}
              </span>
            </button>

            <a
              href="#unlock"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("unlock");
              }}
              className="hidden h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-[#1B3B2B] px-5 text-xs font-bold text-[#FBF9F5] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 sm:inline-flex"
            >
              Garantir kit grátis
            </a>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
              className="inline-flex size-10 items-center justify-center rounded-full text-[#1B3B2B] transition-colors hover:bg-[#1B3B2B]/5 md:hidden"
            >
              {menuOpen ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <Menu className="size-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Menu Mobile */}
        {menuOpen && (
          <nav
            aria-label="Menu mobile"
            className="flex flex-col border-t border-[#1B3B2B]/12 bg-[#FBF9F5] px-5 py-3 text-sm font-medium md:hidden"
          >
            {[
              { id: "colecao", label: "Coleção" },
              { id: "showcase", label: "Showcase" },
              { id: "inside", label: "Por dentro do kit" },
              { id: "unlock", label: "Garantir o kit" },
            ].map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  setMenuOpen(false);
                  scrollToSection(item.id);
                }}
                className="py-3 text-[#1B3B2B] transition-colors hover:text-[#C9A86A]"
              >
                {item.label}
              </a>
            ))}
            <a
              href="/"
              className="border-t border-[#1B3B2B]/12 py-3 text-[#1B3B2B]/70 hover:text-[#C9A86A]"
            >
              Voltar para loja Lacrê
            </a>
          </nav>
        )}
      </header>

      {/* Feedback discreto ao adicionar na sacola */}
      {cartToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-2xl border border-[#1B3B2B]/12 bg-[#1B3B2B] px-4 py-3 text-xs font-semibold text-[#FBF9F5] shadow-xl"
        >
          <Check className="size-4 text-[#C9A86A]" aria-hidden="true" />
          <span>{cartToast}</span>
          <button
            type="button"
            onClick={() => openStoreCart()}
            className="ml-1 whitespace-nowrap font-bold text-[#FBF9F5]/80 underline"
          >
            Ver sacola
          </button>
        </div>
      )}

      <main className="flex-1">
        {/* 2. HERO SECTION (Estilo E-Commerce Boutique + Gancho UGC) */}
        <section className="mx-auto max-w-[1160px] px-4 pb-14 pt-8 sm:px-6 md:pb-20 md:pt-12">
          <div className="grid items-stretch gap-8 lg:grid-cols-[1.12fr_0.88fr] lg:gap-12">
            {/* Coluna editorial de promessa */}
            <div className="flex flex-col justify-center">
              <p className="text-xs font-bold tracking-[0.06em] text-[#C9A86A]">
                {KIT_CONFIG.heroKicker}
              </p>

              <h1
                className="mt-3 text-[clamp(2.35rem,4.4vw,3.65rem)] font-extrabold leading-[1.04] tracking-[-0.03em] text-[#1B3B2B]"
                style={{ textWrap: "balance" }}
              >
                Kit UGC com IA{" "}
                <span className="text-[#C9A86A]" aria-hidden="true">
                  ·
                </span>{" "}
                <em className="font-['Lora',Georgia,serif] font-bold italic text-[#C9A86A]">
                  Lacrê
                </em>
              </h1>

              <p className="mt-4 text-sm font-semibold text-[#1B3B2B]/80 tabular-nums sm:text-[15px]">
                {KIT_CONFIG.metricsLine}
              </p>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#1B3B2B]/70 sm:text-[17px]">
                {KIT_CONFIG.heroSubcopy}
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={() => scrollToSection("unlock")}
                  className="inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full bg-[#1B3B2B] px-7 text-sm font-bold text-[#FBF9F5] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70"
                >
                  Garantir kit grátis
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection("showcase")}
                  className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#1B3B2B]/20 bg-[#FBF9F5] px-6 text-sm font-bold text-[#1B3B2B] transition-colors hover:border-[#C9A86A] hover:text-[#C9A86A]"
                >
                  <Play className="size-4 fill-current" aria-hidden="true" />
                  Ver showcase
                </button>
              </div>

              {/* Prova de valor prática sem poluição */}
              <div className="mt-8 grid grid-cols-3 gap-4 border-t border-[#1B3B2B]/12 pt-6 text-left">
                <div>
                  <p className="text-lg font-extrabold text-[#1B3B2B] tabular-nums sm:text-xl">
                    10 min
                  </p>
                  <p className="mt-0.5 text-xs leading-snug text-[#1B3B2B]/60">
                    Da foto estática ao vídeo 9:16 pronto
                  </p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-[#1B3B2B] tabular-nums sm:text-xl">
                    12 provas
                  </p>
                  <p className="mt-0.5 text-xs leading-snug text-[#1B3B2B]/60">
                    Vídeos reais feitos com IA abaixo
                  </p>
                </div>
                <div>
                  <p className="text-lg font-extrabold text-[#1B3B2B] tabular-nums sm:text-xl">
                    R$ 0,00
                  </p>
                  <p className="mt-0.5 text-xs leading-snug text-[#1B3B2B]/60">
                    Playbook gratuito em 3 passos
                  </p>
                </div>
              </div>
            </div>

            {/* Coluna visual âncora: Cesta Branca Atelier em macro + acesso rápido ao vídeo */}
            <div className="relative overflow-hidden rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] shadow-[0_12px_32px_rgb(27_59_43_/_0.07)]">
              <ProductImage
                src={heroProduct.image}
                alt={heroProduct.alt}
                fallbackTitle={heroProduct.shortName}
                width={1200}
                height={1200}
                loading="eager"
                className="h-full min-h-[340px] w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#1B3B2B]/85 via-[#1B3B2B]/45 to-transparent"
              />
              <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-4 text-[#FBF9F5]">
                <div>
                  <p className="text-[11px] font-semibold text-[#FBF9F5]/90">
                    Peça destaque da Coleção Atelier
                  </p>
                  <p className="mt-0.5 text-base font-extrabold leading-snug sm:text-lg">
                    {heroProduct.shortName}
                  </p>
                  <p className="mt-0.5 text-xs text-[#FBF9F5]/80 tabular-nums">
                    {formatBRL(heroProduct.price)} · Frete Grátis incluso
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => scrollToSection("colecao")}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#FBF9F5] px-4 text-xs font-bold text-[#1B3B2B] transition-colors hover:bg-[#1B3B2B]/5"
                >
                  Ver peça
                  <ArrowDown className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 3. COLEÇÃO NOVA (PRODUTO PRINCIPAL + 5 COMPLEMENTOS) */}
        <section
          id="colecao"
          aria-labelledby="colecao-heading"
          className="scroll-mt-20 border-t border-[#1B3B2B]/12 bg-[#FBF9F5] py-16 md:py-20"
        >
          <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-bold tracking-[0.06em] text-[#C9A86A]">
                  Coleção Atelier Lacrê · Edição Gourmet
                </p>
                <h2
                  id="colecao-heading"
                  className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.025em] text-[#1B3B2B] sm:text-3xl md:text-[2.15rem]"
                  style={{ textWrap: "balance" }}
                >
                  Peças criadas para{" "}
                  <em className="font-['Lora',Georgia,serif] font-bold italic text-[#C9A86A]">
                    impressionar no presente
                  </em>{" "}
                  e parar o feed na câmera.
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-[#1B3B2B]/70">
                  Cada peça combina acabamento de confeitaria boutique com textura macro irresistível
                  — pronta para presentear quem você ama ou servir como protagonista dos seus vídeos
                  UGC.
                </p>
              </div>

              {/* Barra inteligente de frete grátis acima de R$ 97,00 */}
              <div className="w-full max-w-sm rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] px-4 py-3.5">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="text-[#1B3B2B]">
                    {remainingForFreeShipping === 0 && cartSubtotal > 0
                      ? "Frete Grátis liberado na sua sacola"
                      : "Frete Grátis acima de R$ 97,00"}
                  </span>
                  <span className="font-bold text-[#C9A86A] tabular-nums">
                    {cartSubtotal > 0
                      ? remainingForFreeShipping === 0
                        ? "100%"
                        : `Faltam ${formatBRL(remainingForFreeShipping)}`
                      : "Todo Brasil"}
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#1B3B2B]/[0.04]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      remainingForFreeShipping === 0 && cartSubtotal > 0
                        ? "bg-[#C9A86A]"
                        : "bg-[#C9A86A]"
                    }`}
                    style={{
                      width: `${cartSubtotal > 0 ? Math.max(10, freeShippingProgress) : 0}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* PRODUTO PRINCIPAL — Card Hero Destaque */}
            <article className="mt-8 grid items-stretch overflow-hidden rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] shadow-[0_8px_24px_rgb(27_59_43_/_0.05)] lg:grid-cols-[1.08fr_1fr]">
              <div className="group relative overflow-hidden bg-[#FBF9F5]">
                <ProductImage
                  src={heroProductImage}
                  alt={heroProduct.alt}
                  fallbackTitle={heroProduct.shortName}
                  width={1200}
                  height={900}
                  className="h-full min-h-[300px] w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
                {heroProduct.secondaryImage && (
                  <div className="absolute bottom-4 left-4 flex items-center gap-1 rounded-xl bg-[#FBF9F5]/92 p-1 shadow-sm backdrop-blur-xs">
                    <button
                      type="button"
                      onClick={() => setHeroImageMode("macro")}
                      className={`h-8 whitespace-nowrap rounded-lg px-3 text-xs font-bold transition-colors ${
                        heroImageMode === "macro"
                          ? "bg-[#1B3B2B] text-[#FBF9F5]"
                          : "text-[#1B3B2B] hover:bg-[#1B3B2B]/5"
                      }`}
                    >
                      Foto macro
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeroImageMode("aberta")}
                      className={`h-8 whitespace-nowrap rounded-lg px-3 text-xs font-bold transition-colors ${
                        heroImageMode === "aberta"
                          ? "bg-[#1B3B2B] text-[#FBF9F5]"
                          : "text-[#1B3B2B] hover:bg-[#1B3B2B]/5"
                      }`}
                    >
                      Caixa aberta
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
                <p className="text-xs font-bold text-[#C9A86A]">
                  Destaque da coleção · {heroProduct.desireAnchor}
                </p>

                <h3
                  className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-[#1B3B2B] sm:text-3xl"
                  style={{ textWrap: "balance" }}
                >
                  {heroProduct.name}
                </h3>

                <p className="mt-3 text-[15px] leading-relaxed text-[#1B3B2B]/70">
                  {heroProduct.description}
                </p>

                <div className="mt-6 border-y border-[#1B3B2B]/12 py-5">
                  <div className="flex flex-wrap items-baseline gap-3 tabular-nums">
                    <span className="text-3xl font-extrabold text-[#1B3B2B]">
                      {formatBRL(heroProduct.price)}
                    </span>
                    <span className="text-sm font-semibold text-[#C9A86A]">
                      Frete Grátis incluso
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#1B3B2B]/60 tabular-nums">
                    No Pix ou em até 5x de {formatBRL(heroProduct.price / 5)} sem juros · Acima de
                    R$ 97,00 o envio é por conta da Lacrê.
                  </p>
                </div>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() =>
                      handleAddProductToCart(heroProduct.cartId, heroProduct.shortName)
                    }
                    className={`inline-flex h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-6 text-sm font-bold text-[#FBF9F5] transition-colors ${
                      recentlyAddedId === heroProduct.cartId
                        ? "bg-[#1B3B2B]"
                        : "bg-[#1B3B2B] hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70"
                    }`}
                  >
                    {recentlyAddedId === heroProduct.cartId ? (
                      <>
                        <Check className="size-4" aria-hidden="true" />
                        Adicionado à sacola
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="size-4" aria-hidden="true" />
                        Adicionar à sacola · {formatBRL(heroProduct.price)}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectForKit(heroProduct.id)}
                    className="inline-flex h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[#1B3B2B]/20 bg-[#FBF9F5] px-5 text-sm font-bold text-[#1B3B2B] transition-colors hover:border-[#C9A86A] hover:text-[#C9A86A]"
                  >
                    <Sparkles className="size-4" aria-hidden="true" />
                    Criar vídeo desta peça
                  </button>
                </div>
              </div>
            </article>

            {/* PRODUTOS COMPLEMENTARES — Grade cross-sell */}
            <div className="mt-10">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h3 className="text-xl font-extrabold text-[#1B3B2B]">
                    Complementos da Coleção Atelier
                  </h3>
                  <p className="mt-1 text-sm text-[#1B3B2B]/70">
                    Monte sua cesta, complete o frete grátis ou amplie seu catálogo de vídeos macro.
                  </p>
                </div>
                <p className="text-xs font-medium text-[#1B3B2B]/60 tabular-nums">
                  5 peças complementares · Envio para todo o Brasil
                </p>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {KIT_CONFIG.complementaryProducts.map((product) => (
                  <ComplementaryProductCard
                    key={product.id}
                    product={product}
                    recentlyAdded={recentlyAddedId === product.cartId}
                    onAddToCart={handleAddProductToCart}
                    onUseInKit={handleSelectForKit}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4. SHOWCASE DE VÍDEOS (#showcase) — 12 vídeos reais feitos com IA */}
        <VideoShowcaseSection onJumpToUnlock={() => scrollToSection("unlock")} />

        {/* 5. POR DENTRO DO KIT (#inside) */}
        <section
          id="inside"
          aria-labelledby="inside-heading"
          className="scroll-mt-20 border-t border-[#1B3B2B]/12 bg-[#FBF9F5] py-16 md:py-20"
        >
          <div className="mx-auto max-w-[1160px] px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-[0.06em] text-[#C9A86A]">
                Por dentro do Kit · 8 capítulos · 27 passos · 18 prompts
              </p>
              <h2
                id="inside-heading"
                className="mt-2 text-2xl font-extrabold leading-tight tracking-[-0.025em] text-[#1B3B2B] sm:text-3xl md:text-[2.15rem]"
                style={{ textWrap: "balance" }}
              >
                De uma única foto a um{" "}
                <em className="font-['Lora',Georgia,serif] font-bold italic text-[#C9A86A]">
                  vídeo vertical pronto
                </em>
                .
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-[#1B3B2B]/70">
                Nada de teoria solta. Cada capítulo resolve exatamente uma etapa visual para você
                sair de uma foto limpa da Lacrê até um vídeo de 10 segundos com cara de campanha de
                luxo — usando prompts copia-e-cola.
              </p>
            </div>

            {/* Bloco visual de referência: Ângulos do criador + Mini timeline horizontal das 3 batidas */}
            <div className="mt-10 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              {/* Painel 1: Ângulos de referência do criador */}
              <div className="rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-6 sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#C9A86A]">Referência de câmera</p>
                    <h3 className="mt-1 text-lg font-extrabold text-[#1B3B2B]">
                      Ângulos de referência do criador
                    </h3>
                  </div>
                  <Camera className="size-5 shrink-0 text-[#C9A86A]" aria-hidden="true" />
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {KIT_CONFIG.creatorAngles.map((angle, idx) => {
                    const active = selectedAngleIdx === idx;
                    return (
                      <button
                        key={angle.code}
                        type="button"
                        onClick={() => setSelectedAngleIdx(idx)}
                        className={`flex flex-col rounded-xl border p-3.5 text-left transition-colors ${
                          active
                            ? "border-[#C9A86A] bg-[#1B3B2B]/[0.04]"
                            : "border-[#1B3B2B]/12 bg-[#FBF9F5]/60 hover:border-[#C9A86A]/40"
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold tabular-nums">
                          <span className={active ? "text-[#C9A86A]" : "text-[#1B3B2B]/60"}>
                            Ângulo {angle.code}
                          </span>
                          <span className="text-[#1B3B2B]/60">9:16</span>
                        </div>
                        <p className="mt-2 text-xs font-bold leading-snug text-[#1B3B2B]">
                          {angle.label}
                        </p>
                        <p className="mt-1 text-[11px] text-[#1B3B2B]/70">{angle.framing}</p>
                      </button>
                    );
                  })}
                </div>

                {activeAngle && (
                  <div className="mt-5 border-t border-[#1B3B2B]/12 pt-4 text-sm">
                    <p className="text-xs font-bold text-[#1B3B2B]">
                      Função do Ângulo {activeAngle.code} ({activeAngle.label})
                    </p>
                    <p className="mt-1 leading-relaxed text-[#1B3B2B]/70">
                      {activeAngle.roleInVideo}
                    </p>
                  </div>
                )}
              </div>

              {/* Painel 2: Mini timeline horizontal com as 3 batidas do vídeo */}
              <div className="flex flex-col justify-between rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-6 sm:p-7">
                <div>
                  <p className="text-xs font-bold text-[#C9A86A]">Ritmo de retenção · 10 segundos</p>
                  <h3 className="mt-1 text-lg font-extrabold text-[#1B3B2B]">
                    As 3 batidas do vídeo que vende
                  </h3>

                  {/* Barra horizontal proporcional 4s / 3s / 3s */}
                  <div
                    aria-label="Linha do tempo de 10 segundos"
                    className="mt-5 grid grid-cols-10 gap-1.5 text-center text-[11px] font-bold tabular-nums"
                  >
                    <div className="col-span-4 rounded-lg bg-[#1B3B2B] py-2 text-[#1B3B2B]">
                      0–4s · Pergunta
                    </div>
                    <div className="col-span-3 rounded-lg bg-[#1B3B2B] py-2 text-[#FBF9F5]">
                      4–7s · Mostra
                    </div>
                    <div className="col-span-3 rounded-lg bg-[#1B3B2B]/[0.04] py-2 text-[#1B3B2B]">
                      7–10s · Volta
                    </div>
                  </div>

                  <ol className="mt-6 space-y-4">
                    {KIT_CONFIG.timelineBeats.map((beat) => (
                      <li
                        key={beat.range}
                        className="border-b border-[#1B3B2B]/12 pb-4 last:border-b-0 last:pb-0"
                      >
                        <div className="flex flex-wrap items-baseline gap-2 text-sm">
                          <span className="font-extrabold text-[#C9A86A] tabular-nums">
                            {beat.range} · {beat.name}
                          </span>
                          <span className="text-xs font-medium text-[#1B3B2B]/60">
                            ({beat.desire})
                          </span>
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-[#1B3B2B]/70">
                          {beat.description}
                        </p>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>

            {/* Grade numerada dos 8 capítulos (2 colunas desktop, 1 mobile) */}
            <div className="mt-12 grid grid-cols-1 gap-x-10 gap-y-0 border-t border-[#1B3B2B]/12 md:grid-cols-2">
              {KIT_CONFIG.chapters.map((chapter) => (
                <article
                  key={chapter.number}
                  className="flex gap-5 border-b border-[#1B3B2B]/12 py-6"
                >
                  <span className="shrink-0 font-['Lora',Georgia,serif] text-2xl font-bold italic text-[#C9A86A] tabular-nums">
                    {chapter.number}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-base font-extrabold text-[#1B3B2B] sm:text-lg">
                        {chapter.title}
                      </h3>
                      <span className="text-xs font-medium text-[#1B3B2B]/60 tabular-nums">
                        {chapter.stepsCount} passos · {chapter.promptsCount}{" "}
                        {chapter.promptsCount === 1 ? "prompt" : "prompts"}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#1B3B2B]/80">
                      {chapter.summary}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#1B3B2B]/60">
                      {chapter.desireBenefit}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 6. DESBLOQUEIO GAMIFICADO EM 3 PASSOS (#unlock) */}
        <GamifiedUnlockSection
          selectedProductId={selectedUnlockProductId}
          onSelectProductId={setSelectedUnlockProductId}
          onAddProductToCart={handleAddProductToCart}
        />
      </main>

      {/* Rodapé oficial Lacrê */}
      <footer className="bg-[#1B3B2B] text-[#FBF9F5]/85">
        <div className="mx-auto max-w-[1160px] px-4 py-12 sm:px-6 md:py-14">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.25fr_1.1fr_1.1fr_1fr]">
            <div>
              <img
                src="/logo-lacre-white.png"
                alt="Lacrê"
                width={120}
                height={34}
                className="h-[34px] w-auto"
              />
              <p className="mt-4 max-w-xs font-['Lora',Georgia,serif] text-sm italic leading-relaxed text-[#FBF9F5]/90">
                “{COMPANY_INFO.slogan}”
              </p>
              <p className="mt-3 text-sm text-[#FBF9F5]/80">
                <strong className="text-[#FBF9F5]">{COMPANY_INFO.legalName}</strong>
                <br />
                CNPJ {COMPANY_INFO.cnpjFormatted.replace(/^CNPJ:?\s*/, "")}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-[#FBF9F5]">
                Atendimento
              </h4>
              <ul className="mt-3.5 space-y-2 text-sm text-[#FBF9F5]/80">
                <li>
                  E-mail:{" "}
                  <a href={`mailto:${COMPANY_INFO.adminEmail}`} className="underline hover:text-[#FBF9F5]">
                    {COMPANY_INFO.adminEmail}
                  </a>
                </li>
                <li>
                  Vendas:{" "}
                  <a href={`mailto:${COMPANY_INFO.supportEmail}`} className="underline hover:text-[#FBF9F5]">
                    {COMPANY_INFO.supportEmail}
                  </a>
                </li>
                <li>
                  WhatsApp:{" "}
                  <a href={COMPANY_INFO.whatsappUrl} className="underline hover:text-[#FBF9F5]">
                    {COMPANY_INFO.salesPhone}
                  </a>
                </li>
                <li>
                  Instagram / X:{" "}
                  <a
                    href={COMPANY_INFO.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline hover:text-[#FBF9F5]"
                  >
                    {COMPANY_INFO.instagramHandle}
                  </a>
                </li>
                <li>
                  <a href="/contato" className="underline hover:text-[#FBF9F5]">
                    Todos os canais de contato
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-[#FBF9F5]">
                Navegar na Lacrê
              </h4>
              <ul className="mt-3.5 space-y-2 text-sm">
                <li>
                  <a href="/" className="transition-colors hover:text-[#FBF9F5]">
                    Loja principal
                  </a>
                </li>
                <li>
                  <a href="/presentes" className="transition-colors hover:text-[#FBF9F5]">
                    Coleção Presentes
                  </a>
                </li>
                <li>
                  <a href="/quizz" className="transition-colors hover:text-[#FBF9F5]">
                    Quiz de Sabor
                  </a>
                </li>
                <li>
                  <a href="/rastreio" className="transition-colors hover:text-[#FBF9F5]">
                    Acompanhar Pedido
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-[#FBF9F5]">
                Políticas
              </h4>
              <ul className="mt-3.5 space-y-2 text-sm">
                <li>
                  <a href="/politica-de-privacidade" className="transition-colors hover:text-[#FBF9F5]">
                    Política de Privacidade
                  </a>
                </li>
                <li>
                  <a href="/termos-e-condicoes" className="transition-colors hover:text-[#FBF9F5]">
                    Termos de Uso
                  </a>
                </li>
                <li>
                  <a href="/garantia" className="transition-colors hover:text-[#FBF9F5]">
                    Reembolso e Devolução
                  </a>
                </li>
                <li>
                  <a href="/aviso-legal" className="transition-colors hover:text-[#FBF9F5]">
                    Aviso Legal
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <FooterFiscalInfo />

          <div className="mt-6 flex flex-col gap-2 border-t border-[#FBF9F5]/15 pt-5 text-xs text-[#FBF9F5]/65 sm:flex-row sm:items-center sm:justify-between">
            <span>
              © 2026 Lacrê. Todos os direitos reservados · {COMPANY_INFO.legalName} · CNPJ{" "}
              {COMPANY_INFO.cnpjFormatted.replace(/^CNPJ:?\s*/, "")}.
            </span>
            <a href="/politica-de-privacidade#cookies" className="underline hover:text-[#FBF9F5]">
              Preferências de cookies
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
