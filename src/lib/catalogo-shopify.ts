// Exportador CSV completo de todos os produtos da loja Lacrê no formato oficial de importação da Shopify
// (61 colunas idênticas ao product_template.csv anexado).
// Todos os preços, nomes, SKUs e imagens são lidos diretamente do catálogo real (cart-core.js + catálogos).
import {
  AMOR_PRODUCTS,
  BUNDLES,
  CATALOG_PRODUCTS,
  GIFT_PRODUCTS,
  KITS,
  NATAL_PRODUCTS,
  PANETONE_PRODUCTS,
  UGC_COLLECTION_PRODUCTS,
  type Kit,
} from "@/lib/cart";
import { CATALOGO_AMOR } from "@/lib/catalogo-amor";
import { CATALOGO_NATAL } from "@/lib/catalogo-natal";
import { CATALOGO_PANETONES } from "@/lib/catalogo-panetones";
import { CATALOGO_PRESENTES } from "@/lib/catalogo-x";
import { ALL_COLLECTION_PRODUCTS } from "@/lib/kit-ugc-config";
import { SITE_URL } from "@/lib/site-url";

export const SHOPIFY_HEADERS = [
  "Title",
  "URL handle",
  "Description",
  "Vendor",
  "Product category",
  "Type",
  "Tags",
  "Published on online store",
  "Status",
  "SKU",
  "Variant Barcodes",
  "Option1 name",
  "Option1 value",
  "Option1 Linked To",
  "Option2 name",
  "Option2 value",
  "Option2 Linked To",
  "Option3 name",
  "Option3 value",
  "Option3 Linked To",
  "Price",
  "Compare-at price",
  "Cost per item",
  "Charge tax",
  "Tax code",
  "Unit price total measure",
  "Unit price total measure unit",
  "Unit price base measure",
  "Unit price base measure unit",
  "Inventory tracker",
  "Inventory quantity",
  "Continue selling when out of stock",
  "Weight value (grams)",
  "Weight unit for display",
  "Requires shipping",
  "Fulfillment service",
  "Product image URL",
  "Image position",
  "Image alt text",
  "Variant image URL",
  "Gift card",
  "SEO title",
  "SEO description",
  "Color (product.metafields.shopify.color-pattern)",
  "Google Shopping / Google product category",
  "Google Shopping / Gender",
  "Google Shopping / Age group",
  "Google Shopping / Manufacturer part number (MPN)",
  "Google Shopping / Ad group name",
  "Google Shopping / Ads labels",
  "Google Shopping / Condition",
  "Google Shopping / Custom product",
  "Google Shopping / Custom label 0",
  "Google Shopping / Custom label 1",
  "Google Shopping / Custom label 2",
  "Google Shopping / Custom label 3",
  "Google Shopping / Custom label 4",
  "Packed product length",
  "Packed product width",
  "Packed product height",
  "Packed product dimension unit",
] as const;

type ShopifyColumn = (typeof SHOPIFY_HEADERS)[number];
type ShopifyRow = Partial<Record<ShopifyColumn, string>>;

const GOOGLE_CATEGORY = "Food, Beverages & Tobacco > Food Items > Candy & Chocolate";
const SHOPIFY_CATEGORY = "Food, Beverages & Tobacco > Food Items > Candy & Chocolate";

const celula = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

