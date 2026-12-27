// Feed agendado do catálogo Coleção Presentes — Noite Real (X Ads / Shopping Manager), em CSV.
// Compatível com X Shopping Manager, Meta Commerce, TikTok Catalog e Google Merchant.
// Inclui todas as 15 imagens enviadas para a campanha como foto principal (image_link),
// 1 por produto/variante no feed, sem alterar as imagens exibidas nas páginas do site.
// Todas apontam para https://lacrebr.shop/colecao-presentes#noite-real com preço dinâmico do carrinho.
import { findKit } from "@/lib/cart";
import { SITE_URL } from "@/lib/site-url";

const SITE = SITE_URL;
const FEED_IMG = `${SITE}/assets/aistudio/`;
const SITE_IMG = `${SITE}/lacre/presentes/`;
const KIT_ID = "presente-noite-real";
const ITEM_GROUP_ID = "lacre-presentes-noite-real";
const LINK_URL = `${SITE}/colecao-presentes#noite-real`;
const FOTOS_ADICIONAIS = [
  "noite-real.webp",
  "noite-real-macro.webp",
  "x/blue-1.jpg",
  "x/blue-2.jpg",
  "x/blue-3.jpg",
  "x/blue-4.jpg",
  "duo-real-dourado.webp",
];

export type ItemCatalogoPresentesX = {
  id: string;
  titulo: string;
  capaFeed: string;
  descricao: string;
};

