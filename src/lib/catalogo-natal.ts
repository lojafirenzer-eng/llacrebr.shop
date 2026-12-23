// Feed agendado do catálogo da Coleção Natal (/natal), em CSV.
// Compatível com X Shopping Manager, Meta Commerce, TikTok Catalog e Google Merchant.
// Campos: id, title, description, availability, condition, price ("84.90 BRL"),
// link, image_link (arte exclusiva do feed), additional_image_link, brand e product_type.
// Os preços vêm diretamente do carrinho (cart-core), mantendo sincronia automática com o site.
import { findKit } from "@/lib/cart";
import { SITE_URL } from "@/lib/site-url";

const SITE = SITE_URL;
const FEED_IMG = `${SITE}/lacre/natal/feed/`;
const SITE_IMG = `${SITE}/lacre/natal/img/`;

type ItemCatalogoNatal = {
  id: string;
  slug: string;
  tipo: string;
  capaFeed: string;
  fotosAdicionais: string[];
  descricao: string;
};

export const CATALOGO_NATAL: ItemCatalogoNatal[] = [
  {
    id: "natal-grande-cofre",
    slug: "grande-cofre",
    tipo: "Natal > Caixa de doces finos",
    capaFeed: "grande-cofre.jpg",
    fotosAdicionais: ["grande-cofre-4k.webp", "cofre-macro-4k.webp", "cofre-doces-macro-4k.webp"],
    descricao:
      "Caixa branca de luxo com 60 doces finos artesanais decorados à mão (rosas rubi, guirlandas, luvinhas e toque dourado), tampa xadrez Feliz Natal e laço verde-oliva. Pronto para presentear, Pix ou até 5x sem juros e Correios Grátis.",
  },
  {
    id: "natal-cesta-luz",
    slug: "cesta-luz",
    tipo: "Natal > Cesta de presente",
    capaFeed: "cesta-luz.jpg",
    fotosAdicionais: ["cesta-luz-4k.webp"],
    descricao:
      "Cesta natalina afetiva com vela aromática de pinheiro esculpido Feliz Natal, caneca de cerâmica Você Alegrou o Meu Ano, 5 bombons dourados de avelã com laço de cetim e pote de vidro com biscoitos amanteigados.",
  },
  {
    id: "natal-cesta-manha",
    slug: "cesta-manha",
    tipo: "Natal > Cesta de presente",
    capaFeed: "cesta-manha.jpg",
    fotosAdicionais: ["cesta-manha-4k.webp", "cesta-manha-macro-4k.webp"],
    descricao:
      "Cesta completa para a manhã de Natal com caneca natalina, lata Para adoçar seu natal com laço vermelho, saquinho de biscoitos artesanais e drip coffee gourmet 100% Arábica.",
  },
  {
    id: "natal-esferas-cristal",
    slug: "esferas-cristal",
    tipo: "Natal > Chocolates natalinos",
    capaFeed: "esferas-cristal.jpg",
    fotosAdicionais: ["esferas-cristal-4k.webp", "esferas-cristal-macro-4k.webp", "esferas-cristal-mesa-4k.webp"],
    descricao:
      "Trio de esferas acrílicas natalinas com laço de cetim vermelho recheadas com medalhões de chocolate ao leite, amêndoas laminadas tostadas e casquinha de laranja cristalizada.",
  },
  {
    id: "natal-barra-ouro",
    slug: "barra-ouro",
    tipo: "Natal > Tablete de chocolate",
    capaFeed: "barra-ouro.jpg",
    fotosAdicionais: [
      "barra-ouro-4k.webp",
      "barra-ouro-recheio-macro-4k.webp",
      "barra-ouro-recheio-4k.webp",
      "barra-ouro-detalhe-4k.webp",
      "barra-ouro-mao-4k.webp",
    ],
    descricao:
      "Tablete artesanal de chocolate ao leite nobre salpicado de ouro comestível com recheio trufado cremoso, em caixa listrada Boas Festas com visor de pinheiro natalino.",
  },
  {
    id: "natal-caneca-abraco",
    slug: "caneca-abraco",
    tipo: "Natal > Caneca com doces",
    capaFeed: "caneca-abraco.jpg",
    fotosAdicionais: ["caneca-abraco-4k.webp"],
    descricao:
      "Caneca natalina de cerâmica com laço listrado vermelho e verde, recheada com mini cookies de gotas de chocolate ou trufas embrulhadas. Pronta para presentear no Natal ou amigo secreto.",
  },
  {
    id: "natal-bola-noel",
    slug: "bola-noel",
    tipo: "Natal > Lembrança de Natal",
    capaFeed: "bola-noel.jpg",
    fotosAdicionais: ["bola-noel-4k.webp", "bola-noel-macro-4k.webp", "bola-noel-fechada-4k.webp"],
    descricao:
      "Esfera natalina vintage Te desejo um Feliz Natal acompanhada de saquinho com fita de cetim verde recheado de trufas artesanais de chocolate ao leite e branco.",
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

export function montarCatalogoNatal(): string {
  const linhas = CATALOGO_NATAL.map((p) => {
    const kit = findKit(p.id);
    if (!kit) throw new Error(`peça natalina sem preço no carrinho: ${p.id}`);

    const valores: Record<(typeof COLUNAS)[number], string> = {
      id: p.id,
      title: kit.title,
      description: p.descricao,
      availability: kit.availableForSale === false ? "out of stock" : "in stock",
      condition: "new",
      price: `${Number(kit.price).toFixed(2)} BRL`,
      link: `${SITE}/natal#${p.slug}`,
      image_link: `${FEED_IMG}${p.capaFeed}`,
      additional_image_link: p.fotosAdicionais.slice(0, 10).map((f) => `${SITE_IMG}${f}`).join(","),
      brand: "Lacrê",
      product_type: p.tipo,
    };

    return COLUNAS.map((c) => celula(valores[c])).join(",");
  });

  return [COLUNAS.join(","), ...linhas].join("\n") + "\n";
}

export function handleCatalogoNatal(): Response {
  return new Response(montarCatalogoNatal(), {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'inline; filename="catalogo-lacre-natal.csv"',
      "cache-control": "public, max-age=900",
    },
  });
}