function toHandle(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function absUrl(pathOrUrl: string): string {
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  return `${SITE_URL}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
}

function uniqueUrls(urls: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of urls) {
    if (!raw) continue;
    const url = absUrl(raw);
    if (seen.has(url)) continue;
    seen.add(url);
    out.push(url);
  }
  return out;
}

const GIFT_REBRANDED_V2 = new Set([
  "noite-real",
  "carta-secreta",
  "carta-secreta-2",
  "carta-secreta-macro",
  "bau-dourado",
  "lingote",
  "tronco-nozes",
  "bem-querer",
  "orquidea",
  "orquidea-2",
  "coracao",
  "duo-real-dourado",
]);

function normalizeGiftPhoto(fileOrPath: string): string {
  const base = fileOrPath.startsWith("/")
    ? fileOrPath
    : `/lacre/presentes/${fileOrPath.includes(".") ? fileOrPath : `${fileOrPath}.webp`}`;
  const clean = base.split("?")[0]!;
  const slug = clean.match(/\/lacre\/presentes\/([a-z0-9-]+?)(?:-640)?\.webp$/)?.[1];
  if (slug && GIFT_REBRANDED_V2.has(slug)) {
    return `/lacre/presentes/${slug}.webp?v=2`;
  }
  return clean.replace(/-640\.webp$/, ".webp");
}

function buildProductRows(params: {
  kit: Kit;
  title: string;
  handle: string;
  description: string;
  type: string;
  tags: string;
  images: string[];
  weightGrams?: string;
  adGroup?: string;
  published?: boolean;
  customLabel0?: string;
}): ShopifyRow[] {
  const { kit, title, handle, description, type, tags, weightGrams, adGroup, customLabel0 } = params;
  const isPublished = params.published ?? kit.availableForSale !== false;
  const imgs = uniqueUrls(params.images);
  const compareAt = kit.oldPrice > kit.price ? kit.oldPrice.toFixed(2) : "";
  const seoTitle = `${title} | Lacrê`.slice(0, 70);
  const seoDesc = description.slice(0, 320);

  const first: ShopifyRow = {
    Title: title,
    "URL handle": handle,
    Description: description,
    Vendor: "Lacrê",
    "Product category": SHOPIFY_CATEGORY,
    Type: type,
    Tags: tags,
    "Published on online store": isPublished ? "TRUE" : "FALSE",
    Status: isPublished ? "Active" : "Draft",
    SKU: kit.id,
    "Option1 name": "Title",
    "Option1 value": "Default Title",
    Price: Number(kit.price).toFixed(2),
    "Compare-at price": compareAt,
    "Charge tax": "TRUE",
    "Inventory tracker": "shopify",
    "Inventory quantity": isPublished ? "100" : "0",
    "Continue selling when out of stock": isPublished ? "CONTINUE" : "DENY",
    "Weight value (grams)": weightGrams ?? "",
    "Weight unit for display": weightGrams ? "g" : "",
    "Requires shipping": "TRUE",
    "Fulfillment service": "manual",
    "Product image URL": imgs[0] ?? "",
    "Image position": imgs[0] ? "1" : "",
    "Image alt text": imgs[0] ? title : "",
    "Gift card": "FALSE",
    "SEO title": seoTitle,
    "SEO description": seoDesc,
    "Google Shopping / Google product category": GOOGLE_CATEGORY,
    "Google Shopping / Ad group name": adGroup ?? type,
    "Google Shopping / Condition": "New",
    "Google Shopping / Custom product": "FALSE",
    "Google Shopping / Custom label 0": customLabel0 ?? type,
  };

  const extraImageRows: ShopifyRow[] = imgs.slice(1).map((url, idx) => ({
    "URL handle": handle,
    "Product image URL": url,
    "Image position": String(idx + 2),
    "Image alt text": `${title} — foto ${idx + 2}`,
  }));

  return [first, ...extraImageRows];
}

const MORANGO_DESCRIPTIONS: Record<string, string> = {
  "lacre-leite":
    "Morango inteiro liofilizado e crocante coberto com chocolate ao leite cremoso. Pacote selado de 250 g com zíper abre-e-fecha. Ingredientes, tabela nutricional e alergênicos informados no rótulo. Mesmo preço no Pix ou em até 5x no cartão.",
  "lacre-branco":
    "Morango inteiro liofilizado e crocante envolvido em chocolate branco suave e aveludado. Pacote selado de 250 g com zíper abre-e-fecha. Ingredientes, tabela nutricional e alergênicos informados no rótulo. Pix ou até 5x no cartão.",
  "lacre-rubi":
    "Morango inteiro liofilizado e crocante coberto com chocolate Rubi de cor natural e notas frutadas marcantes. Pacote selado de 250 g. Ingredientes, tabela nutricional e alergênicos informados no rótulo. Pix ou até 5x no cartão.",
  "lacre-limao":
    "Morango inteiro liofilizado e crocante coberto com chocolate branco sabor limão siciliano cítrico e refrescante. Pacote selado de 250 g. Ingredientes, tabela nutricional e alergênicos informados no rótulo. Pix ou até 5x no cartão.",
  "lacre-70":
    "Morango inteiro liofilizado e crocante coberto com chocolate intenso 70% cacau, equilibrado e pouco doce. Pacote selado de 250 g. Ingredientes, tabela nutricional e alergênicos informados no rótulo. Pix ou até 5x no cartão.",
  "lacre-zero-preto":
    "Morango inteiro liofilizado e crocante coberto com chocolate preto zero açúcar e vegano. Pacote selado de 250 g. Ingredientes, tabela nutricional e alergênicos informados no rótulo. Pix ou até 5x no cartão.",
  "lacre-zero-branco":
    "Morango inteiro liofilizado e crocante coberto com chocolate branco zero açúcar e vegano. Pacote selado de 250 g. Ingredientes, tabela nutricional e alergênicos informados no rótulo. Pix ou até 5x no cartão.",
};

const BUNDLE_DESCRIPTIONS: Record<string, string> = {
  "kit-dupla-classica":
    "Kit com 2 pacotes de 250 g (Ao Leite + Branco) com 5% de desconto progressivo. Morango inteiro liofilizado em casquinha de chocolate (500 g no total).",
  "kit-dupla-frutada":
    "Kit com 2 pacotes de 250 g (Rubi + Limão Siciliano) com 5% de desconto progressivo. Combinação frutada e cítrica de morangos inteiros liofilizados (500 g no total).",
  "kit-trio-favoritos":
    "Kit com 3 pacotes de 250 g (Ao Leite, Branco e Rubi) com 10% de desconto progressivo e frete grátis. 750 g no total.",
  "kit-trio-zero":
    "Kit com 3 pacotes de 250 g (70% Cacau, Preto Zero Açúcar & Vegano e Branco Zero Açúcar & Vegano) com 10% de desconto progressivo e frete grátis. 750 g no total.",
  "kit-presente":
    "Kit Presente com 3 pacotes de 250 g (Rubi, Branco e Limão Siciliano) com 10% de desconto progressivo e frete grátis. 750 g no total.",
  "kit-degustacao":
    "Degustação completa Lacrê com os 7 sabores (Ao Leite, Branco, Rubi, Limão Siciliano, 70% Cacau, Preto Zero e Branco Zero — 7 × 250 g = 1.750 g) com 20% de desconto progressivo e frete grátis.",
};

const PRELAUNCH_DESCRIPTIONS: Record<string, string> = {
  "lacre-raspberry-white": "Framboesa inteira liofilizada coberta com chocolate branco cremoso. Produto em pré-lançamento — aguardando validação final de rótulo e preço definitivo.",
  "lacre-grape-noir": "Uva selecionada liofilizada coberta com chocolate meio amargo intenso. Produto em pré-lançamento — aguardando validação final de rótulo e preço definitivo.",
  "lacre-banana-bites": "Pedaços crocantes de banana liofilizada banhados em chocolate. Produto em pré-lançamento — aguardando validação final de rótulo e preço definitivo.",
  "lacre-almond-crunch": "Amêndoas tostadas crocantes drageadas em chocolate nobre. Produto em pré-lançamento — aguardando validação final de rótulo e preço definitivo.",
  "lacre-pistachio-dark": "Pistaches selecionados cobertos com chocolate amargo intenso. Produto em pré-lançamento — aguardando validação final de rótulo e preço definitivo.",
  "lacre-fruit-mix": "Mix variado de frutas liofilizadas crocantes cobertas com chocolate. Produto em pré-lançamento — aguardando validação final de rótulo e preço definitivo.",
  "lacre-mango-crisps": "Chips crocantes de manga liofilizada. Produto em pré-lançamento — aguardando validação final de rótulo e preço definitivo.",
  "lacre-date-pistachio": "Tâmaras selecionadas recheadas com pistache e cobertas com chocolate. Produto em pré-lançamento — aguardando validação final de rótulo e preço definitivo.",
  "lacre-fruit-selection": "Seleção especial de frutas liofilizadas premium com chocolate. Produto em pré-lançamento — aguardando validação final de rótulo e preço definitivo.",
  "lacre-yogurt-cubes": "Cubos crocantes de iogurte liofilizado com frutas. Produto em pré-lançamento — aguardando validação final de rótulo e preço definitivo.",
};

export function montarTodosProdutosShopify(): ShopifyRow[] {
  const rows: ShopifyRow[] = [];

  // 1. Morangos Crocantes avulsos (7 sabores)
  for (const kit of KITS) {
    rows.push(
      ...buildProductRows({
        kit,
        title: `Morango Crocante ${kit.title} Lacrê — 250 g`,
        handle: toHandle(`morango-crocante-${kit.title}-250g`),
        description:
          MORANGO_DESCRIPTIONS[kit.id] ??
          `Morango inteiro liofilizado coberto com chocolate ${kit.title}. Pacote selado de 250 g.`,
        type: "Morangos Crocantes",
        tags: `Lacrê, Morango Crocante, Liofilizado, ${kit.title}, 250g`,
        images: [kit.image, "/lacre/embalagens/detalhe.webp", "/lacre/embalagens/pov-corte.webp"],
        weightGrams: "250",
        adGroup: "Morangos Crocantes",
        customLabel0: "Morango 250g",
      }),
    );
  }

  // 2. Kits de Morangos Crocantes (6 kits com desconto progressivo)
  for (const kit of BUNDLES) {
    rows.push(
      ...buildProductRows({
        kit,
        title: `Kit ${kit.title} Lacrê (${kit.dose})`,
        handle: toHandle(`kit-${kit.title}-lacre`),
        description: BUNDLE_DESCRIPTIONS[kit.id] ?? `Kit Lacrê ${kit.title} (${kit.dose}) com desconto progressivo.`,
        type: "Kits Morangos Crocantes",
        tags: `Lacrê, Kit, Morango Crocante, ${kit.title}, Desconto Progressivo`,
        images: [kit.image, "/lacre/embalagens/detalhe.webp", "/lacre/embalagens/linha-completa.webp"],
        weightGrams: String(kit.packs * 250),
        adGroup: "Kits Morangos Crocantes",
        customLabel0: `Kit ${kit.packs} pacotes`,
      }),
    );
  }

  // 3. Coleção Presentes (8 peças)
  const presentesMeta = new Map(CATALOGO_PRESENTES.map((p) => [p.id, p]));
  for (const kit of GIFT_PRODUCTS) {
    const meta = presentesMeta.get(kit.id);
    const giftImages = meta
      ? [
          ...meta.fotos.filter((f) => !f.startsWith("x/")).map(normalizeGiftPhoto),
          ...meta.fotos.filter((f) => f.startsWith("x/")).map(normalizeGiftPhoto),
        ]
      : [normalizeGiftPhoto(kit.image)];
    // Priorizar a foto principal do produto (slug.webp?v=2) antes das fotos secundárias/feed
    const mainSlug = meta?.slug;
    const ordered = mainSlug
      ? uniqueUrls([normalizeGiftPhoto(`/lacre/presentes/${mainSlug}.webp`), ...giftImages])
      : giftImages;

    rows.push(
      ...buildProductRows({
        kit,
        title: kit.title,
        handle: toHandle(meta ? `presente-${meta.slug}` : kit.id),
        description: meta?.descricao ?? `${kit.title} — ${kit.dose}. Coleção Presentes Lacrê.`,
        type: "Coleção Presentes",
        tags: `Lacrê, Coleção Presentes, Presente, Bombons, Chocolates`,
        images: ordered,
        adGroup: "Coleção Presentes",
        customLabel0: "Coleção Presentes",
      }),
    );
  }

  // 4. Coleção Natal (7 peças)
  const natalMeta = new Map(CATALOGO_NATAL.map((p) => [p.id, p]));
  for (const kit of NATAL_PRODUCTS) {
    const meta = natalMeta.get(kit.id);
    const imgs = [
      kit.image,
      ...(meta?.fotosAdicionais.map((f) => `/lacre/natal/img/${f}`) ?? []),
      ...(meta ? [`/lacre/natal/feed/${meta.capaFeed}`] : []),
    ];
    rows.push(
      ...buildProductRows({
        kit,
        title: kit.title,
        handle: toHandle(meta ? `natal-${meta.slug}` : kit.id),
        description: meta?.descricao ?? `${kit.title} — ${kit.dose}. Coleção Natal Lacrê.`,
        type: "Coleção Natal",
        tags: "Lacrê, Coleção Natal, Natal, Presente de Natal, Chocolates",
        images: imgs,
        adGroup: "Coleção Natal",
        customLabel0: "Coleção Natal",
      }),
    );
  }

  // 5. Coleção Amor & Pistache (7 peças)
  const amorMeta = new Map(CATALOGO_AMOR.map((p) => [p.id, p]));
  for (const kit of AMOR_PRODUCTS) {
    const meta = amorMeta.get(kit.id);
    const imgs = [
      kit.image,
      ...(meta?.fotosAdicionais.map((f) => `/lacre/amor/img/${f}`) ?? []),
      ...(meta ? [`/lacre/amor/feed/${meta.capaFeed}`] : []),
    ];
    rows.push(
      ...buildProductRows({
        kit,
        title: kit.title,
        handle: toHandle(meta ? `amor-${meta.slug}` : kit.id),
        description: meta?.descricao ?? `${kit.title} — ${kit.dose}. Coleção Amor & Pistache Lacrê.`,
        type: "Coleção Amor & Pistache",
        tags: "Lacrê, Amor e Pistache, Pistache, Presente, Chocolates",
        images: imgs,
        adGroup: "Coleção Amor & Pistache",
        customLabel0: "Amor & Pistache",
      }),
    );
  }

  // 6. Coleção Panetones & Brinde (10 peças)
  const panetoneMeta = new Map(CATALOGO_PANETONES.map((p) => [p.id, p]));
  for (const kit of PANETONE_PRODUCTS) {
    const meta = panetoneMeta.get(kit.id);
    const imgs = [
      kit.image,
      ...(meta ? [`/lacre/panetones/feed/${meta.capaFeed}`] : []),
      ...(meta?.fotosAdicionais ?? []),
    ];
    rows.push(
      ...buildProductRows({
        kit,
        title: kit.title,
        handle: toHandle(meta ? `panetone-${meta.slug}` : kit.id),
        description: meta?.descricao ?? `${kit.title} — ${kit.dose}. Coleção Panetones & Brinde Lacrê.`,
        type: "Coleção Panetones & Brinde",
        tags: "Lacrê, Panetone, Chocotone, Natal, Presente",
        images: imgs,
        adGroup: "Coleção Panetones & Brinde",
        customLabel0: "Panetones & Brinde",
      }),
    );
  }

  // 7. Coleção Atelier / Kit UGC (6 peças)
  const ugcMeta = new Map(ALL_COLLECTION_PRODUCTS.map((p) => [p.cartId, p]));
  for (const kit of UGC_COLLECTION_PRODUCTS) {
    const meta = ugcMeta.get(kit.id);
    const imgs = [
      meta?.image ?? kit.image,
      ...(meta?.secondaryImage ? [meta.secondaryImage] : []),
    ];
    rows.push(
      ...buildProductRows({
        kit,
        title: kit.title,
        handle: toHandle(meta ? `atelier-${meta.id}` : kit.id),
        description: meta?.description ?? `${kit.title} — ${kit.dose}. Coleção Atelier Lacrê.`,
        type: "Coleção Atelier",
        tags: "Lacrê, Coleção Atelier, Boutique, Presente, Gourmet",
        images: imgs,
        adGroup: "Coleção Atelier",
        customLabel0: "Coleção Atelier",
      }),
    );
  }

  // 8. Produtos em pré-lançamento (10 itens — Draft / não publicados)
  for (const kit of CATALOG_PRODUCTS) {
    rows.push(
      ...buildProductRows({
        kit,
        title: `${kit.title} Lacrê`,
        handle: toHandle(`lacre-${kit.slug ?? kit.title}`),
        description:
          PRELAUNCH_DESCRIPTIONS[kit.id] ?? `${kit.title} Lacrê — produto em pré-lançamento.`,
        type: "Pré-lançamento",
        tags: "Lacrê, Pré-lançamento, Em breve",
        images: [kit.image],
        published: false,
        adGroup: "Pré-lançamento",
        customLabel0: "Pré-lançamento",
      }),
    );
  }

  return rows;
}

export function montarCatalogoShopify(): string {
  const rows = montarTodosProdutosShopify();
  const headerLine = SHOPIFY_HEADERS.map((h) => celula(h)).join(",");
  const dataLines = rows.map((row) =>
    SHOPIFY_HEADERS.map((col) => celula(row[col] ?? "")).join(","),
  );
  return [headerLine, ...dataLines].join("\n") + "\n";
}

export function handleCatalogoShopify(): Response {
  return new Response(montarCatalogoShopify(), {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="catalogo-lacre-shopify.csv"',
      "cache-control": "public, max-age=900",
    },
  });
}
