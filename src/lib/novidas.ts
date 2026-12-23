// Motor do Funil Consultivo Sensorial (/novidas) da Lacrê.
// Usa exclusivamente os 7 sabores reais cadastrados em public/cart/cart-core.js
// e os ativos de mídia oficiais (vídeos MP4 e fotos WebP) da página inicial.

import {
  FLAVOR_PROFILES,
  getFlavorKit,
  getFlavorProfile,
  type FlavorProfile,
} from "@/lib/quizz";

export type NovidasChocolate = "leite" | "branco" | "intenso" | "diferentes";
export type NovidasSensation = "lacrencia" | "contraste" | "cremosidade";
export type NovidasMoment = "ritual" | "serie" | "presentear" | "compartilhar";
export type NovidasPackIntent = "mix-3" | "single-1";

export interface NovidasAnswers {
  chocolate: NovidasChocolate | null;
  sensation: NovidasSensation | null;
  moment: NovidasMoment | null;
  packIntent: NovidasPackIntent | null;
}

export interface NovidasResult {
  primary: FlavorProfile;
  complementary: [FlavorProfile, FlavorProfile];
  mixIds: [string, string, string];
  compatibilityPct: number;
  personalizedExplanation: string;
  momentNote: string;
}

export const NOVIDAS_Q1_OPTIONS: {
  value: NovidasChocolate;
  title: string;
  subtitle: string;
  image: string;
  swatch: string;
}[] = [
  {
    value: "leite",
    title: "Chocolate ao Leite Clássico",
    subtitle: "Cremoso, equilibrado e impossível comer um só.",
    image: "/lacre/embalagens/leite.webp?v=4",
    swatch: "#7A4A2E",
  },
  {
    value: "branco",
    title: "Chocolate Branco Aveludado",
    subtitle: "Doce na medida certa com o contraste azedinho do morango.",
    image: "/lacre/embalagens/branco.webp?v=4",
    swatch: "#E9D9BC",
  },
  {
    value: "intenso",
    title: "Chocolate Intenso / Meio Amargo",
    subtitle: "Sofisticado, marcante e menos doce.",
    image: "/lacre/embalagens/70-cacau.webp?v=4",
    swatch: "#4A2A1F",
  },
  {
    value: "diferentes",
    title: "Gosto de Sabores Diferentes / Surpreendentes",
    subtitle: "Quero experimentar combinações exclusivas.",
    image: "/lacre/embalagens/rubi.webp?v=4",
    swatch: "#D45F75",
  },
];

export const NOVIDAS_Q2_OPTIONS: {
  value: NovidasSensation;
  title: string;
  subtitle: string;
  image: string;
}[] = [
  {
    value: "lacrencia",
    title: "Explosão de Crocância",
    subtitle: "Sentir o morango inteiro desmanchar lacrente na boca.",
    image: "/lacre/embalagens/pov-corte.webp",
  },
  {
    value: "contraste",
    title: "Contraste Doce + Azedinho Natural",
    subtitle: "O frescor da fruta de verdade quebrando o doce do chocolate.",
    image: "/lacre/embalagens/detalhe.webp",
  },
  {
    value: "cremosidade",
    title: "Cremosidade Máxima",
    subtitle: "Camada generosa de chocolate derretendo primeiro.",
    image: "/lacre/embalagens/pov-sabores.webp",
  },
];

export const NOVIDAS_Q3_OPTIONS: {
  value: NovidasMoment;
  title: string;
  subtitle: string;
}[] = [
  {
    value: "ritual",
    title: "Meu ritual diário",
    subtitle: "Depois do almoço, com café ou no meio da tarde.",
  },
  {
    value: "serie",
    title: "Maratonar série / Filme à noite",
    subtitle: "Aquele pacote que você abre e não consegue parar.",
  },
  {
    value: "presentear",
    title: "Presentear alguém especial",
    subtitle: "Quero surpreender com algo diferente e memorável.",
  },
  {
    value: "compartilhar",
    title: "Compartilhar com família ou amigos",
    subtitle: "Para colocar na mesa e todo mundo elogiar.",
  },
];

export const NOVIDAS_Q4_OPTIONS: {
  value: NovidasPackIntent;
  title: string;
  subtitle: string;
  highlight?: string;
}[] = [
  {
    value: "mix-3",
    title: "Quero montar meu Mix Completo (3 sabores)",
    subtitle: "3 sabores (750 g) para comparar texturas · Correios Grátis em qualquer pedido",
    highlight: "Mix 3 sabores",
  },
  {
    value: "single-1",
    title: "Quero começar com 1 sabor certeiro (250g)",
    subtitle: "Ideal para experimentar meu perfil.",
  },
];

export const NOVIDAS_ANALYSIS_STEPS = [
  "Analisando suas preferências de cacau e contraste...",
  "Selecionando entre os 7 sabores oficiais da Lacrê...",
  "Verificando envio com Correios Grátis para todo o Brasil...",
] as const;

