// Feed agendado do catálogo da Coleção Panetones & Brinde (/panetones), em CSV.
// Compatível com X Shopping Manager, Meta Commerce, TikTok Catalog e Google Merchant.
// Campos: id, title, description, availability, condition, price ("89.90 BRL"),
// link, image_link (arte exclusiva do feed), additional_image_link, brand e product_type.
// Os preços vêm diretamente do carrinho (cart-core), mantendo sincronia automática com o site.
import { findKit } from "@/lib/cart";
import { SITE_URL } from "@/lib/site-url";

const SITE = SITE_URL;
const FEED_IMG = `${SITE}/lacre/panetones/feed/`;

type ItemCatalogoPanetones = {
  id: string;
  slug: string;
  tipo: string;
  capaFeed: string;
  fotosAdicionais: string[];
  descricao: string;
};

export const CATALOGO_PANETONES: ItemCatalogoPanetones[] = [
  {
    id: "panetone-cofre-chandon",
    slug: "cofre-chandon",
    tipo: "Presentes > Cofre com Espumante",
    capaFeed: "cofre-chandon.jpg",
    fotosAdicionais: ["/assets/aistudio/42389-23a47ace-vmf7ureaz8_211cb51d.jpg"],
    descricao:
      "Caixa rígida branca presenteável com Baby Chandon Brut Rosé, laço de cetim rubi com tag Feliz Natal e 10 brigadeiros belgas artesanais (raspas duplas e lacrentes ao leite). Mesmo preço no Pix ou até 5x sem juros e Correios Grátis.",
  },
  {
    id: "panetone-lata-pistache",
    slug: "lata-pistache",
    tipo: "Presentes > Panetone Trufado na Lata",
    capaFeed: "lata-pistache.jpg",
    fotosAdicionais: ["/assets/aistudio/lata-com-pistache-f5632c2a-70alnlq482_48896e63.png"],
    descricao:
      "Chocotone artesanal recheado generosamente com creme de pistache nobre, coberto com chocolate brilhante e pistaches tostados, acompanhado de lata colecionável xadrez Feliz Natal.",
  },
  {
    id: "panetone-lata-ninho-nutella",
    slug: "lata-ninho-nutella",
    tipo: "Presentes > Panetone Trufado na Lata",
    capaFeed: "lata-ninho-nutella.jpg",
    fotosAdicionais: ["/assets/aistudio/lata-com-ninho-e-nutella-5e90f44c-wcr638lj9a_ab42628f.png"],
    descricao:
      "Chocotone artesanal de duplo recheio cremoso de leite Ninho e Nutella original, polvilhado e entregue na lata colecionável xadrez Feliz Natal com tampa dourada.",
  },
  {
    id: "panetone-lata-brigadeiro",
    slug: "lata-brigadeiro",
    tipo: "Presentes > Panetone Trufado na Lata",
    capaFeed: "lata-brigadeiro.jpg",
    fotosAdicionais: ["/assets/aistudio/lata-com-brigadeiro-822726ec-kqzo4lcim5_cde7fdfa.png"],
    descricao:
      "Chocotone úmido recheado em abundância com brigadeiro belga cremoso, cobertura escura brilhante e raspas de chocolate nobre na lata colecionável xadrez Feliz Natal.",
  },
  {
    id: "panetone-lata-doce-leite",
    slug: "lata-doce-leite",
    tipo: "Presentes > Panetone Trufado na Lata",
    capaFeed: "lata-doce-leite.jpg",
    fotosAdicionais: ["/assets/aistudio/lata-com-doce-de-leite-23861524-o696ppevnz_70f8f7cf.png"],
    descricao:
      "Chocotone artesanal coberto com chocolate ao leite e splits lacrentes, recheado com doce de leite cremoso no ponto perfeito dentro da lata colecionável Feliz Natal.",
  },
  {
    id: "panetone-lata-pacoca",
    slug: "lata-pacoca",
    tipo: "Presentes > Panetone Trufado na Lata",
    capaFeed: "lata-pacoca.jpg",
    fotosAdicionais: ["/assets/aistudio/lata-com-pa-oca-a162d957-fwjio9f7zz_16fb554e.png"],
    descricao:
      "Panetone artesanal de massa macia recheado com creme de paçoca artesanal e farofinha lacrente de amendoim torrado, acompanhado de lata colecionável xadrez Feliz Natal.",
  },
  {
    id: "panetone-carrossel-trufado",
    slug: "carrossel-trufado",
    tipo: "Presentes > Panetone Trufado",
    capaFeed: "carrossel-trufado.jpg",
    fotosAdicionais: ["/assets/aistudio/42217-462dc62b-pc7u4bip7f_7937ab2c.png"],
    descricao:
      "Chocotone alto de massa artesanal transbordando com ganache cremosa de chocolate belga e granulados nobres, entregue na caixa vintage Carrossel com alça de fita.",
  },
  {
    id: "panetone-casinha-acreditar",
    slug: "casinha-acreditar",
    tipo: "Presentes > Duo Mini Panetones",
    capaFeed: "casinha-acreditar.jpg",
    fotosAdicionais: ["/assets/aistudio/6097-casinha-com-alca-2-mini-panetones-acreditar-4-c2ce4e3a-gislb771ak_18c701bb.png"],
    descricao:
      "Casinha natalina azul ilustrada com alça de fita de cetim e dois mini panetones artesanais recheados com chocolate nobre (um polvilhado com leite Ninho e outro com creme de avelã e wafer).",
  },
  {
    id: "panetone-casinha-quebra-nozes",
    slug: "casinha-quebra-nozes",
    tipo: "Presentes > Duo Mini Panetones",
    capaFeed: "casinha-quebra-nozes.jpg",
    fotosAdicionais: ["/assets/aistudio/6099-casinha-com-alca-2-mini-panetones-1-43526481-gketi5ri8a_86699adb.png"],
    descricao:
      "Casinha colecionável Quebra-Nozes em vermelho e verde com bandeja listrada trazendo dois mini panetones trufados finalizados com chocolate branco e ao leite.",
  },
  {
    id: "panetone-laco-rubi",
    slug: "laco-rubi",
    tipo: "Presentes > Mini Panetone Artesanal",
    capaFeed: "laco-rubi.jpg",
    fotosAdicionais: ["/assets/aistudio/45931-844d4ae4-e0o6sdqa7m_9251232e.png"],
    descricao:
      "Mini panetone artesanal coberto com chocolate nobre no saquinho cristal com laço largo de cetim rubi e embalagem natalina Boas Festas, pronto para presentear clientes, amigos e equipe.",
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

export function montarCatalogoPanetones(): string {
  const linhas = CATALOGO_PANETONES.map((p) => {
    const kit = findKit(p.id);
    if (!kit) throw new Error(`peça da Coleção Panetones sem preço no carrinho: ${p.id}`);

    const valores: Record<(typeof COLUNAS)[number], string> = {
      id: p.id,
      title: kit.title,
      description: p.descricao,
      availability: kit.availableForSale === false ? "out of stock" : "in stock",
      condition: "new",
      price: `${Number(kit.price).toFixed(2)} BRL`,
      link: `${SITE}/panetones#${p.slug}`,
      image_link: `${FEED_IMG}${p.capaFeed}`,
      additional_image_link: p.fotosAdicionais.slice(0, 10).map((f) => `${SITE}${f}`).join(","),
      brand: "Lacrê",
      product_type: p.tipo,
    };

    return COLUNAS.map((c) => celula(valores[c])).join(",");
  });

  return [COLUNAS.join(","), ...linhas].join("\n") + "\n";
}

export function handleCatalogoPanetones(): Response {
  return new Response(montarCatalogoPanetones(), {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'inline; filename="catalogo-lacre-panetones.csv"',
      "cache-control": "public, max-age=900",
    },
  });
}
