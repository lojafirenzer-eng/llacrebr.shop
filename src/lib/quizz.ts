// Motor consultivo do funil /quizz da Lacrê.
// Reaproveita 100% dos 7 sabores oficiais de morango liofilizado (cart-core.js),
// vídeos oficiais, fotos de embalagem e copy da página inicial.

import { KITS, findKit, type Kit } from "@/lib/cart";

export type ChocolatePreference = "leite" | "branco" | "intenso" | "novidades";
export type OccasionChoice = "para-mim" | "presentear" | "compartilhar";
export type SugarPreference = "tradicional" | "zero" | "misto";

export interface QuizAnswers {
  chocolate: ChocolatePreference | null;
  occasion: OccasionChoice | null;
  sugar: SugarPreference | null;
}

export interface FlavorProfile {
  kitId: string;
  name: string;
  shortName: string;
  badge?: string;
  image: string;
  coatHex: string;
  tagline: string;
  description: string;
  tastingNote: string;
  isZeroVegan: boolean;
}

export interface QuizRecommendation {
  primary: FlavorProfile;
  mix: FlavorProfile[];
  headline: string;
  consultantReason: string;
  occasionTip: string;
}

export const FLAVOR_PROFILES: FlavorProfile[] = [
  {
    kitId: "lacre-leite",
    name: "Lacrê Ao Leite",
    shortName: "Ao Leite",
    image: "/lacre/embalagens/leite.webp?v=3",
    coatHex: "#7A4A2E",
    tagline: "Clássico, cremoso e equilibrado",
    description:
      "A combinação clássica para quem ama chocolate ao leite e quer experimentar a crocância do morango liofilizado.",
    tastingNote: "Doçura aconchegante que abraça o azedinho natural do morango inteiro.",
    isZeroVegan: false,
  },
  {
    kitId: "lacre-branco",
    name: "Lacrê Branco",
    shortName: "Branco",
    image: "/lacre/embalagens/branco.webp?v=3",
    coatHex: "#E9D9BC",
    tagline: "Aveludado e doce na medida",
    description:
      "Cobertura cremosa de chocolate branco contrastando com o frescor lacrente do morango inteiro por dentro.",
    tastingNote: "Derrete suave na boca e destaca o perfume natural da fruta.",
    isZeroVegan: false,
  },
  {
    kitId: "lacre-rubi",
    name: "Lacrê Rubi",
    shortName: "Rubi",
    image: "/lacre/embalagens/rubi.webp?v=3",
    coatHex: "#D45F75",
    tagline: "Visual marcante e notas frutadas",
    description:
      "Chocolate rosa rubi com notas levemente frutadas que potencializam o estalo do morango liofilizado.",
    tastingNote: "Surpreendente no visual e no paladar — sucesso imediato para presentear.",
    isZeroVegan: false,
  },
  {
    kitId: "lacre-limao",
    name: "Lacrê Limão Siciliano",
    shortName: "Limão Siciliano",
    image: "/lacre/embalagens/limao.webp?v=3",
    coatHex: "#EBCF4E",
    tagline: "Cítrico, leve e zero enjoativo",
    description:
      "O toque refrescante do chocolate de limão siciliano encontra o azedinho lacrente do morango.",
    tastingNote: "Um dos favoritos de quem gosta de sabores diferentes e leves.",
    isZeroVegan: false,
  },
  {
    kitId: "lacre-70",
    name: "Lacrê 70% Cacau",
    shortName: "70% Cacau",
    image: "/lacre/embalagens/70-cacau.webp?v=3",
    coatHex: "#4A2A1F",
    tagline: "Intenso, sofisticado e marcante",
    description:
      "Cobertura intensa 70% cacau para equilibrar a acidez natural do morango lacrente sem excesso de doçura.",
    tastingNote: "Ideal para acompanhar um café passado ou encerrar a refeição.",
    isZeroVegan: false,
  },
  {
    kitId: "lacre-zero-preto",
    name: "Lacrê Preto Zero Açúcar & Vegano",
    shortName: "Preto Zero",
    badge: "Zero & Vegano",
    image: "/lacre/embalagens/zero-preto.webp?v=3",
    coatHex: "#3A2219",
    tagline: "Cacau intenso sem açúcar adicionado",
    description:
      "Chocolate escuro zero açúcar e vegano envolvendo morangos lacrentes, sem gosto artificial.",
    tastingNote: "A escolha certeira para curtir um doce de verdade na rotina equilibrada.",
    isZeroVegan: true,
  },
  {
    kitId: "lacre-zero-branco",
    name: "Lacrê Branco Zero Açúcar & Vegano",
    shortName: "Branco Zero",
    badge: "Zero & Vegano",
    image: "/lacre/embalagens/zero-branco.webp?v=3",
    coatHex: "#E5D6B8",
    tagline: "Cremoso, suave e zero açúcar",
    description:
      "A maciez do chocolate branco em versão zero açúcar e vegana, com o estalo leve do morango liofilizado.",
    tastingNote: "Leve, cremoso e surpreendente desde a primeira mordida.",
    isZeroVegan: true,
  },
];

