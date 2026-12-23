import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { StoreChrome } from "@/components/store/StoreChrome";
import { ProductImage } from "@/components/store/ProductImage";
import {
  CATALOG_CATEGORIES,
  NEW_PRODUCTS,
  STRAWBERRY_CLASSIC,
  type CatalogCategory,
} from "@/lib/catalog";
import { absUrl } from "@/lib/site-url";

export const Route = createFileRoute("/produtos")({
  head: () => ({
    meta: [
      { title: "Produtos Lacrê — Linha Oficial e Pré-lançamento" },
      {
        name: "description",
        content:
          "Linha oficial de morango liofilizado com chocolate em 7 sabores (disponível hoje) e 10 novos produtos em pré-lançamento aguardando confirmação oficial de rotulagem.",
      },
      { property: "og:title", content: "Produtos Lacrê — Linha Oficial e Pré-lançamento" },
      {
        property: "og:description",
        content:
          "Compre os 7 sabores oficiais de morango lacrente com chocolate e conheça os 10 próximos sabores em pré-lançamento.",
      },
      { property: "og:type", content: "website" },
      { property: "og:image", content: absUrl("/lacre/produtos/colecao-gastronomia.webp") },
      { name: "twitter:image", content: absUrl("/lacre/produtos/colecao-gastronomia.webp") },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProdutosPage,
});

function ProdutosPage() {
  const [selectedCategory, setSelectedCategory] = useState<"Todos" | CatalogCategory>("Todos");

  const filtered =
    selectedCategory === "Todos"
      ? NEW_PRODUCTS
      : NEW_PRODUCTS.filter((p) => p.category === selectedCategory);

  return (
    <StoreChrome activeNav="produtos">
      {/* Breadcrumb */}
      <div className="mx-auto max-w-[1160px] px-4 pt-5 sm:px-6 sm:pt-7">
        <nav aria-label="Navegação estrutural" className="flex items-center gap-2 text-xs text-[#1B3B2B]/60 sm:text-sm">
          <a href="/" className="transition-colors hover:text-[#C9A86A]">
            Início
          </a>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-[#1B3B2B]">Produtos</span>
        </nav>
      </div>

      {/* Hero editorial do catálogo */}
      <section className="mx-auto max-w-[1160px] px-4 pb-10 pt-5 sm:px-6 md:pb-14 md:pt-8">
        <div className="grid items-stretch gap-6 rounded-3xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5 shadow-[0_8px_24px_rgb(27_59_43_/_0.05)] sm:p-8 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:p-10">
          <div className="flex flex-col justify-center">
            <p className="text-xs font-bold tracking-[0.08em] text-[#C9A86A]">Catálogo Lacrê</p>
            <h1
              className="mt-2.5 text-[clamp(2rem,3.6vw,3rem)] font-extrabold leading-[1.08] tracking-[-0.025em] text-[#1B3B2B]"
              style={{ textWrap: "balance" }}
            >
              Linha oficial disponível hoje e{" "}
              <em className="font-['Lora',Georgia,serif] font-bold italic text-[#C9A86A]">próximos lançamentos</em>.
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#1B3B2B]/70 sm:text-base">
              Nossa linha clássica de morango inteiro liofilizado com chocolate em 7 sabores (250 g) está disponível para compra imediata com Correios Grátis para todo o Brasil.
            </p>
            <p className="mt-4 rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-3.5 text-xs leading-relaxed text-[#1B3B2B]/80">
              <strong className="font-bold text-[#1B3B2B]">Transparência alimentar:</strong> os 10 novos itens abaixo estão em{" "}
              <strong className="font-semibold text-[#1B3B2B]">pré-lançamento com vendas temporariamente suspensas</strong> até a confirmação oficial, junto ao fornecedor, de ingredientes, tabela nutricional, alergênicos, peso líquido, validade e preço final.
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl bg-[#FBF9F5]">
            <ProductImage
              src="/lacre/produtos/colecao-gastronomia.webp"
              alt="Seleção gastronômica dos novos produtos Lacrê em tigelas de cerâmica sobre pedra clara"
              fallbackTitle="Linha Lacrê"
              width={1400}
              height={788}
              loading="eager"
              className="h-full min-h-[220px] w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Destaque preservado da linha clássica de Morango */}
      <section className="mx-auto max-w-[1160px] px-4 pb-10 sm:px-6 md:pb-12" aria-labelledby="titulo-classica">
        <div className="flex flex-col gap-5 rounded-2xl border border-[#1B3B2B]/12 bg-[#1B3B2B]/[0.04] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="size-20 shrink-0 overflow-hidden rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-1.5 sm:size-24">
              <ProductImage
                src={STRAWBERRY_CLASSIC.image}
                alt="Linha clássica Lacrê Morango com 7 sabores"
                fallbackTitle="Lacrê Morango"
                width={160}
                height={160}
                className="size-full object-contain"
              />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#C9A86A]">
                Disponível hoje · {STRAWBERRY_CLASSIC.weight} · 7 sabores oficiais
              </p>
              <h2 id="titulo-classica" className="mt-1 text-lg font-extrabold text-[#1B3B2B] sm:text-xl">
                {STRAWBERRY_CLASSIC.name}
              </h2>
              <p className="mt-1 max-w-xl text-sm text-[#1B3B2B]/70">{STRAWBERRY_CLASSIC.shortDescription}</p>
            </div>
          </div>

          {/* Celular: preço numa linha e botão na largura toda, sem o preço quebrar em pedaços. */}
          <div className="flex shrink-0 flex-col items-stretch gap-3 sm:items-end">
            <div className="text-left tabular-nums sm:text-right">
              <span className="whitespace-nowrap text-xl font-extrabold text-[#C9A86A]">{STRAWBERRY_CLASSIC.pixPriceLabel}</span>
              <span className="ml-1 text-xs font-semibold text-[#1B3B2B]/70">o pacote</span>
              <span className="block text-[11px] text-[#1B3B2B]/60">{STRAWBERRY_CLASSIC.couponNote}</span>
            </div>
            <a
              href={STRAWBERRY_CLASSIC.href}
              className="inline-flex h-12 w-full items-center justify-center whitespace-nowrap rounded-full bg-[#1B3B2B] px-5 text-sm font-bold text-[#FBF9F5] transition-colors hover:bg-[#C9A86A] hover:text-[#1B3B2B] sm:h-11 sm:w-auto"
            >
              Escolher sabor de morango
            </a>
          </div>
        </div>
      </section>

      {/* Filtros funcionais + Grade dos 10 novos produtos em pré-lançamento */}
      <section className="mx-auto max-w-[1160px] px-4 pb-16 sm:px-6 md:pb-20" aria-labelledby="titulo-novos">
        <div className="flex flex-col gap-4 border-b border-[#1B3B2B]/12 pb-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-bold tracking-[0.06em] text-[#C9A86A]">Pré-lançamento · Em breve</p>
            <h2 id="titulo-novos" className="mt-1 text-2xl font-extrabold tracking-[-0.02em] text-[#1B3B2B] sm:text-3xl">
              10 próximos produtos Lacrê
            </h2>
            <p className="mt-1 text-xs text-[#1B3B2B]/70 sm:text-sm">
              Vendas suspensas até a conclusão da ficha técnica e rotulagem oficial. Cadastre seu e-mail na página do produto para ser avisado.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filtrar produtos por categoria"
            className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#1B3B2B]/[0.04] p-1"
          >
            {CATALOG_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedCategory(category)}
                  className={`h-9 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors sm:text-sm ${
                    active
                      ? "bg-[#FBF9F5] text-[#1B3B2B] shadow-xs"
                      : "text-[#1B3B2B]/70 hover:text-[#1B3B2B]"
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-4 text-xs text-[#1B3B2B]/60 tabular-nums">
          Mostrando {filtered.length} {filtered.length === 1 ? "produto em pré-lançamento" : "produtos em pré-lançamento"}
          {selectedCategory !== "Todos" ? ` em ${selectedCategory}` : ""}.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product) => (
            <article
              key={product.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgb(27_59_43_/_0.09)]"
            >
              <Link
                to="/produto/$slug"
                params={{ slug: product.slug }}
                className="block aspect-square w-full overflow-hidden border-b border-[#1B3B2B]/12 bg-[#FBF9F5] p-5"
              >
                <ProductImage
                  src={product.mainImage}
                  alt={product.gallery[0]?.alt || product.name}
                  fallbackTitle={product.name}
                  width={600}
                  height={600}
                  className="size-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </Link>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center gap-2 text-xs text-[#1B3B2B]/60">
                  <span>{product.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#C9A86A]">Em breve · Pré-lançamento</span>
                </div>

                <h3 className="mt-1.5 text-lg font-extrabold leading-snug text-[#1B3B2B]">
                  <Link
                    to="/produto/$slug"
                    params={{ slug: product.slug }}
                    className="transition-colors hover:text-[#C9A86A]"
                  >
                    {product.name}
                  </Link>
                </h3>

                <p className="mt-1.5 text-sm leading-relaxed text-[#1B3B2B]/70">{product.shortDescription}</p>

                <div className="mt-auto pt-5">
                  <div className="flex items-center justify-between gap-2 border-t border-[#1B3B2B]/12 pt-4">
                    <div>
                      <span className="block text-xs font-bold text-[#1B3B2B]">Vendas suspensas</span>
                      <span className="block text-[11px] text-[#1B3B2B]/60">Rótulo oficial em validação</span>
                    </div>
                    <Link
                      to="/produto/$slug"
                      params={{ slug: product.slug }}
                      className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-full bg-[#1B3B2B] px-4 text-xs font-bold text-[#FBF9F5] transition-colors hover:bg-[#C9A86A] hover:text-[#1B3B2B]"
                    >
                      Ver detalhes e avisar-me
                    </Link>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </StoreChrome>
  );
}
