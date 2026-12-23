// Identificação institucional e canais diretos de atendimento e privacidade (LGPD) da Lacrê.
// Fonte única reutilizada no rodapé, páginas institucionais, políticas, e-mails e checkout.
// Substitua os campos de CNPJ, WhatsApp e endereço abaixo pelos dados reais quando desejar.

export const COMPANY_INFO = {
  brandName: "Lacrê",
  slogan: "Daqui a um ano, ninguém lembra do que comeu. Lembra de quem deu.",
  domain: "lacrebr.shop",
  siteUrl: "https://lacrebr.shop",
  instagramHandle: "@lacre_presentes",
  instagramUrl: "https://instagram.com/lacre_presentes",
  twitterHandle: "@lacre_presentes",
  logoLight: "/logo-lacre.png",
  logoDark: "/logo-lacre-white.png",
  symbol: "/lacre/symbol.svg",
  legalName: "Lacrê Presentes e Confeitaria Ltda.",
  cnpj: "00.000.000/0001-00",
  cnpjFormatted: "CNPJ: 00.000.000/0001-00",
  salesPhone: "(11) 99999-0000",
  salesPhoneHref: "tel:+5511999990000",
  whatsappUrl: "https://wa.me/5511999990000",
  landlinePhone: "(11) 3000-0000",
  landlinePhoneHref: "tel:+551130000000",
  supportEmail: "vendas@lacrebr.shop",
  adminEmail: "contato@lacrebr.shop",
  privacyEmail: "privacidade@lacrebr.shop",
  dpoLabel: "Encarregado pelo Tratamento de Dados (DPO)",
  distributionLabel: "Centro de distribuição Lacrê",
  districtLabel: "São Paulo – SP",
  streetAddress: "São Paulo – SP · Atendimento exclusivo on-line",
  physicalStoreNote: "Não temos loja física",
  address: "São Paulo – SP · Atendimento exclusivo on-line",
  supportHours: "Segunda a sexta-feira, das 9h às 18h (exceto feriados)",
  paymentBrands: ["Visa", "Mastercard", "Elo", "American Express", "Hipercard"],
  shippingRuleShort: "Correios Grátis para todo o Brasil",
  shippingRuleFull:
    "Correios Grátis (Envio Econômico, 11 a 14 dias úteis) para todo o Brasil em qualquer pedido, com opções pagas de Correios SEDEX e Correios Expresso no checkout.",
  dispatchRule: "Despacho de São Paulo – SP em até 24 horas úteis após a confirmação do pagamento.",
} as const;

export interface BrandPillar {
  num: string;
  tag: string;
  title: string;
  description: string;
}

export const BRAND_TRANSPARENCY_PILLARS: BrandPillar[] = [
  {
    num: "01",
    tag: "Processo real",
    title: "Morango inteiro liofilizado e coberto com chocolate",
    description:
      "A liofilização remove a água da fruta em baixa pressão, sem cozinhar, preservando formato, cor e sabor antes do banho de chocolate nos 7 sabores Lacrê.",
  },
  {
    num: "02",
    tag: "Rotulagem clara",
    title: "Informações completas no rótulo de cada pacote",
    description:
      "Cada embalagem stand-up selada de 250 g informa peso líquido, lista de ingredientes, tabela nutricional, avisos de alergênicos, validade e conservação.",
  },
  {
    num: "03",
    tag: "Compra segura",
    title: "Envio rastreável e direito de arrependimento garantido",
    description:
      "Despacho do nosso centro de distribuição em São Paulo – SP em até 24 h úteis com código de rastreio, Correios Grátis para todo o Brasil e devolução garantida em até 7 dias corridos (art. 49 do CDC).",
  },
];
