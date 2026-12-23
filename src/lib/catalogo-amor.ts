// Feed agendado do catálogo da Coleção Amor & Pistache (/amor), em CSV.
// Compatível com X Shopping Manager, Meta Commerce, TikTok Catalog e Google Merchant.
// Campos: id, title, description, availability, condition, price ("74.90 BRL"),
// link, image_link (arte exclusiva do feed), additional_image_link, brand e product_type.
// Os preços vêm diretamente do carrinho (cart-core), mantendo sincronia automática com o site.
import { findKit } from "@/lib/cart";
import { SITE_URL } from "@/lib/site-url";

const SITE = SITE_URL;
const FEED_IMG = `${SITE}/lacre/amor/feed/`;
const SITE_IMG = `${SITE}/lacre/amor/img/`;

type ItemCatalogoAmor = {
  id: string;
  slug: string;
  tipo: string;
  capaFeed: string;
  fotosAdicionais: string[];
  descricao: string;
};

export const CATALOGO_AMOR: ItemCatalogoAmor[] = [
  {
    id: "amor-coracao-pistache",
    slug: "coracao-pistache",
    tipo: "Presentes > Coração Lapidado",
    capaFeed: "coracao-pistache.jpg",
    fotosAdicionais: [
      "coracao-pistache-4k.webp",
      "coracao-pistache-macro-4k.webp",
      "coracao-fechada-4k.webp",
    ],
    descricao:
      "Coração lapidado de chocolate de pistache com lascas tostadas, 5 mini corações e colher de chocolate dentro da caixa vermelha Tenha um Dia Cheio de Amor com laço de cetim. Pronto para presentear, Pix ou até 5x sem juros e Correios Grátis.",
  },
  {
    id: "amor-brinde-chandon",
    slug: "brinde-chandon",
    tipo: "Presentes > Cofre com Espumante",
    capaFeed: "brinde-chandon.jpg",
    fotosAdicionais: [
      "brinde-chandon-4k.webp",
      "brinde-chandon-macro-4k.webp",
      "brinde-chandon-topo-4k.webp",
    ],
    descricao:
      "Cofre presenteável dourado com Baby Chandon Réserve Brut 187 ml e trilogia de placas artesanais quebradas à mão (chocolate branco com pistache, meio amargo intenso e ao leite lacrente caramelizado).",
  },
  {
    id: "amor-coracao-ouro",
    slug: "coracao-ouro",
    tipo: "Presentes > Coração Lapidado",
    capaFeed: "coracao-ouro.jpg",
    fotosAdicionais: [
      "coracao-ouro-4k.webp",
      "coracao-ouro-macro-4k.webp",
      "coracao-fechada-4k.webp",
    ],
    descricao:
      "Coração lapidado de chocolate ao leite nobre salpicado de ouro comestível, acompanhado de 5 mini corações e colher de chocolate na caixa vermelha Tenha um Dia Cheio de Amor com laço de cetim.",
  },
  {
    id: "amor-atelier-bombons",
    slug: "atelier-bombons",
    tipo: "Presentes > Caixa de Doces Finos",
    capaFeed: "atelier-bombons.jpg",
    fotosAdicionais: [
      "atelier-bombons-4k.webp",
      "atelier-bombons-macro-4k.webp",
    ],
    descricao:
      "Caixa verde-pistache com visor cristal e fita de cetim Lacrê reunindo 24 doces finos artesanais: amêndoas laminadas tostadas, trufas escuras com folha de ouro, corações rubi e pérolas cremosas.",
  },
  {
    id: "amor-trio-colherada",
    slug: "trio-colherada",
    tipo: "Presentes > Brigadeiro de Colher",
    capaFeed: "trio-colherada.jpg",
    fotosAdicionais: [
      "trio-colherada-4k.webp",
      "colherada-pistache-macro-4k.webp",
      "colherada-casadinho-macro-4k.webp",
      "colherada-caramelo-macro-4k.webp",
    ],
    descricao:
      "Três potes de vidro artesanais com tampa dourada e laço de cetim recheados de brigadeiro gourmet de colher nos sabores Pistache Cremoso, Caramelo Dourado e Casadinho Belga.",
  },
  {
    id: "amor-tablete-pistache",
    slug: "tablete-pistache",
    tipo: "Presentes > Tablete Recheado",
    capaFeed: "tablete-pistache.jpg",
    fotosAdicionais: [
      "tablete-pistache-4k.webp",
      "tablete-pistache-macro-4k.webp",
    ],
    descricao:
      "Tablete geométrico de chocolate ao leite nobre recheado generosamente com creme ultra cremoso de pistaches selecionados que escorre ao partir.",
  },
  {
    id: "amor-tablete-ouro",
    slug: "tablete-ouro",
    tipo: "Presentes > Tablete Recheado",
    capaFeed: "tablete-ouro.jpg",
    fotosAdicionais: [
      "tablete-ouro-4k.webp",
      "tablete-ouro-recheio-4k.webp",
    ],
    descricao:
      "Barra facetada de chocolate nobre pincelada à mão com folha de ouro comestível e recheio cremoso de ganache trufada belga escura.",
  },
];

const COLUNAS = [
  "id",
  "title",
  "description",
  "availability",
  "condition",
  "price",
  "link",
  "image_link",
  "additional_image_link",
  "brand",
  "product_type",
] as const;

const celula = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function montarCatalogoAmor(): string {
  const linhas = CATALOGO_AMOR.map((p) => {
    const kit = findKit(p.id);
    if (!kit) throw new Error(`peça da Coleção Amor sem preço no carrinho: ${p.id}`);

    const valores: Record<(typeof COLUNAS)[number], string> = {
      id: p.id,
      title: kit.title,
      description: p.descricao,
      availability: kit.availableForSale === false ? "out of stock" : "in stock",
      condition: "new",
      price: `${Number(kit.price).toFixed(2)} BRL`,
      link: `${SITE}/amor#${p.slug}`,
      image_link: `${FEED_IMG}${p.capaFeed}`,
      additional_image_link: p.fotosAdicionais.slice(0, 10).map((f) => `${SITE_IMG}${f}`).join(","),
      brand: "Lacrê",
      product_type: p.tipo,
    };

    return COLUNAS.map((c) => celula(valores[c])).join(",");
  });

  return [COLUNAS.join(","), ...linhas].join("\n") + "\n";
}

export function handleCatalogoAmor(): Response {
  return new Response(montarCatalogoAmor(), {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'inline; filename="catalogo-lacre-amor.csv"',
      "cache-control": "public, max-age=900",
    },
  });
}