export const NOVIDAS_LYOPHILIZATION_PILLARS = [
  {
    step: "01",
    title: "Morango selecionado",
    description: "Morangos inteiros escolhidos no ponto certo e congelados rapidamente para preservar estrutura e aroma.",
    videoSrc: "/lacre/video/processo-liofilizacao.mp4",
    poster: "/lacre/video/processo-liofilizacao-poster.webp",
  },
  {
    step: "02",
    title: "Desidratado a frio (liofilização)",
    description: "A água sai em baixa pressão sem cozinhar, mantendo 100% do sabor natural e criando a crocância aerada.",
    videoSrc: "/lacre/video/processo-drageado.mp4",
    poster: "/lacre/video/processo-drageado-poster.webp",
  },
  {
    step: "03",
    title: "Banhado no chocolate e selado",
    description: "Cada morango recebe camadas cremosas de chocolate e vai para o pacote selado de 250 g com lote, ingredientes e validade impressos no rótulo.",
    videoSrc: "/lacre/video/processo-pacote.mp4",
    poster: "/lacre/video/processo-pacote-poster.webp",
  },
] as const;

export function computeNovidasResult(answers: NovidasAnswers): NovidasResult {
  const chocolate = answers.chocolate ?? "leite";
  const sensation = answers.sensation ?? "lacrencia";
  const moment = answers.moment ?? "ritual";

  let primaryId = "lacre-leite";
  let compIds: [string, string] = ["lacre-rubi", "lacre-limao"];
  let compatibilityPct = 98;

  if (chocolate === "leite") {
    primaryId = "lacre-leite";
    compIds =
      sensation === "contraste"
        ? ["lacre-rubi", "lacre-limao"]
        : sensation === "cremosidade"
          ? ["lacre-branco", "lacre-rubi"]
          : ["lacre-70", "lacre-rubi"];
    compatibilityPct = 98;
  } else if (chocolate === "branco") {
    primaryId = sensation === "lacrencia" && moment === "ritual" ? "lacre-zero-branco" : "lacre-branco";
    compIds =
      primaryId === "lacre-zero-branco"
        ? ["lacre-branco", "lacre-rubi"]
        : ["lacre-rubi", "lacre-leite"];
    compatibilityPct = 98;
  } else if (chocolate === "intenso") {
    primaryId = sensation === "lacrencia" && moment === "ritual" ? "lacre-zero-preto" : "lacre-70";
    compIds =
      primaryId === "lacre-zero-preto"
        ? ["lacre-70", "lacre-zero-branco"]
        : ["lacre-zero-preto", "lacre-leite"];
    compatibilityPct = 99;
  } else {
    // "diferentes"
    primaryId = sensation === "contraste" ? "lacre-limao" : "lacre-rubi";
    compIds =
      primaryId === "lacre-limao"
        ? ["lacre-rubi", "lacre-branco"]
        : ["lacre-limao", "lacre-leite"];
    compatibilityPct = 98;
  }

  const sensationPhrase =
    sensation === "lacrencia"
      ? "destaca o estalo leve do morango inteiro liofilizado logo na primeira mordida"
      : sensation === "contraste"
        ? "equilibra o azedinho natural da fruta com a cobertura sem nunca ficar enjoativo"
        : "entrega uma casquinha generosa que derrete devagar antes de revelar o morango lacrente";

  const momentPhrase =
    moment === "ritual"
      ? "Perfeito para o seu ritual diário com café ou depois do almoço — guardado em local fresco e seco conforme a validade impressa no rótulo."
      : moment === "serie"
        ? "Ideal para abrir no sofá durante o filme ou série: o pacote de 250 g rende bastante e não derrete na mão."
        : moment === "presentear"
          ? "A embalagem stand-up de 250 g chega selada e impecável, criando um presente diferente e memorável."
          : "Ótimo para colocar na mesa e dividir com família ou amigos — os 3 sabores agradam todos os paladares.";

  const primary = getFlavorProfile(primaryId);
  const c1 = getFlavorProfile(compIds[0]);
  const c2 = getFlavorProfile(compIds[1]);

  const chocolatePhrase =
    chocolate === "leite"
      ? "quem ama chocolate ao leite clássico"
      : chocolate === "branco"
        ? "quem adora a cremosidade do chocolate branco"
        : chocolate === "intenso"
          ? "quem prefere notas intensas e menos doces"
          : "quem gosta de descobrir combinações surpreendentes";

  return {
    primary,
    complementary: [c1, c2],
    mixIds: [primary.kitId, c1.kitId, c2.kitId],
    compatibilityPct,
    personalizedExplanation: `Criado sob medida para ${chocolatePhrase}, o ${primary.name} ${sensationPhrase}.`,
    momentNote: momentPhrase,
  };
}

export { FLAVOR_PROFILES, getFlavorKit, getFlavorProfile };