export function getFlavorProfile(kitId: string): FlavorProfile {
  return FLAVOR_PROFILES.find((f) => f.kitId === kitId) ?? FLAVOR_PROFILES[0]!;
}

export function getFlavorKit(kitId: string): Kit {
  return findKit(kitId) ?? KITS[0]!;
}

export const CHOCOLATE_OPTIONS: {
  value: ChocolatePreference;
  label: string;
  hint: string;
  swatch: string;
  previewImage: string;
}[] = [
  {
    value: "leite",
    label: "Chocolate ao leite",
    hint: "Clássico, cremoso e irresistível",
    swatch: "#7A4A2E",
    previewImage: "/lacre/embalagens/leite.webp?v=3",
  },
  {
    value: "branco",
    label: "Chocolate branco",
    hint: "Aveludado, suave e delicado",
    swatch: "#E9D9BC",
    previewImage: "/lacre/embalagens/branco.webp?v=3",
  },
  {
    value: "intenso",
    label: "Chocolate mais intenso",
    hint: "70% Cacau ou Zero Açúcar marcante",
    swatch: "#4A2A1F",
    previewImage: "/lacre/embalagens/70-cacau.webp?v=3",
  },
  {
    value: "novidades",
    label: "Gosto de experimentar novidades",
    hint: "Rubi frutado ou Limão Siciliano",
    swatch: "#D45F75",
    previewImage: "/lacre/embalagens/rubi.webp?v=3",
  },
];

export const OCCASION_OPTIONS: {
  value: OccasionChoice;
  label: string;
  hint: string;
}[] = [
  {
    value: "para-mim",
    label: "Para mim mesmo",
    hint: "Aquele docinho lacrente para o café ou para levar na bolsa",
  },
  {
    value: "presentear",
    label: "Para presentear alguém",
    hint: "Um mimo diferente em pacote selado pronto para surpreender",
  },
  {
    value: "compartilhar",
    label: "Para compartilhar",
    hint: "Abrir no meio da roda, em casa ou no trabalho e ver sumir",
  },
];

export const SUGAR_OPTIONS: {
  value: SugarPreference;
  label: string;
  hint: string;
}[] = [
  {
    value: "tradicional",
    label: "Sabores tradicionais",
    hint: "Ao Leite, Branco, Rubi, Limão Siciliano ou 70% Cacau",
  },
  {
    value: "zero",
    label: "Zero Açúcar & Vegano",
    hint: "Preto Zero ou Branco Zero, sem gosto artificial",
  },
  {
    value: "misto",
    label: "Quero misturar estilos",
    hint: "Combinação equilibrada para provar diferentes camadas",
  },
];

