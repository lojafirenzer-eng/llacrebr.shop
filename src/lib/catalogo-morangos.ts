// Feed agendado do catálogo Morangos Crocantes Lacrê (/), em CSV.
// Compatível com X Shopping Manager, Meta Commerce, TikTok Catalog e Google Merchant.
// As 18 fotos criativas de UGC/POV aparecem EXCLUSIVAMENTE neste feed como foto principal (image_link),
// sem alterar nenhuma foto exibida nas páginas do site.
// Os preços vêm diretamente do carrinho (cart-core), mantendo sincronia automática com o site.
import { findKit } from "@/lib/cart";
import { SITE_URL } from "@/lib/site-url";

const SITE = SITE_URL;
const FEED_IMG = `${SITE}/assets/aistudio/`;
const SITE_IMG = `${SITE}/lacre/embalagens/`;

export type ItemCatalogoMorangos = {
  id: string;
  kitId: string;
  itemGroupId: string;
  titulo: string;
  tipo: string;
  ancora: string;
  capaFeed: string;
  fotosAdicionais: string[];
  descricao: string;
};

export const CATALOGO_MORANGOS: ItemCatalogoMorangos[] = [
  {
    id: "morango-trio-viral",
    kitId: "leve3:leite.rubi.limao",
    itemGroupId: "lacre-morangos-kits",
    titulo: "Kit Trio Viral Lacrê — Ao Leite, Rubi e Limão Siciliano (3 × 250 g)",
    tipo: "Morangos Crocantes > Kits de 3 sabores",
    ancora: "#kits",
    capaFeed: "input_file_114_3bf038d2.png",
    fotosAdicionais: ["mix-3-sabores.webp", "detalhe.webp", "pov-corte.webp", "linha-completa.webp"],
    descricao:
      "Os 3 sabores mais desejados da Lacrê no mesmo pedido: Ao Leite, Chocolate Rubi e Limão Siciliano. Morango inteiro liofilizado e crocante em casquinha de chocolate (3 pacotes de 250 g com 10% OFF), Pix ou até 5x no cartão pelo mesmo preço e Correios Grátis.",
  },
  {
    id: "morango-ao-leite-drageas",
    kitId: "lacre-leite",
    itemGroupId: "lacre-morangos-sabores",
    titulo: "Lacrê Morango Crocante Ao Leite — Drágeas Grandes (250 g)",
    tipo: "Morangos Crocantes > Ao Leite",
    ancora: "#comprar",
    capaFeed: "input_file_115_de5cb10e.png",
    fotosAdicionais: ["leite.webp", "detalhe.webp", "pov-corte.webp"],
    descricao:
      "Morango inteiro liofilizado coberto com chocolate ao leite cremoso em drágeas generosas que estalam na primeira mordida. Pacote selado de 250 g com Correios Grátis para todo o Brasil e pagamento no Pix ou em até 5x no cartão.",
  },
  {
    id: "morango-rubi-drageas",
    kitId: "lacre-rubi",
    itemGroupId: "lacre-morangos-sabores",
    titulo: "Lacrê Morango Crocante Chocolate Rubi — Cor Natural (250 g)",
    tipo: "Morangos Crocantes > Rubi",
    ancora: "#comprar",
    capaFeed: "input_file_118_1cf9056e.png",
    fotosAdicionais: ["rubi.webp", "detalhe.webp", "pov-sabores.webp"],
    descricao:
      "Drágeas rosadas de chocolate Rubi envolvendo morangos inteiros liofilizados: aroma frutado marcante, textura crocante por dentro e cremosa por fora. Pacote de 250 g com Correios Grátis e até 5x no cartão.",
  },
  {
    id: "morango-limao-siciliano-pov",
    kitId: "lacre-limao",
    itemGroupId: "lacre-morangos-sabores",
    titulo: "Lacrê Morango Crocante Limão Siciliano — Sabor Cítrico (250 g)",
    tipo: "Morangos Crocantes > Limão Siciliano",
    ancora: "#comprar",
    capaFeed: "input_file_120_8b996e94.png",
    fotosAdicionais: ["limao.webp", "detalhe.webp", "pov-sabores.webp"],
    descricao:
      "O sabor mais surpreendente da linha Lacrê: morango inteiro liofilizado e crocante coberto com chocolate branco sabor limão siciliano. Leve, aromático e equilibrado, em pacote selado de 250 g com Correios Grátis.",
  },
  {
    id: "morango-rubi-corte",
    kitId: "lacre-rubi",
    itemGroupId: "lacre-morangos-sabores",
    titulo: "Lacrê Morango Inteiro Rubi — Crocante e Frutado (250 g)",
    tipo: "Morangos Crocantes > Rubi",
    ancora: "#comprar",
    capaFeed: "input_file_119_7740829f.png",
    fotosAdicionais: ["rubi.webp", "pov-corte.webp", "detalhe.webp"],
    descricao:
      "O azedinho natural do chocolate Rubi encontrando o morango inteiro liofilizado por dentro. Crocante, frutado e nada enjoativo. Pacote selado de 250 g por R$ 35,89 no Pix ou em até 5x com Correios Grátis.",
  },
  {
    id: "morango-ao-leite-corte",
    kitId: "lacre-leite",
    itemGroupId: "lacre-morangos-sabores",
    titulo: "Lacrê Morango Inteiro Liofilizado Ao Leite — Super Crocante (250 g)",
    tipo: "Morangos Crocantes > Ao Leite",
    ancora: "#comprar",
    capaFeed: "input_file_116_41d74c57.png",
    fotosAdicionais: ["leite.webp", "pov-corte.webp", "detalhe.webp"],
    descricao:
      "Cada drágea guarda um morango inteiro liofilizado de verdade, preservando cor, sabor e estalo inconfundível dentro de uma casquinha de chocolate ao leite. Pacote de 250 g com Correios Grátis para todo o Brasil.",
  },
  {
    id: "morango-rubi-teste",
    kitId: "lacre-rubi",
    itemGroupId: "lacre-morangos-sabores",
    titulo: "Lacrê Chocolate Rubi — O Sabor Mais Curioso (250 g)",
    tipo: "Morangos Crocantes > Rubi",
    ancora: "#comprar",
    capaFeed: "input_file_117_521c12f6.png",
    fotosAdicionais: ["rubi.webp", "mix-3-sabores.webp", "detalhe.webp"],
    descricao:
      "Descubra o famoso morango crocante com Chocolate Rubi da Lacrê: casquinha cremosa de notas frutadas e interior leve que estala na mordida. Pacote selado de 250 g com despacho rápido de SP e Correios Grátis.",
  },
  {
    id: "morango-limao-corte",
    kitId: "lacre-limao",
    itemGroupId: "lacre-morangos-sabores",
    titulo: "Lacrê Limão Siciliano — Contraste Cítrico & Crocante (250 g)",
    tipo: "Morangos Crocantes > Limão Siciliano",
    ancora: "#comprar",
    capaFeed: "input_file_122_89ea93bf.png",
    fotosAdicionais: ["limao.webp", "pov-corte.webp", "pov-sabores.webp"],
    descricao:
      "O contraste refrescante do limão siciliano com o morango inteiro liofilizado super crocante por dentro. Leve, vibrante e irresistível em pacote selado de 250 g com Correios Grátis.",
  },
  {
    id: "morango-limao-raspas",
    kitId: "lacre-limao",
    itemGroupId: "lacre-morangos-sabores",
    titulo: "Lacrê Limão Siciliano com Notas Cítricas — Drágeas 250 g",
    tipo: "Morangos Crocantes > Limão Siciliano",
    ancora: "#comprar",
    capaFeed: "input_file_121_131fa857.png",
    fotosAdicionais: ["limao.webp", "mix-3-sabores.webp", "detalhe.webp"],
    descricao:
      "Drágeas generosas de morango inteiro liofilizado envoltas em cobertura cremosa de limão siciliano com aroma cítrico marcante. Pacote de 250 g pelo mesmo preço no Pix ou em até 5x e Correios Grátis.",
  },
  {
    id: "morango-limao-carro",
    kitId: "lacre-limao",
    itemGroupId: "lacre-morangos-sabores",
    titulo: "Lacrê Limão Siciliano — Snack Prático para Levar (250 g)",
    tipo: "Morangos Crocantes > Limão Siciliano",
    ancora: "#comprar",
    capaFeed: "input_file_129_dcc88bd6.png",
    fotosAdicionais: ["limao.webp", "detalhe.webp", "linha-completa.webp"],
    descricao:
      "Embalagem stand-up selada com zíper abre-e-fecha para levar na bolsa, no carro ou na viagem sem perder a crocância. Morango inteiro liofilizado com chocolate Limão Siciliano (250 g) e Correios Grátis.",
  },
  {
    id: "morango-limao-mordida",
    kitId: "lacre-limao",
    itemGroupId: "lacre-morangos-sabores",
    titulo: "Lacrê Limão Siciliano — Refrescante e Mega Crocante (250 g)",
    tipo: "Morangos Crocantes > Limão Siciliano",
    ancora: "#comprar",
    capaFeed: "input_file_130_10f73c3b.png",
    fotosAdicionais: ["limao.webp", "pov-corte.webp", "detalhe.webp"],
    descricao:
      "Combinação viciante de chocolate branco cítrico de limão siciliano com morango inteiro liofilizado que estala a cada mordida. Pacote selado de 250 g com Correios Grátis para todo o Brasil.",
  },
  {
    id: "morango-trio-descoberta",
    kitId: "leve3:leite.rubi.limao",
    itemGroupId: "lacre-morangos-kits",
    titulo: "Kit Descoberta do Ano Lacrê — Trio 3 Sabores (3 × 250 g, -10% OFF)",
    tipo: "Morangos Crocantes > Kits de 3 sabores",
    ancora: "#kits",
    capaFeed: "input_file_131_7800dd10.png",
    fotosAdicionais: ["mix-3-sabores.webp", "pov-sabores.webp", "linha-completa.webp"],
    descricao:
      "Experiência completa com 3 pacotes de 250 g (Ao Leite, Rubi e Limão Siciliano) com 10% de desconto progressivo. Ideal para provar os três favoritos ou dividir com quem você gosta, com Correios Grátis.",
  },
  {
    id: "morango-trio-serie",
    kitId: "leve3:leite.rubi.limao",
    itemGroupId: "lacre-morangos-kits",
    titulo: "Kit Maratona de Série Lacrê — Ao Leite, Rubi e Limão (3 × 250 g)",
    tipo: "Morangos Crocantes > Kits de 3 sabores",
    ancora: "#kits",
    capaFeed: "input_file_123_99fb399d.png",
    fotosAdicionais: ["mix-3-sabores.webp", "leite.webp", "rubi.webp", "limao.webp"],
    descricao:
      "O trio perfeito para acompanhar sua série favorita no sofá: 1 pacote Ao Leite, 1 Rubi e 1 Limão Siciliano (750 g no total) com 10% OFF, Pix ou até 5x no cartão e Correios Grátis.",
  },
  {
    id: "morango-rubi-camada-grossa",
    kitId: "lacre-rubi",
    itemGroupId: "lacre-morangos-sabores",
    titulo: "Lacrê Rubi — Camada Generosa de Chocolate & Morango Inteiro (250 g)",
    tipo: "Morangos Crocantes > Rubi",
    ancora: "#comprar",
    capaFeed: "input_file_127_506db015.png",
    fotosAdicionais: ["rubi.webp", "pov-corte.webp", "detalhe.webp"],
    descricao:
      "Camada generosa de chocolate Rubi que derrete na boca revelando o morango inteiro liofilizado vermelho e crocante por dentro. Pacote selado de 250 g com Correios Grátis para todo o Brasil.",
  },
  {
    id: "morango-ao-leite-crec",
    kitId: "lacre-leite",
    itemGroupId: "lacre-morangos-sabores",
    titulo: "Lacrê Ao Leite — O Crec da Primeira Mordida (250 g)",
    tipo: "Morangos Crocantes > Ao Leite",
    ancora: "#comprar",
    capaFeed: "input_file_124_80fcca94.png",
    fotosAdicionais: ["leite.webp", "pov-corte.webp", "detalhe.webp"],
    descricao:
      "Chocolate ao leite cremoso por fora e morango inteiro mega crocante por dentro: o estalo na primeira mordida que conquistou todo mundo. Pacote de 250 g por R$ 35,89 com Correios Grátis.",
  },
  {
    id: "morango-dupla-tarde",
    kitId: "kit-dupla-frutada",
    itemGroupId: "lacre-morangos-kits",
    titulo: "Kit Dupla Frutada Lacrê — Rubi + Limão Siciliano (2 × 250 g, -5% OFF)",
    tipo: "Morangos Crocantes > Kits de 2 sabores",
    ancora: "#kits",
    capaFeed: "input_file_126_672abd0e.png",
    fotosAdicionais: ["rubi.webp", "limao.webp", "pov-sabores.webp"],
    descricao:
      "A dupla perfeita para matar a vontade de doce no meio da tarde: 1 pacote de Chocolate Rubi + 1 pacote de Limão Siciliano (500 g no total) com 5% de desconto progressivo e Correios Grátis.",
  },
  {
    id: "morango-trio-degustacao",
    kitId: "leve3:leite.rubi.limao",
    itemGroupId: "lacre-morangos-kits",
    titulo: "Kit Trio Degustação Lacrê — 3 Pacotes 250 g (-10% OFF)",
    tipo: "Morangos Crocantes > Kits de 3 sabores",
    ancora: "#kits",
    capaFeed: "input_file_125_86d9ae99.png",
    fotosAdicionais: ["mix-3-sabores.webp", "detalhe.webp", "pov-corte.webp"],
    descricao:
      "Abra na mesa e veja desaparecer: kit com 3 pacotes de 250 g nos sabores Ao Leite, Rubi e Limão Siciliano com 10% OFF, mesmo preço no Pix ou em até 5x no cartão e Correios Grátis.",
  },
  {
    id: "morango-dupla-lanche",
    kitId: "kit-dupla-frutada",
    itemGroupId: "lacre-morangos-kits",
    titulo: "Kit Lanche Oficial da Tarde Lacrê — Rubi & Limão (2 × 250 g, -5% OFF)",
    tipo: "Morangos Crocantes > Kits de 2 sabores",
    ancora: "#kits",
    capaFeed: "input_file_128_d3db4f85.png",
    fotosAdicionais: ["rubi.webp", "limao.webp", "detalhe.webp"],
    descricao:
      "Dois pacotes de 250 g (Rubi + Limão Siciliano) com 5% OFF para transformar sua pausa da tarde em um momento crocante e frutado. Despacho em até 24 h úteis de SP e Correios Grátis.",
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
  "item_group_id",
] as const;

const celula = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function montarCatalogoMorangos(): string {
  const linhas = CATALOGO_MORANGOS.map((p) => {
    const kit = findKit(p.kitId);
    if (!kit) throw new Error(`variante de morango sem preço no carrinho: ${p.kitId}`);

    const valores: Record<(typeof COLUNAS)[number], string> = {
      id: p.id,
      title: p.titulo,
      description: p.descricao,
      availability: kit.availableForSale === false ? "out of stock" : "in stock",
      condition: "new",
      price: `${Number(kit.price).toFixed(2)} BRL`,
      link: `${SITE}/${p.ancora}`,
      image_link: `${FEED_IMG}${p.capaFeed}`,
      additional_image_link: p.fotosAdicionais.slice(0, 10).map((f) => `${SITE_IMG}${f}`).join(","),
      brand: "Lacrê",
      product_type: p.tipo,
      item_group_id: p.itemGroupId,
    };

    return COLUNAS.map((c) => celula(valores[c])).join(",");
  });

  return [COLUNAS.join(","), ...linhas].join("\n") + "\n";
}

export function handleCatalogoMorangos(): Response {
  return new Response(montarCatalogoMorangos(), {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'inline; filename="catalogo-lacre-morangos.csv"',
      "cache-control": "public, max-age=900",
    },
  });
}
