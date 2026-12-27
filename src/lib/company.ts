// Identificação institucional e canais diretos de atendimento e privacidade (LGPD) da Lacrê.
// Fonte única reutilizada no rodapé, páginas institucionais, políticas, e-mails e checkout.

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
  legalName: "LACRE. LACRE DISTRIBUIDORA",
  tradeName: "LACRE. LACRE DISTRIBUIDORA",
  cnpj: "35.556.099/0001-97",
  cnpjFormatted: "CNPJ: 35.556.099/0001-97",
  salesPhone: "(11) 4817-0680",
  salesPhoneHref: "tel:+551148170680",
  whatsappUrl: "https://wa.me/551148170680",
  landlinePhone: "(11) 4817-0680",
  landlinePhoneHref: "tel:+551148170680",
  supportEmail: "vendas@lacrebr.shop",
  adminEmail: "contato@lacrebr.shop",
  fiscalEmail: "diretoria.lacre@gmail.com",
  privacyEmail: "privacidade@lacrebr.shop",
  dpoLabel: "Encarregado pelo Tratamento de Dados (DPO)",
  distributionLabel: "Matriz / Centro de distribuição Lacrê",
  districtLabel: "Vila Poupança, Santana de Parnaíba – SP",
  streetAddress: "Estrada Tenente Marques, 4113, Sala 7 – Vila Poupança, Santana de Parnaíba – SP, CEP 06525-001",
  physicalStoreNote: "Não temos loja física",
  address: "Estrada Tenente Marques, 4113, Sala 7 – Vila Poupança, Santana de Parnaíba – SP, CEP 06525-001",
  supportHours: "Segunda a sexta-feira, das 9h às 18h (exceto feriados)",
  paymentBrands: ["Visa", "Mastercard", "Elo", "American Express", "Hipercard"],
  shippingRuleShort: "Correios Grátis para todo o Brasil",
  shippingRuleFull:
    "Correios Grátis (Envio Econômico, 11 a 14 dias úteis) para todo o Brasil em qualquer pedido, com opções pagas de Correios SEDEX e Correios Expresso no checkout.",
  dispatchRule: "Despacho de Santana de Parnaíba – SP em até 24 horas úteis após a confirmação do pagamento.",
} as const;

export const FISCAL_INFO = {
  cnpj: "35.556.099/0001-97",
  nomeFantasia: "LACRE. LACRE DISTRIBUIDORA",
  situacaoCadastral: "ATIVA",
  dataSituacao: "19/11/2019",
  motivoSituacao: "SEM MOTIVO",
  dataAbertura: "19/11/2019",
  matrizOuFilial: "MATRIZ",
  naturezaJuridica: "2062 - SOCIEDADE EMPRESARIA LIMITADA",
  porte: "Empresa de Pequeno Porte",
  capitalSocial: "R$ 100.000,00",
  ultimaAtualizacao: "12/12/2026 21:00",
  mei: "Não",
  simplesNacional: "Sim",
  opcaoSimples: "19/11/2019",
  endereco: {
    logradouro: "ESTRADA TENENTE MARQUES",
    numero: "4113",
    complemento: "SALA 7",
    bairro: "VILA POUPANCA",
    cep: "06525-001",
    municipio: "SANTANA DE PARNAIBA",
    uf: "SP",
  },
  email: "DIRETORIA.LACRE@GMAIL.COM",
  telefone: "(11) 4817-0680",
  cnaePrincipal: "4789099 — Comércio varejista de outros produtos não especificados anteriormente",
  cnaesSecundarios: [
    "4761003 — Comércio varejista de artigos de papelaria",
    "8219999 — Preparação de documentos e serviços especializados de apoio administrativo não especificados anteriormente",
  ],
  quadroSocietario: {
    nome: "VANUZA ROSA DE SOUZA SILVA",
    qualificacao: "Sócio-Administrador",
    entrada: "19/11/2019",
  },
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