export function computeQuizRecommendation(answers: QuizAnswers): QuizRecommendation {
  const chocolate = answers.chocolate ?? "leite";
  const occasion = answers.occasion ?? "para-mim";
  const sugar = answers.sugar ?? "tradicional";

  let primaryId = "lacre-leite";
  let mixIds: [string, string, string] = ["lacre-leite", "lacre-rubi", "lacre-limao"];
  let consultantReason =
    "A combinação clássica para quem ama chocolate ao leite e quer experimentar a crocância do morango liofilizado.";

  if (sugar === "zero") {
    if (chocolate === "branco" || chocolate === "novidades") {
      primaryId = "lacre-zero-branco";
      mixIds = ["lacre-zero-branco", "lacre-zero-preto", "lacre-70"];
      consultantReason =
        "Você busca cremosidade suave sem abrir mão de uma receita zero açúcar e vegana — o Branco Zero entrega exatamente esse equilíbrio.";
    } else {
      primaryId = "lacre-zero-preto";
      mixIds = ["lacre-zero-preto", "lacre-zero-branco", "lacre-70"];
      consultantReason =
        "Para quem quer sabor de chocolate de verdade sem açúcar adicionado e 100% vegano, o Preto Zero é o favorito absoluto da Lacrê.";
    }
  } else {
    switch (chocolate) {
      case "leite":
        primaryId = "lacre-leite";
        mixIds =
          sugar === "misto"
            ? ["lacre-leite", "lacre-rubi", "lacre-zero-preto"]
            : ["lacre-leite", "lacre-rubi", "lacre-limao"];
        consultantReason =
          "A combinação clássica para quem ama chocolate ao leite cremoso contrastando com o estalo leve do morango liofilizado.";
        break;
      case "branco":
        primaryId = "lacre-branco";
        mixIds =
          sugar === "misto"
            ? ["lacre-branco", "lacre-rubi", "lacre-zero-branco"]
            : ["lacre-branco", "lacre-rubi", "lacre-leite"];
        consultantReason =
          "A suavidade aveludada do chocolate branco realça o azedinho natural do morango inteiro sem ficar enjoativo.";
        break;
      case "intenso":
        primaryId = "lacre-70";
        mixIds =
          sugar === "misto"
            ? ["lacre-70", "lacre-zero-preto", "lacre-leite"]
            : ["lacre-70", "lacre-zero-preto", "lacre-rubi"];
        consultantReason =
          "Notas marcantes de 70% cacau que equilibram a fruta liofilizada com sofisticação — perfeito para quem prefere menos doçura.";
        break;
      case "novidades":
        primaryId = occasion === "compartilhar" ? "lacre-limao" : "lacre-rubi";
        mixIds =
          primaryId === "lacre-limao"
            ? ["lacre-limao", "lacre-rubi", "lacre-branco"]
            : ["lacre-rubi", "lacre-limao", "lacre-leite"];
        consultantReason =
          primaryId === "lacre-limao"
            ? "O frescor cítrico do Limão Siciliano com o morango lacrente surpreende logo na primeira mordida e conquista todo mundo na roda."
            : "O Chocolate Rubi entrega cor rosada natural, notas frutadas e uma apresentação marcante para sair do óbvio.";
        break;
    }
  }

  let occasionTip =
    "Como é para o seu próprio momento, o pacote selado de 250 g pode ficar guardado em local fresco e seco (conforme a validade impressa no rótulo) e vai na bolsa sem precisar de geladeira.";
  if (occasion === "presentear") {
    occasionTip =
      "Para presentear, o visual das embalagens Lacrê chama atenção na hora — e o mix com 3 sabores cria uma experiência de degustação completa.";
  } else if (occasion === "compartilhar") {
    occasionTip =
      "Para compartilhar, levar 3 sabores (750 g) evita disputa pelo último morango — e todos os pedidos contam com Correios Grátis para todo o Brasil.";
  }

  const primary = getFlavorProfile(primaryId);
  const mix = mixIds.map((id) => getFlavorProfile(id));

  return {
    primary,
    mix,
    headline: `Pelo seu gosto, o ${primary.name} combina perfeitamente com você.`,
    consultantReason,
    occasionTip,
  };
}