export const CATALOGO_PRESENTES_X: ItemCatalogoPresentesX[] = [
  {
    id: "presente-noite-real-aberta-mesa",
    titulo: "Caixa Noite Real Lacrê — 36 Bombons Artesanais Feitos à Mão",
    capaFeed: "Chocolates_inside_open_gift_box_a8bd9363_sem-metadados_491b5450.jpg",
    descricao:
      "E por dentro é ainda mais absurdo: 36 bombons artesanais Lacrê feitos à mão para impressionar. Caixa presenteável pronta para entregar com laço de cetim. Mesmo preço no Pix ou em até 5x no cartão e Correios Grátis.",
  },
  {
    id: "presente-noite-real-carro-fechada",
    titulo: "Caixa Noite Real Lacrê — Presente com Laço de Cetim para Jantar",
    capaFeed: "Gift_box_on_car_seat_fa96ea86_sem-metadados_f7865dde.jpg",
    descricao:
      "Indo pro jantar sem medo de errar no presente: caixa Lacrê fechada com laço de cetim impecável e 36 bombons artesanais dentro. Pagamento no Pix ou em até 5x no cartão pelo mesmo preço e Correios Grátis.",
  },
  {
    id: "presente-noite-real-recheio-cremoso",
    titulo: "Caixa Noite Real Lacrê — Recheio Cremoso e Chocolate Artesanal (36 Bombons)",
    capaFeed: "Hand_holding_chocolate_over_plate_bd6a3781_sem-metadados_0bd65f48.jpg",
    descricao:
      "Olha a cremosidade desse recheio por dentro: chocolate artesanal Lacrê que todo mundo elogia quando prova. Caixa com 36 bombons finos sortidos, Pix ou até 5x sem juros e Correios Grátis.",
  },
  {
    id: "presente-noite-real-chegou-em-casa",
    titulo: "Caixa Noite Real Lacrê — Acabamento com Laço de Cetim (36 Bombons)",
    capaFeed: "Hands_opening_Lacr__gift_box_d2417597_sem-metadados_586e9f3a.jpg",
    descricao:
      "Chegou uma caixa da Lacrê aqui em casa: cuidado impecável desde o laço de cetim até cada um dos 36 bombons artesanais. Pronta para presentear, com Pix ou até 5x no cartão e Correios Grátis.",
  },
  {
    id: "presente-noite-real-carro-aberta",
    titulo: "Caixa Noite Real Lacrê — 36 Bombons Finos Prontos para Impressionar",
    capaFeed: "Opening_box_of_chocolates_3d0edd04_sem-metadados_d0fc5bc9.jpg",
    descricao:
      "Dá uma olhada no que tem aqui dentro: 36 bombons finos Lacrê que fazem você ser elogiado na hora. Ideal para jantares, comemorações e presentes marcantes. Pix ou até 5x no cartão e Correios Grátis.",
  },
  {
    id: "presente-noite-real-surpreender",
    titulo: "Presente Lacrê Noite Real — Caixa com 36 Bombons Pronta para Entregar",
    capaFeed: "Person_holding_Lacr__chocolate_box_8e71409a_sem-metadados_2d7e6423.jpg",
    descricao:
      "O jeito mais bonito de surpreender quem você gosta: presente Lacrê pronto para entregar com acabamento impecável e 36 bombons artesanais. Mesmo preço no Pix ou em até 5x e Correios Grátis.",
  },
  {
    id: "presente-noite-real-surpreender-v2",
    titulo: "Presente Lacrê Noite Real — Edição Especial Entrega (36 Bombons)",
    capaFeed: "Person_holding_Lacr__chocolate_box_8e71409a_186a85d3.jpg",
    descricao:
      "Caixa Lacrê Noite Real pronta para entregar com laço de cetim e acabamento premium. São 36 bombons artesanais sortidos para surpreender quem você gosta. Pix ou até 5x sem juros e Correios Grátis.",
  },
  {
    id: "presente-noite-real-carro-aberta-v2",
    titulo: "Caixa Noite Real Lacrê — Edição Jantar Aberta (36 Bombons Finos)",
    capaFeed: "Opening_box_of_chocolates_3d0edd04_3cfa7658.jpg",
    descricao:
      "36 bombons finos Lacrê em caixa presenteável para abrir e impressionar em qualquer ocasião. Acabamento artesanal com laço de cetim. Pix ou até 5x no cartão pelo mesmo preço e Correios Grátis.",
  },
  {
    id: "presente-noite-real-aberta-mesa-v2",
    titulo: "Caixa Noite Real Lacrê — Coleção 36 Bombons Artesanais Sortidos",
    capaFeed: "Chocolates_inside_open_gift_box_a8bd9363_3f423a9e.jpg",
    descricao:
      "Seleção artesanal com 36 bombons finos Lacrê em caixa elegante com laço de cetim. Cada unidade pensada para impressionar no visual e no sabor. Pix ou até 5x no cartão e Correios Grátis.",
  },
  {
    id: "presente-noite-real-chegou-em-casa-v2",
    titulo: "Caixa Noite Real Lacrê — Unboxing em Casa com Laço (36 Bombons)",
    capaFeed: "Hands_opening_Lacr__gift_box_d2417597_4aec847a.jpg",
    descricao:
      "O cuidado do laço de cetim Lacrê antes mesmo de abrir a caixa. Dentro, 36 bombons artesanais feitos à mão prontos para encantar. Pagamento no Pix ou em até 5x sem juros e Correios Grátis.",
  },
  {
    id: "presente-noite-real-recheio-cremoso-v2",
    titulo: "Caixa Noite Real Lacrê — Destaque Recheio Cremoso (36 Bombons)",
    capaFeed: "Hand_holding_chocolate_over_plate_bd6a3781_d68d2b63.jpg",
    descricao:
      "Chocolate artesanal Lacrê com recheio cremoso irresistível que todo mundo elogia quando prova. Caixa completa com 36 bombons sortidos, Pix ou até 5x no cartão e Correios Grátis.",
  },
  {
    id: "presente-noite-real-carro-fechada-v2",
    titulo: "Caixa Noite Real Lacrê — Pronta para o Jantar com Laço de Cetim",
    capaFeed: "Gift_box_on_car_seat_fa96ea86_771f44a9.jpg",
    descricao:
      "A escolha certa para levar ao jantar sem medo de errar: caixa Lacrê fechada com laço de cetim impecável e 36 bombons finos dentro. Pix ou até 5x no cartão e Correios Grátis.",
  },
  {
    id: "presente-noite-real-nunca-falha",
    titulo: "Caixa Presenteável Lacrê Noite Real — O Presente que Nunca Falha (36 Bombons)",
    capaFeed: "Hand_holding_gift_box_37aa09a1__1__1a76b99e.jpg",
    descricao:
      "Medo de errar no presente? Esse nunca falha: caixa presenteável Lacrê com 36 bombons finos e laço de cetim impecável. Mesmo preço no Pix ou em até 5x sem juros e Correios Grátis.",
  },
  {
    id: "presente-noite-real-elogiado-noite",
    titulo: "Caixa Lacrê Noite Real — O Presente Mais Elogiado da Noite (36 Bombons)",
    capaFeed: "Holding_gift_box_with_chocolates_07af21ed_e45db2e9.jpg",
    descricao:
      "A caminho do jantar com o presente mais elogiado da noite: caixa Lacrê de 36 bombons artesanais, luxo pronto para entregar. Pix ou cartão em até 5x sem juros e Correios Grátis.",
  },
  {
    id: "presente-noite-real-mesa-jantar",
    titulo: "Caixa Lacrê Noite Real — Bombons Finos Sortidos para Jantar Especial",
    capaFeed: "Bombons_finos_Lacr__em_mesa_d6487596_a64a5e2f.jpg",
    descricao:
      "O detalhe que eleva qualquer jantar especial: bombons finos Lacrê sortidos para fechar a noite sendo elogiado pelo bom gosto. Caixa com 36 bombons, Pix ou até 5x sem juros e Correios Grátis.",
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

export function montarCatalogoPresentesX(): string {
  const kit = findKit(KIT_ID);
  if (!kit) throw new Error(`peça sem preço no carrinho: ${KIT_ID}`);

  const linhas = CATALOGO_PRESENTES_X.map((p) => {
    const valores: Record<(typeof COLUNAS)[number], string> = {
      id: p.id,
      title: p.titulo,
      description: p.descricao,
      availability: kit.availableForSale === false ? "out of stock" : "in stock",
      condition: "new",
      price: `${Number(kit.price).toFixed(2)} BRL`,
      link: LINK_URL,
      image_link: `${FEED_IMG}${p.capaFeed}`,
      additional_image_link: FOTOS_ADICIONAIS.map((f) => `${SITE_IMG}${f}`).join(","),
      brand: "Lacrê",
      product_type: "Presentes > Caixa de bombons",
      item_group_id: ITEM_GROUP_ID,
    };

    return COLUNAS.map((c) => celula(valores[c])).join(",");
  });

  return [COLUNAS.join(","), ...linhas].join("\n") + "\n";
}

export function handleCatalogoPresentesX(): Response {
  return new Response(montarCatalogoPresentesX(), {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'inline; filename="catalogo-lacre-presentes-x.csv"',
      "cache-control": "public, max-age=900",
    },
  });
}