// Materiais oficiais da página inicial (vídeos MP4, fotos de embalagem, processo, tabela comparativa e FAQ)
export const HERO_MEDIA_SLIDES = [
  {
    id: "video-estalo",
    type: "video" as const,
    src: "/lacre/video/estalo.mp4?v=2",
    poster: "/lacre/video/estalo-poster.webp?v=2",
    thumb: "/lacre/video/estalo-poster.webp?v=2",
    label: "Vídeo do estalo real",
    caption: "A casquinha estala e o morango liofilizado aparece, leve e lacrente.",
  },
  {
    id: "linha-completa",
    type: "image" as const,
    src: "/lacre/embalagens/linha-completa.webp?v=3",
    thumb: "/lacre/embalagens/linha-completa.webp?v=3",
    label: "Os 7 sabores (250 g)",
    caption: "Linha Lacrê com os 7 sabores em embalagens stand-up seladas de 250 g.",
  },
  {
    id: "pov-corte",
    type: "image" as const,
    src: "/lacre/embalagens/pov-corte.webp",
    thumb: "/lacre/embalagens/pov-corte.webp",
    label: "Morango inteiro por dentro",
    caption: "Mão partindo ao meio um morango lacrente coberto de chocolate, mostrando o interior vermelho.",
  },
  {
    id: "detalhe",
    type: "image" as const,
    src: "/lacre/embalagens/detalhe.webp",
    thumb: "/lacre/embalagens/detalhe.webp",
    label: "Textura das coberturas",
    caption: "Morangos lacrentes cobertos de chocolate ao leite, branco, rubi e limão siciliano.",
  },
  {
    id: "mix-3",
    type: "image" as const,
    src: "/lacre/embalagens/mix-3-sabores.webp?v=3",
    thumb: "/lacre/embalagens/mix-3-sabores.webp?v=3",
    label: "Mix 3 sabores (750 g)",
    caption: "Mix Lacrê com 3 pacotes de 250 g: ideal para provar diferentes sabores com Correios Grátis para todo o Brasil.",
  },
];

export const HOME_SENSATIONS = [
  {
    num: "01",
    title: "O estalo",
    description: "A primeira mordida quebra a cobertura e o morango lacrente faz barulho.",
    image: "/lacre/embalagens/pov-corte.webp",
    alt: "Mão partindo ao meio um morango lacrente coberto de chocolate",
  },
  {
    num: "02",
    title: "A fruta",
    description: "O sabor azedinho do morango aparece e equilibra o doce do chocolate.",
    image: "/lacre/embalagens/detalhe.webp",
    alt: "Morangos liofilizados cortados mostrando a fruta inteira por dentro da cobertura",
  },
  {
    num: "03",
    title: "O derreter",
    description: "A cobertura derrete devagar e deixa vontade de pegar o próximo.",
    image: "/lacre/embalagens/pov-sabores.webp",
    alt: "Morangos lacrentes cobertos de chocolates de sabores diferentes",
  },
];

export const HOME_PROCESS_STEPS = [
  {
    step: 1,
    title: "Congelamento",
    description: "O morango é congelado logo depois de preparado.",
    videoSrc: "/lacre/video/processo-liofilizacao.mp4",
    poster: "/lacre/video/processo-liofilizacao-poster.webp",
    badge: "1 · Congelamento",
  },
  {
    step: 2,
    title: "Liofilização",
    description:
      "Em baixa pressão, a água congelada sai da fruta. O morango mantém formato, cor e sabor, e fica leve e lacrente.",
    videoSrc: "/lacre/video/processo-liofilizacao.mp4",
    poster: "/lacre/video/processo-liofilizacao-poster.webp",
    badge: "2 · Liofilização",
  },
  {
    step: 3,
    title: "Drageado",
    description: "Cada morango ganha camadas de chocolate até formar a casquinha.",
    videoSrc: "/lacre/video/processo-drageado.mp4",
    poster: "/lacre/video/processo-drageado-poster.webp",
    badge: "3 · Drageado",
  },
  {
    step: 4,
    title: "Pacote selado",
    description: "Embalado em pacote stand-up selado de 250 g, com lote, ingredientes, tabela nutricional e validade impressos no rótulo.",
    videoSrc: "/lacre/video/processo-pacote.mp4",
    poster: "/lacre/video/processo-pacote-poster.webp",
    badge: "4 · Pacote selado",
  },
];

export const HOME_COMPARISON_ROWS = [
  { label: "Processo", lacre: "Fruta inteira liofilizada a frio + banho de chocolate", fresh: "Fruta in natura banhada na hora" },
  { label: "Textura", lacre: "Lacrente e aerada por dentro, cremosa por fora", fresh: "Suculenta e macia" },
  { label: "Conservação", lacre: "Local fresco e seco, sem precisar de geladeira", fresh: "Sob refrigeração" },
  { label: "Validade", lacre: "Conforme validade impressa no rótulo (pacote fechado)", fresh: "Consumo em poucos dias" },
  { label: "Transporte", lacre: "Embalagem stand-up selada, prática para levar", fresh: "Sensível a impacto e umidade" },
  { label: "Sabores", lacre: "7 sabores oficiais, incluindo 2 zero açúcar & veganos", fresh: "Varia conforme a doceria" },
];

export const HOME_OCCASIONS = [
  { title: "Com o café", description: "O docinho do fim da tarde, sem precisar de prato." },
  { title: "De presente", description: "Um mimo diferente, que chega pronto para dar." },
  { title: "Na bolsa", description: "Pacote selado para levar ao trabalho ou na viagem." },
  { title: "Para dividir", description: "Abra o pacote no meio da roda e veja sumir." },
];

export const HOME_FAQS = [
  {
    q: "O que é morango liofilizado?",
    a: "É o morango de verdade que passou pela liofilização: a fruta é congelada e a água sai dela em baixa pressão, sem cozinhar. Assim ela mantém o formato, a cor e o sabor, e fica leve e lacrente. Depois, cada morango é coberto (drageado) com chocolate.",
  },
  {
    q: "Qual é a diferença entre os sabores?",
    a: "Muda a cobertura. São 7: Ao Leite, Branco, Rubi, Limão Siciliano, 70% Cacau, Preto Zero Açúcar & Vegano e Branco Zero Açúcar & Vegano. O morango lacrente por dentro é o mesmo em todos.",
  },
  {
    q: "Quais sabores são zero açúcar e veganos?",
    a: "Somente o Preto Zero Açúcar & Vegano e o Branco Zero Açúcar & Vegano. Os outros 5 sabores levam açúcar na cobertura.",
  },
  {
    q: "Quanto vem em cada pacote?",
    a: "Cada pacote tem 250 g e vem selado.",
  },
  {
    q: "Qual é a validade e como guardar?",
    a: "A data de validade e o lote vêm impressos no rótulo de cada pacote fechado. Guarde em local fresco e seco, longe do calor e do sol, e feche bem o pacote após abrir para manter a crocância.",
  },
  {
    q: "Em quanto tempo meu pedido chega e quanto custa o frete?",
    a: "Despachamos de São Paulo – SP em até 24 horas úteis após a aprovação do pagamento. Oferecemos Correios Grátis (Envio Econômico, 11 a 14 dias úteis) para todo o Brasil em qualquer pedido, além das opções pagas Correios SEDEX (3 a 6 dias úteis) e Correios Expresso (2 a 4 dias úteis).",
  },
  {
    q: "Quais são as formas de pagamento?",
    a: "Pix (aprovação na hora) ou cartão de crédito em até 5x. O preço é o mesmo nas duas formas: R$ 35,89 por pacote de 250 g, com desconto progressivo nos kits.",
  },
];

// Guias interativos /mimo/* sugeridos no resultado do quiz, pela ocasião e pela preferência de açúcar.
export const MIMO_GUIAS = {
  anfitria: { href: "/mimo/anfitria", titulo: "O Efeito Anfitriã Magnética", resumo: "Checklist de 10 minutos para receber visitas e montar a mesa." },
  encontro: { href: "/mimo/encontro", titulo: "O Roteiro do Encontro Inesquecível", resumo: "Checklist do clima, jogo dos sabores às cegas e perguntas para a conversa render." },
  presente: { href: "/mimo/presente", titulo: "A Estratégia do Presente Inesquecível", resumo: "15 dedicatórias prontas para copiar e o kit certo para cada pessoa." },
  "sem-culpa": { href: "/mimo/sem-culpa", titulo: "O Manual do Prazer Sem Culpa", resumo: "Como curtir um doce no meio da tarde com equilíbrio." },
  "ritual-16h": { href: "/mimo/ritual-16h", titulo: "O Ritual das 16h", resumo: "Uma pausa de 5 minutos com café, com timer." },
} as const;
export type MimoGuia = keyof typeof MIMO_GUIAS;

export function mimoParaRespostas(occasion: OccasionChoice | null, sugar: SugarPreference | null): { principal: MimoGuia; outros: MimoGuia[] } {
  let principal: MimoGuia = "ritual-16h";
  if (sugar === "zero") principal = "sem-culpa";
  else if (occasion === "presentear") principal = "presente";
  else if (occasion === "compartilhar") principal = "anfitria";
  const ordem: MimoGuia[] = occasion === "presentear" ? ["encontro", "anfitria", "ritual-16h", "sem-culpa", "presente"] : ["encontro", "presente", "anfitria", "ritual-16h", "sem-culpa"];
  return { principal, outros: ordem.filter((g) => g !== principal) };
}

// ---------- /quizz-mimo: momento -> guia interativo -> combinação ideal ----------
export const MOMENTO_OPTIONS: { value: MimoGuia; label: string }[] = [
  { value: "anfitria", label: "Receber visitas e impressionar" },
  { value: "encontro", label: "Uma noite especial a dois" },
  { value: "presente", label: "Presentear alguém com bom gosto" },
  { value: "sem-culpa", label: "Doce sem culpa / rotina leve" },
  { value: "ritual-16h", label: "Pausa do café / relaxar às 16h" },
];

const FOTO: Record<string, { foto: string; nome: string }> = {
  leite: { foto: "/lacre/embalagens/leite.webp?v=3", nome: "Ao Leite" },
  branco: { foto: "/lacre/embalagens/branco.webp?v=3", nome: "Branco" },
  rubi: { foto: "/lacre/embalagens/rubi.webp?v=3", nome: "Rubi" },
  limao: { foto: "/lacre/embalagens/limao.webp?v=3", nome: "Limão Siciliano" },
  "70": { foto: "/lacre/embalagens/70-cacau.webp?v=3", nome: "70% Cacau" },
  "zero-preto": { foto: "/lacre/embalagens/zero-preto.webp?v=3", nome: "Preto Zero Açúcar & Vegano" },
  "zero-branco": { foto: "/lacre/embalagens/zero-branco.webp?v=3", nome: "Branco Zero Açúcar & Vegano" },
};

const KIT_POR_MOMENTO: Record<MimoGuia, { id: string; sabores: string[]; porque: string }> = {
  anfitria: { id: "leve3:leite.rubi.limao", sabores: ["leite", "rubi", "limao"], porque: "Um clássico, um frutado e um cítrico: agrada a mesa inteira." },
  encontro: { id: "leve3:rubi.70.limao", sabores: ["rubi", "70", "limao"], porque: "Os três sabores do jogo às cegas, do mais doce ao mais intenso." },
  presente: { id: "kit-presente", sabores: ["rubi", "branco", "limao"], porque: "Os sabores que mais surpreendem quem prova pela primeira vez." },
  "sem-culpa": { id: "kit-trio-zero", sabores: ["70", "zero-preto", "zero-branco"], porque: "Intenso e Zero Açúcar & Vegano para o doce do dia a dia." },
  "ritual-16h": { id: "leve3:leite.branco.70", sabores: ["leite", "branco", "70"], porque: "Do mais suave ao mais intenso, para acompanhar o café." },
};

/** Kit recomendado para o momento. Quem escolhe Zero Açúcar & Vegano recebe o trio com os Zero. */
export function momentoKit(momento: MimoGuia, sugar: SugarPreference | null) {
  const base = sugar === "zero" ? KIT_POR_MOMENTO["sem-culpa"] : KIT_POR_MOMENTO[momento];
  const porque = sugar === "zero" && momento !== "sem-culpa" ? "Você pediu Zero Açúcar & Vegano: o trio com os dois Zero e o 70% Cacau." : base.porque;
  return { id: base.id, porque, pacotes: base.sabores.map((s) => ({ slug: s, ...FOTO[s]! })) };
}
