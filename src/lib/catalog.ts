// Catálogo estruturado da expansão Lacrê: 10 novos produtos individuais.
// Regras preservadas:
// - Os 7 sabores de Morango continuam em public/cart/cart-core.js (KITS) e na página inicial (/).
// - Os 10 novos produtos têm registros próprios com todos os 18 campos comerciais e técnicos.
// - Preços são explicitamente marcados como "temporario_teste" (nunca copiando R$ 35,89 do morango como definitivo).
// - Campos técnicos não confirmados (ingredientes, tabela nutricional, alergênicos, validade, conservação e preparo da uva no Grape Noir) permanecem como null / pendentes de cadastro oficial.

export type CatalogCategory = "Frutas com Chocolate" | "Nuts & Tâmaras" | "Frutas & Iogurte";

export type ProductGalleryItem = {
  src: string;
  alt: string;
  caption: string;
};

export type ProductMoment = {
  title: string;
  description: string;
};

export type ProductFaq = {
  question: string;
  answer: string;
};

export type ProductExperienceCard = {
  num: string;
  title: string;
  description: string;
  image: string;
  alt: string;
};

export type ProductProcessStep = {
  step: number;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  badgeLabel: string;
};

export type ProductProcessSection = {
  titleStart: string;
  titleItalic: string;
  lead: string;
  steps: ProductProcessStep[];
};

// Avaliações verificadas serão publicadas apenas quando houver registros reais por produto.
// Os pilares factuais da marca vivem em src/lib/company.ts (BRAND_TRANSPARENCY_PILLARS).
export { BRAND_TRANSPARENCY_PILLARS } from "@/lib/company";

export type CatalogProductRecord = {
  // 18 campos comerciais e cadastrais obrigatórios
  id: string;
  name: string;
  slug: string;
  category: CatalogCategory;
  shortDescription: string;
  fullDescription: string;
  mainImage: string;
  gallery: ProductGalleryItem[];
  price: number; // Preço cheio temporário para teste (referência cartão)
  promoPrice: number; // Preço promocional temporário para teste (referência)
  weight: string; // Referência de embalagem de teste (250 g)
  ingredients: string | null;
  nutritionalInfo: string | null;
  allergens: string | null;
  shelfLife: string | null;
  storage: string | null;
  stock: number;
  publishStatus: "em_breve" | "teste_ativo" | "rascunho" | "publicado";
  availableForSale: boolean;

  // Transparência comercial & editorial
  priceStatus: "temporario_teste" | "confirmado";
  weightStatus: "referencia_teste" | "confirmado";
  preparationNote?: string;
  headline: string;
  subtitle: string;
  highlights: string[];
  experienceTitle: string;
  experienceText: string;
  experienceCards: ProductExperienceCard[];
  howItIsMade: ProductProcessSection;
  consumptionMoments: ProductMoment[];
  faqs: ProductFaq[];
  ctaLabel: string;
  relatedSlugs: string[];
  seoTitle: string;
  seoDescription: string;
  accentHex: string;
};

const PROC_SELECAO = "/lacre/produtos/processo-selecao.webp";
const PROC_LIOF = "/lacre/produtos/processo-liofilizacao.webp";
const PROC_DRAGEADO = "/lacre/produtos/processo-drageado.webp";
const PROC_ENVIO = "/lacre/produtos/processo-envio.webp";

export const CATALOG_CATEGORIES: readonly ("Todos" | CatalogCategory)[] = [
  "Todos",
  "Frutas com Chocolate",
  "Nuts & Tâmaras",
  "Frutas & Iogurte",
] as const;

export const STRAWBERRY_CLASSIC = {
  name: "Lacrê Morango (7 sabores)",
  shortDescription: "Morango inteiro liofilizado e lacrente coberto de chocolate, em 7 sabores.",
  href: "/",
  image: "/lacre/embalagens/linha-completa.webp?v=3",
  category: "Linha Clássica",
  weight: "250 g",
  normalPriceLabel: "R$ 35,89",
  pixPriceLabel: "R$ 35,89",
  couponNote: "Mesmo preço no Pix e no cartão (até 5x)",
} as const;

export const NEW_PRODUCTS: CatalogProductRecord[] = [
  {
    id: "lacre-raspberry-white",
    name: "Lacrê Raspberry White",
    slug: "raspberry-white",
    category: "Frutas com Chocolate",
    shortDescription: "Framboesa lacrente com chocolate branco.",
    fullDescription:
      "Descubra uma combinação especial de framboesas com cobertura de chocolate branco. Uma experiência que reúne o sabor característico da fruta com a doçura e a cremosidade do chocolate.",
    mainImage: "/lacre/produtos/raspberry-white.webp",
    gallery: [
      {
        src: "/lacre/produtos/raspberry-white.webp",
        alt: "Embalagem stand-up pouch Lacrê Raspberry White — framboesa lacrente com chocolate branco",
        caption: "Embalagem Lacrê Raspberry White",
      },
      {
        src: "/lacre/produtos/raspberry-white-mao.webp",
        alt: "Na mão de uma framboesa coberta com chocolate branco cortada ao meio mostrando o interior rubi lacrente",
        caption: "Corte ao meio mostrando a framboesa por dentro",
      },
      {
        src: "/lacre/produtos/raspberry-white-mesa.webp",
        alt: "De Lacrê Raspberry White servido em tigela de cerâmica ao lado de um café com leite",
        caption: "Servido na mesa com café",
      },
      {
        src: "/lacre/produtos/raspberry-white-detalhe.webp",
        alt: "Detalhe macro da textura da framboesa lacrente envolta em cobertura cremosa de chocolate branco",
        caption: "Close macro da cobertura e do centro de framboesa",
      },
      {
        src: PROC_DRAGEADO,
        alt: "Processo artesanal de cobertura e drageamento com chocolate",
        caption: "Etapa de cobertura em drageadeira artesanal",
      },
      {
        src: PROC_ENVIO,
        alt: "De pacotes selados organizados na caixa de envio da loja Lacrê",
        caption: "Envio protegido em pacotes selados direto de São Paulo",
      },
    ],
    price: 64.9,
    promoPrice: 42.9,
    weight: "250 g (referência de teste)",
    ingredients: null,
    nutritionalInfo: null,
    allergens: null,
    shelfLife: null,
    storage: null,
    stock: 25,
    publishStatus: "em_breve",
    availableForSale: false,
    priceStatus: "temporario_teste",
    weightStatus: "referencia_teste",
    headline: "Uma explosão de fruta e chocolate em cada mordida.",
    subtitle: "O sabor marcante da framboesa encontra a cremosidade do chocolate branco.",
    highlights: [
      "Combinação de fruta e chocolate branco",
      "Contraste entre sabores marcantes e cremosidade",
      "Ideal para degustar ou presentear",
    ],
    experienceTitle: "Uma mordida, três sensações.",
    experienceText:
      "Primeiro, a cobertura de chocolate branco. Depois, o sabor característico da framboesa. Uma combinação para apreciar em cada mordida.",
    experienceCards: [
      {
        num: "01",
        title: "O estalo",
        description: "A primeira mordida rompe a casquinha cremosa e revela a framboesa lacrente por dentro.",
        image: "/lacre/produtos/raspberry-white-mao.webp",
        alt: "Framboesa coberta com chocolate branco cortada ao meio na mão",
      },
      {
        num: "02",
        title: "A fruta",
        description: "O toque azedinho e vibrante da framboesa equilibra perfeitamente o doce do chocolate branco.",
        image: "/lacre/produtos/raspberry-white-detalhe.webp",
        alt: "Detalhe macro da framboesa rubi envolta em chocolate branco",
      },
      {
        num: "03",
        title: "O derreter",
        description: "O chocolate branco derrete devagar no paladar e convida imediatamente para o próximo pedaço.",
        image: "/lacre/produtos/raspberry-white-mesa.webp",
        alt: "Tigela de cerâmica com Lacrê Raspberry White ao lado do café",
      },
    ],
    howItIsMade: {
      titleStart: "Da framboesa selecionada ao ",
      titleItalic: "lacrente",
      lead: "Cada etapa preserva a cor vibrante e o sabor marcante da fruta antes de receber a camada de chocolate branco.",
      steps: [
        {
          step: 1,
          title: "Seleção da fruta",
          description: "Framboesas inteiras são escolhidas por tamanho, cor e integridade antes do preparo.",
          image: PROC_SELECAO,
          imageAlt: "Seleção cuidadosa de frutas e ingredientes em bandejas culinárias",
          badgeLabel: "1 · Seleção da fruta",
        },
        {
          step: 2,
          title: "Secagem a frio",
          description: "A umidade sai da fruta sem cozinhar, mantendo o formato, a cor rubi e a crocância leve.",
          image: PROC_LIOF,
          imageAlt: "Frutas vermelhas lacrentes em bandeja após secagem a frio",
          badgeLabel: "2 · Secagem a frio",
        },
        {
          step: 3,
          title: "Cobertura cremosa",
          description: "Cada framboesa recebe camadas uniformes de chocolate branco até formar a casquinha.",
          image: PROC_DRAGEADO,
          imageAlt: "Drageamento artesanal com cobertura de chocolate",
          badgeLabel: "3 · Cobertura cremosa",
        },
        {
          step: 4,
          title: "Pacote selado",
          description: "Embalado com cuidado e enviado de São Paulo em caixa protegida para chegar intacto.",
          image: PROC_ENVIO,
          imageAlt: "Pacotes selados organizados na caixa de despacho",
          badgeLabel: "4 · Pacote selado",
        },
      ],
    },
    consumptionMoments: [
      { title: "Com café ou chá", description: "Equilibra o dulçor do chocolate branco com bebidas quentes no meio da tarde." },
      { title: "Para presentear", description: "Visual marcante em tom rubi e creme, pronto para surpreender alguém especial." },
      { title: "Sobremesa leve", description: "Algumas unidades já encerram a refeição com contraste frutado e cremoso." },
      { title: "Para compartilhar", description: "Sirva em uma tigela pequena na mesa para degustar em boa companhia." },
    ],
    faqs: [
      {
        question: "Qual é o perfil de sabor do Lacrê Raspberry White?",
        answer: "Ele combina a doçura cremosa da cobertura de chocolate branco com o toque frutado e marcante da framboesa lacrente.",
      },
      {
        question: "Os dados de ingredientes, alergênicos e tabela nutricional já estão fechados?",
        answer: "Este produto faz parte da expansão do catálogo em modo de teste. A ficha técnica completa (ingredientes, alergênicos, tabela nutricional e validade oficial) está pendente de cadastro definitivo.",
      },
      {
        question: "Posso comprar junto com os sabores tradicionais de morango?",
        answer: "Sim. Você pode combinar Lacrê Raspberry White com qualquer um dos 7 sabores originais de morango no mesmo carrinho e checkout.",
      },
      {
        question: "Como funciona o frete e o pagamento?",
        answer: "As regras são exatamente as mesmas da loja Lacrê: Correios Grátis para todo o Brasil (com opções SEDEX e Expresso no checkout), Pix ou cartão em até 5x, pelo mesmo preço.",
      },
    ],
    ctaLabel: "QUERO EXPERIMENTAR",
    relatedSlugs: ["grape-noir", "fruit-selection", "fruit-mix", "yogurt-cubes"],
    seoTitle: "Lacrê Raspberry White — Framboesa com Chocolate Branco",
    seoDescription:
      "Conheça o Lacrê Raspberry White: framboesa lacrente com cobertura de chocolate branco. Uma explosão de fruta e chocolate em cada mordida.",
    accentHex: "#C21A35",
  },
  {
    id: "lacre-grape-noir",
    name: "Lacrê Grape Noir",
    slug: "grape-noir",
    category: "Frutas com Chocolate",
    shortDescription: "Uvas com chocolate amargo.",
    fullDescription:
      "Uvas combinadas com cobertura de chocolate amargo, em uma experiência que une sabor frutado e intensidade do cacau.",
    mainImage: "/lacre/produtos/grape-noir.webp",
    gallery: [
      {
        src: "/lacre/produtos/grape-noir.webp",
        alt: "Embalagem stand-up pouch Lacrê Grape Noir — uvas com chocolate amargo",
        caption: "Embalagem Lacrê Grape Noir",
      },
      {
        src: "/lacre/produtos/grape-noir-mao.webp",
        alt: "Na mão de uma uva coberta com chocolate amargo cortada ao meio",
        caption: "Uva cortada ao meio com casquinha de chocolate amargo",
      },
      {
        src: "/lacre/produtos/grape-noir-mesa.webp",
        alt: "De Lacrê Grape Noir em prato de cerâmica ao lado de um café espresso",
        caption: "Degustação com espresso",
      },
      {
        src: "/lacre/produtos/grape-noir-detalhe.webp",
        alt: "Detalhe macro da uva envolta em cobertura intensa de chocolate amargo",
        caption: "Close macro do contraste entre uva e cacau amargo",
      },
      {
        src: PROC_DRAGEADO,
        alt: "Processo artesanal de cobertura com chocolate amargo em drageadeira",
        caption: "Cobertura com chocolate amargo",
      },
      {
        src: PROC_ENVIO,
        alt: "De pacotes selados prontos para envio na caixa Lacrê",
        caption: "Embalagem protegida pronta para despacho",
      },
    ],
    price: 64.9,
    promoPrice: 42.9,
    weight: "250 g (referência de teste)",
    ingredients: null,
    nutritionalInfo: null,
    allergens: null,
    shelfLife: null,
    storage: null,
    stock: 25,
    publishStatus: "em_breve",
    availableForSale: false,
    priceStatus: "temporario_teste",
    weightStatus: "referencia_teste",
    preparationNote:
      "Preparo da uva pendente de confirmação do fornecedor (não classificada como fresca, seca ou liofilizada até validação técnica).",
    headline: "O encontro do sabor frutado com a intensidade do cacau.",
    subtitle: "Uma combinação diferenciada para quem aprecia sabores marcantes.",
    highlights: [
      "Uva e chocolate amargo em contraste equilibrado",
      "Perfil de sabor intenso e sofisticado",
      "Uma experiência diferente para momentos de degustação",
    ],
    experienceTitle: "Cacau intenso em três tempos.",
    experienceText:
      "A cobertura de chocolate amargo abre a degustação com profundidade e notas intensas de cacau, enquanto a uva traz um contraponto frutado que prolonga o sabor.",
    experienceCards: [
      {
        num: "01",
        title: "A casquinha",
        description: "O chocolate amargo traz brilho, firmeza na mordida e notas marcantes de cacau.",
        image: "/lacre/produtos/grape-noir-mao.webp",
        alt: "Uva com chocolate amargo cortada ao meio na mão",
      },
      {
        num: "02",
        title: "O contraste frutado",
        description: "O centro de uva suaviza o amargor e cria um equilíbrio elegante e prolongado.",
        image: "/lacre/produtos/grape-noir-detalhe.webp",
        alt: "Detalhe macro de uva com chocolate amargo",
      },
      {
        num: "03",
        title: "A degustação",
        description: "Combinação ideal para saborear devagar ao lado de um espresso ou no fim do dia.",
        image: "/lacre/produtos/grape-noir-mesa.webp",
        alt: "Tigela com Lacrê Grape Noir ao lado de xícara de espresso",
      },
    ],
    howItIsMade: {
      titleStart: "Cuidado em cada etapa até o ",
      titleItalic: "cacau intenso",
      lead: "Acompanhamos cada fase da seleção e da cobertura. O método exato de preparo da uva aguarda confirmação oficial do fornecedor.",
      steps: [
        {
          step: 1,
          title: "Seleção criteriosa",
          description: "Escolha das uvas por calibre e integridade para receber a cobertura de forma uniforme.",
          image: PROC_SELECAO,
          imageAlt: "Seleção de ingredientes em bandejas culinárias",
          badgeLabel: "1 · Seleção criteriosa",
        },
        {
          step: 2,
          title: "Preparo da uva (pendente)",
          description: "Etapa técnica em validação junto ao fornecedor — não anunciamos se é fresca, seca ou liofilizada até confirmação.",
          image: "/lacre/produtos/grape-noir-mao.webp",
          imageAlt: "Uva cortada ao meio envolta em chocolate amargo",
          badgeLabel: "2 · Preparo em confirmação",
        },
        {
          step: 3,
          title: "Cobertura amarga",
          description: "Camadas de chocolate amargo envolvem cada unidade trazendo intensidade e acabamento brilhante.",
          image: PROC_DRAGEADO,
          imageAlt: "Cobertura artesanal com chocolate amargo",
          badgeLabel: "3 · Cobertura amarga",
        },
        {
          step: 4,
          title: "Pacote selado",
          description: "Embalado com proteção e enviado de São Paulo com código de rastreio oficial.",
          image: PROC_ENVIO,
          imageAlt: "Pacotes selados organizados na caixa de envio",
          badgeLabel: "4 · Pacote selado",
        },
      ],
    },
    consumptionMoments: [
      { title: "Com café espresso", description: "O amargor elegante do cacau conversa diretamente com um café bem extraído." },
      { title: "Degustação noturna", description: "Uma alternativa marcante para encerrar o dia com menos dulçor." },
      { title: "Para receber visitas", description: "Combinação diferenciada para compor tábuas ou servir após o jantar." },
      { title: "Presente sofisticado", description: "Escolha certeira para quem prefere chocolate amargo a coberturas muito doces." },
    ],
    faqs: [
      {
        question: "A uva do Lacrê Grape Noir é fresca, seca ou liofilizada?",
        answer: "O preparo exato da uva ainda está pendente de confirmação oficial do fornecedor. Assim que confirmado, atualizaremos a ficha técnica e a descrição definitiva do produto.",
      },
      {
        question: "O chocolate amargo é muito doce?",
        answer: "A proposta do Grape Noir prioriza um perfil de sabor mais intenso, contrastando o cacau amargo com o lado frutado da uva.",
      },
      {
        question: "Os dados técnicos e preço já são definitivos?",
        answer: "As vendas deste produto estão temporariamente suspensas até a confirmação oficial de ingredientes, tabela nutricional, alergênicos, peso líquido, validade e preço definitivo com o fornecedor.",
      },
      {
        question: "Posso finalizar junto com outros itens Lacrê no mesmo checkout?",
        answer: "Sim, o item utiliza o mesmo carrinho e as mesmas regras de pagamento e envio de toda a loja.",
      },
    ],
    ctaLabel: "DESCOBRIR GRAPE NOIR",
    relatedSlugs: ["pistachio-dark", "raspberry-white", "fruit-selection", "almond-crunch"],
    seoTitle: "Lacrê Grape Noir — Uvas com Chocolate Amargo",
    seoDescription:
      "Descubra o Lacrê Grape Noir: uvas combinadas com cobertura de chocolate amargo, unindo sabor frutado e intensidade do cacau.",
    accentHex: "#C21A35",
  },
  {
    id: "lacre-banana-bites",
    name: "Lacrê Banana Bites",
    slug: "banana-bites",
    category: "Frutas com Chocolate",
    shortDescription: "Pedaços de banana com chocolate.",
    fullDescription:
      "Pedaços de banana combinados com cobertura de chocolate, em pequenos formatos para aproveitar e compartilhar.",
    mainImage: "/lacre/produtos/banana-bites.webp",
    gallery: [
      {
        src: "/lacre/produtos/banana-bites.webp",
        alt: "Embalagem stand-up pouch Lacrê Banana Bites — pedaços de banana com chocolate",
        caption: "Embalagem Lacrê Banana Bites",
      },
      {
        src: "/lacre/produtos/banana-bites-mao.webp",
        alt: "Na mão de um bite de banana coberto com chocolate mordido ao meio",
        caption: "Interior dourado da banana coberto de chocolate",
      },
      {
        src: "/lacre/produtos/banana-bites-mesa.webp",
        alt: "De Lacrê Banana Bites servido em tigela de cerâmica ao lado de café quente",
        caption: "Servido na mesa para o café da tarde",
      },
      {
        src: "/lacre/produtos/banana-bites-detalhe.webp",
        alt: "Detalhe macro de medalhões de banana cobertos com chocolate revelando o interior dourado",
        caption: "Close macro dos medalhões de banana com chocolate",
      },
      {
        src: PROC_DRAGEADO,
        alt: "Processo artesanal de cobertura com chocolate ao leite",
        caption: "Cobertura uniforme de chocolate",
      },
      {
        src: PROC_ENVIO,
        alt: "De pacotes selados prontos para envio na caixa Lacrê",
        caption: "Envio seguro em pacotes selados direto de São Paulo",
      },
    ],
    price: 58.9,
    promoPrice: 38.9,
    weight: "250 g (referência de teste)",
    ingredients: null,
    nutritionalInfo: null,
    allergens: null,
    shelfLife: null,
    storage: null,
    stock: 25,
    publishStatus: "em_breve",
    availableForSale: false,
    priceStatus: "temporario_teste",
    weightStatus: "referencia_teste",
    headline: "Pequenos bites, grandes momentos de sabor.",
    subtitle: "Banana e chocolate em uma combinação prática para degustar.",
    highlights: [
      "Combinação clássica de banana e chocolate",
      "Formato prático em pequenos bites",
      "Ideal para degustação ao longo do dia e para compartilhar",
    ],
    experienceTitle: "Formato de mordida prática, sabor afetivo.",
    experienceText:
      "O chocolate envolve cada pedacinho de banana na medida certa para uma mordida prática, equilibrando doçura natural da fruta e cremosidade do cacau.",
    experienceCards: [
      {
        num: "01",
        title: "Mordida na medida",
        description: "Pequenos medalhões pensados para degustar sem sujeira e sem precisar partir.",
        image: "/lacre/produtos/banana-bites-mao.webp",
        alt: "Bite de banana com chocolate mordido na mão",
      },
      {
        num: "02",
        title: "Banana & cacau",
        description: "O encontro acolhedor da doçura natural da banana com a cobertura de chocolate.",
        image: "/lacre/produtos/banana-bites-detalhe.webp",
        alt: "Detalhe macro dos bites de banana cobertos de chocolate",
      },
      {
        num: "03",
        title: "Pausa perfeita",
        description: "Combina naturalmente com o café da manhã, da tarde ou para dividir na mesa.",
        image: "/lacre/produtos/banana-bites-mesa.webp",
        alt: "Tigela de Lacrê Banana Bites ao lado de caneca de café",
      },
    ],
    howItIsMade: {
      titleStart: "Da banana em rodelas aos ",
      titleItalic: "bites perfeitos",
      lead: "Corte uniforme, preparo cuidadoso e banho de chocolate pensado para manter cada bite prático e saboroso.",
      steps: [
        {
          step: 1,
          title: "Seleção e corte",
          description: "Bananas selecionadas são fatiadas em pequenos pedaços de tamanho uniforme.",
          image: PROC_SELECAO,
          imageAlt: "Ingredientes selecionados em bandejas de preparo",
          badgeLabel: "1 · Seleção e corte",
        },
        {
          step: 2,
          title: "Preparo da fruta",
          description: "Os pedaços passam pelo preparo que concentra o sabor e dá estrutura para o banho de chocolate.",
          image: "/lacre/produtos/banana-bites-mao.webp",
          imageAlt: "Detalhe do interior da banana no bite com chocolate",
          badgeLabel: "2 · Preparo da fruta",
        },
        {
          step: 3,
          title: "Banho de chocolate",
          description: "Cada bite é envolvido com chocolate cremoso formando uma camada lisa e equilibrada.",
          image: PROC_DRAGEADO,
          imageAlt: "Cobertura artesanal com chocolate derretido",
          badgeLabel: "3 · Banho de chocolate",
        },
        {
          step: 4,
          title: "Pacote selado",
          description: "Pronto para levar na bolsa, deixar na mesa do escritório ou compartilhar.",
          image: PROC_ENVIO,
          imageAlt: "Pacotes selados organizados na caixa de envio",
          badgeLabel: "4 · Pacote selado",
        },
      ],
    },
    consumptionMoments: [
      { title: "Na pausa do trabalho", description: "Formato em bites práticos para comer sem sujeira durante a rotina." },
      { title: "Com café coado", description: "Banana e chocolate formam uma das duplas mais acolhedoras para o café da tarde." },
      { title: "Para dividir", description: "Fácil de compartilhar com amigos, família ou na mesa de reuniões." },
      { title: "Antes ou depois do passeio", description: "Embalagem prática para ter sempre à mão na bolsa ou mochila." },
    ],
    faqs: [
      {
        question: "Qual é o formato do Lacrê Banana Bites?",
        answer: "Ele vem em pequenos pedaços (bites) de banana com cobertura de chocolate, pensados para degustação prática e compartilhamento.",
      },
      {
        question: "O preço exibido já é o valor final de lançamento?",
        answer: "As vendas estão suspensas enquanto finalizamos a rotulagem oficial. Preço definitivo, ingredientes, alergênicos e informações nutricionais serão publicados antes da abertura dos pedidos.",
      },
      {
        question: "O preço muda no Pix ou no cartão?",
        answer: "Não. O preço é o mesmo no Pix e no cartão de crédito (em até 5x), seguindo as regras do carrinho Lacrê.",
      },
    ],
    ctaLabel: "EXPERIMENTAR BANANA BITES",
    relatedSlugs: ["almond-crunch", "raspberry-white", "mango-crisps", "fruit-mix"],
    seoTitle: "Lacrê Banana Bites — Pedaços de Banana com Chocolate",
    seoDescription:
      "Experimente o Lacrê Banana Bites: pedaços de banana com cobertura de chocolate em pequenos formatos práticos para degustar e compartilhar.",
    accentHex: "#C21A35",
  },
  {
    id: "lacre-almond-crunch",
    name: "Lacrê Almond Crunch",
    slug: "almond-crunch",
    category: "Nuts & Tâmaras",
    shortDescription: "Amêndoas cobertas com chocolate.",
    fullDescription:
      "Amêndoas cobertas com chocolate, reunindo a textura característica das nuts com a experiência de uma cobertura saborosa.",
    mainImage: "/lacre/produtos/almond-crunch.webp",
    gallery: [
      {
        src: "/lacre/produtos/almond-crunch.webp",
        alt: "Embalagem stand-up pouch Lacrê Almond Crunch — amêndoas cobertas com chocolate",
        caption: "Embalagem Lacrê Almond Crunch",
      },
      {
        src: "/lacre/produtos/almond-crunch-mao.webp",
        alt: "Na mão de uma amêndoa inteira coberta com chocolate partida ao meio",
        caption: "Amêndoa inteira e lacrente por dentro",
      },
      {
        src: "/lacre/produtos/almond-crunch-mesa.webp",
        alt: "De Lacrê Almond Crunch servido em tigela de cerâmica ao lado de um cappuccino",
        caption: "Acompanhamento clássico do café",
      },
      {
        src: "/lacre/produtos/almond-crunch-detalhe.webp",
        alt: "Detalhe macro de amêndoas inteiras cobertas com chocolate mostrando o interior lacrente",
        caption: "Close macro da amêndoa envolta em chocolate",
      },
      {
        src: PROC_DRAGEADO,
        alt: "Drageamento artesanal de amêndoas em chocolate derretido",
        caption: "Drageamento artesanal em camadas de chocolate",
      },
      {
        src: PROC_ENVIO,
        alt: "De pacotes selados prontos para despacho Lacrê",
        caption: "Pacotes selados enviados com proteção de São Paulo",
      },
    ],
    price: 67.9,
    promoPrice: 44.9,
    weight: "250 g (referência de teste)",
    ingredients: null,
    nutritionalInfo: null,
    allergens: null,
    shelfLife: null,
    storage: null,
    stock: 25,
    publishStatus: "em_breve",
    availableForSale: false,
    priceStatus: "temporario_teste",
    weightStatus: "referencia_teste",
    headline: "Crocância em dobro. Sabor que conquista.",
    subtitle: "Amêndoas e chocolate em uma combinação especial.",
    highlights: [
      "Amêndoas selecionadas e cobertura de chocolate",
      "Textura lacrente marcante a cada unidade",
      "Ideal para acompanhar café ou degustar a qualquer hora",
    ],
    experienceTitle: "A firmeza da amêndoa com a suavidade do chocolate.",
    experienceText:
      "Primeiro a cobertura se funde no paladar; logo depois, a crocância firme da amêndoa assume o protagonismo em um contraste clássico e irresistível.",
    experienceCards: [
      {
        num: "01",
        title: "Casquinha macia",
        description: "Camada generosa de chocolate que derrete assim que encontra o calor do paladar.",
        image: "/lacre/produtos/almond-crunch-mao.webp",
        alt: "Amêndoa coberta com chocolate cortada ao meio na mão",
      },
      {
        num: "02",
        title: "Nuts lacrentes",
        description: "Amêndoas inteiras entregando uma crocância firme e notas tostadas elegantes.",
        image: "/lacre/produtos/almond-crunch-detalhe.webp",
        alt: "Close macro de amêndoa inteira com chocolate",
      },
      {
        num: "03",
        title: "Par do café",
        description: "Harmonização certeira com cappuccino, espresso ou na pausa da tarde.",
        image: "/lacre/produtos/almond-crunch-mesa.webp",
        alt: "Lacrê Almond Crunch servido em tigela ao lado de cappuccino",
      },
    ],
    howItIsMade: {
      titleStart: "Da amêndoa inteira ao ",
      titleItalic: "drageado lacrente",
      lead: "Amêndoas selecionadas ganham camadas sucessivas de chocolate em movimento contínuo até o brilho perfeito.",
      steps: [
        {
          step: 1,
          title: "Seleção das amêndoas",
          description: "Grãos inteiros e uniformes são separados para garantir crocância consistente.",
          image: PROC_SELECAO,
          imageAlt: "Amêndoas e nuts selecionadas em bandejas culinárias",
          badgeLabel: "1 · Seleção das amêndoas",
        },
        {
          step: 2,
          title: "Ponto de crocância",
          description: "Preparo pensado para realçar o aroma e a firmeza natural das amêndoas.",
          image: "/lacre/produtos/almond-crunch-mao.webp",
          imageAlt: "Interior da amêndoa lacrente coberta com chocolate",
          badgeLabel: "2 · Ponto de crocância",
        },
        {
          step: 3,
          title: "Drageamento",
          description: "Na drageadeira, cada amêndoa recebe camadas finas e homogêneas de chocolate.",
          image: PROC_DRAGEADO,
          imageAlt: "Amêndoas sendo cobertas em drageadeira de cobre com chocolate",
          badgeLabel: "3 · Drageamento",
        },
        {
          step: 4,
          title: "Pacote selado",
          description: "Embalado em stand-up pouch com proteção para manter a crocância até chegar na sua casa.",
          image: PROC_ENVIO,
          imageAlt: "Pacotes selados organizados na caixa de despacho",
          badgeLabel: "4 · Pacote selado",
        },
      ],
    },
    consumptionMoments: [
      { title: "Com o café", description: "Acompanhamento clássico para café espresso, cappuccino ou coado." },
      { title: "No escritório", description: "Snack sofisticado para manter por perto durante o expediente." },
      { title: "Em tábuas e encontros", description: "Combina muito bem ao lado de queijos suaves e bebidas quentes." },
      { title: "Para presentear", description: "Clássico universal que agrada facilmente diferentes paladares." },
    ],
    faqs: [
      {
        question: "As amêndoas vêm inteiras?",
        answer: "O produto reúne amêndoas com cobertura de chocolate destacando a textura lacrente característica da oleaginosa. Os detalhes completos de ingredientes e alergênicos serão confirmados na ficha técnica oficial.",
      },
      {
        question: "Existe informação oficial de alergênicos cadastrada?",
        answer: "A lista oficial de ingredientes e alergênicos está pendente de cadastro comercial. Em caso de alergia a oleaginosas, leite ou traços, aguarde a confirmação do rótulo definitivo.",
      },
      {
        question: "Posso aproveitar o frete grátis comprando mais itens?",
        answer: "Sim! Todas as compras na loja seguem as mesmas condições de entrega: Correios Grátis e opções SEDEX e Expresso no checkout.",
      },
    ],
    ctaLabel: "QUERO ALMOND CRUNCH",
    relatedSlugs: ["pistachio-dark", "date-pistachio", "banana-bites", "grape-noir"],
    seoTitle: "Lacrê Almond Crunch — Amêndoas Cobertas com Chocolate",
    seoDescription:
      "Conheça o Lacrê Almond Crunch: amêndoas cobertas com chocolate com crocância em dobro. Ideal para acompanhar café ou degustar.",
    accentHex: "#C21A35",
  },
  {
    id: "lacre-pistachio-dark",
    name: "Lacrê Pistachio Dark",
    slug: "pistachio-dark",
    category: "Nuts & Tâmaras",
    shortDescription: "Pistache com chocolate amargo.",
    fullDescription:
      "Pistaches combinados com chocolate amargo, em uma apresentação gourmet para quem gosta de combinações intensas.",
    mainImage: "/lacre/produtos/pistachio-dark.webp",
    gallery: [
      {
        src: "/lacre/produtos/pistachio-dark.webp",
        alt: "Embalagem stand-up pouch Lacrê Pistachio Dark — pistache com chocolate amargo",
        caption: "Embalagem Lacrê Pistachio Dark",
      },
      {
        src: "/lacre/produtos/pistachio-dark-mao.webp",
        alt: "Na mão de um pistache coberto com chocolate amargo cortado ao meio mostrando o verde vibrante",
        caption: "Pistache verde inteiro sob camada de chocolate amargo",
      },
      {
        src: "/lacre/produtos/pistachio-dark-mesa.webp",
        alt: "De Lacrê Pistachio Dark servido em prato de cerâmica artesanal ao lado de um espresso",
        caption: "Degustação gourmet com espresso",
      },
      {
        src: "/lacre/produtos/pistachio-dark-detalhe.webp",
        alt: "Detalhe macro de pistaches verdes vibrantes envoltos em chocolate amargo",
        caption: "Close macro do pistache com chocolate amargo",
      },
      {
        src: PROC_DRAGEADO,
        alt: "Processo artesanal de cobertura com chocolate amargo em drageadeira",
        caption: "Drageamento em chocolate amargo",
      },
      {
        src: PROC_ENVIO,
        alt: "De pacotes selados organizados na caixa de envio Lacrê",
        caption: "Envio seguro em pacotes selados",
      },
    ],
    price: 74.9,
    promoPrice: 49.9,
    weight: "250 g (referência de teste)",
    ingredients: null,
    nutritionalInfo: null,
    allergens: null,
    shelfLife: null,
    storage: null,
    stock: 25,
    publishStatus: "em_breve",
    availableForSale: false,
    priceStatus: "temporario_teste",
    weightStatus: "referencia_teste",
    headline: "Uma combinação sofisticada para quem aprecia sabores marcantes.",
    subtitle: "Pistache e chocolate amargo em uma experiência premium.",
    highlights: [
      "Pistache e chocolate amargo em equilíbrio gourmet",
      "Apresentação premium para paladares exigentes",
      "Ideal para degustações especiais e presentes",
    ],
    experienceTitle: "Notas de pistache e cacau em camadas.",
    experienceText:
      "O chocolate amargo envolve o pistache em uma camada rica e elegante, ressaltando o sabor delicado e amanteigado da oleaginosa a cada mordida.",
    experienceCards: [
      {
        num: "01",
        title: "Cacau marcante",
        description: "A cobertura de chocolate amargo entrega intensidade limpa, sem excesso de doçura.",
        image: "/lacre/produtos/pistachio-dark-mao.webp",
        alt: "Pistache com chocolate amargo cortado ao meio na mão",
      },
      {
        num: "02",
        title: "Pistache vibrante",
        description: "O interior verde e aromático do pistache traz crocância delicada e sabor inconfundível.",
        image: "/lacre/produtos/pistachio-dark-detalhe.webp",
        alt: "Close macro de pistache verde envolto em chocolate amargo",
      },
      {
        num: "03",
        title: "Momento gourmet",
        description: "Feito para degustar sem pressa ao lado de um espresso ou servir em ocasiões especiais.",
        image: "/lacre/produtos/pistachio-dark-mesa.webp",
        alt: "Prato artesanal com Lacrê Pistachio Dark e café espresso",
      },
    ],
    howItIsMade: {
      titleStart: "Do pistache selecionado ao ",
      titleItalic: "acabamento gourmet",
      lead: "Pistaches escolhidos um a um recebem camadas de chocolate amargo para equilibrar crocância e profundidade.",
      steps: [
        {
          step: 1,
          title: "Seleção de pistaches",
          description: "Grãos de cor viva e perfil aromático marcante são separados para a linha gourmet.",
          image: PROC_SELECAO,
          imageAlt: "Pistaches e nuts selecionados em bandejas culinárias",
          badgeLabel: "1 · Seleção de pistaches",
        },
        {
          step: 2,
          title: "Preparo das nuts",
          description: "Cuidado para preservar a textura firme e as notas características do pistache.",
          image: "/lacre/produtos/pistachio-dark-mao.webp",
          imageAlt: "Detalhe do pistache inteiro envolto em chocolate amargo",
          badgeLabel: "2 · Preparo das nuts",
        },
        {
          step: 3,
          title: "Camadas de chocolate amargo",
          description: "Drageamento lento que cria uma cobertura uniforme e de brilho sofisticado.",
          image: PROC_DRAGEADO,
          imageAlt: "Drageadeira artesanal com chocolate amargo",
          badgeLabel: "3 · Chocolate amargo",
        },
        {
          step: 4,
          title: "Embalagem protegida",
          description: "Selado em pacote stand-up e despachado de São Paulo com rastreio oficial.",
          image: PROC_ENVIO,
          imageAlt: "Pacotes selados organizados na caixa de despacho",
          badgeLabel: "4 · Embalagem protegida",
        },
      ],
    },
    consumptionMoments: [
      { title: "Degustações especiais", description: "Feito para saborear sem pressa em momentos de pausa." },
      { title: "Com café especial", description: "Realça notas de cacau e castanhas presentes em grãos selecionados." },
      { title: "Presente gourmet", description: "Combinação nobre que transmite cuidado e sofisticação." },
      { title: "Após o jantar", description: "Substitui sobremesas pesadas com uma mordida intensa e refinada." },
    ],
    faqs: [
      {
        question: "Qual é o diferencial do Lacrê Pistachio Dark?",
        answer: "A combinação de pistaches com cobertura de chocolate amargo entrega um perfil mais intenso e menos adocicado, ideal para quem gosta de sabores gourmet marcantes.",
      },
      {
        question: "Qual é o teor exato de cacau e a lista de ingredientes?",
        answer: "Os detalhes técnicos de formulação, teor exato de cacau, ingredientes, alergênicos e tabela nutricional estão pendentes de cadastro oficial.",
      },
      {
        question: "Como funciona a entrega?",
        answer: "Despacho a partir de São Paulo (SP) com Correios Grátis para todo o Brasil e opções pagas SEDEX e Expresso no checkout.",
      },
    ],
    ctaLabel: "DESCOBRIR PISTACHIO DARK",
    relatedSlugs: ["date-pistachio", "almond-crunch", "grape-noir", "fruit-selection"],
    seoTitle: "Lacrê Pistachio Dark — Pistache com Chocolate Amargo",
    seoDescription:
      "Descubra o Lacrê Pistachio Dark: pistache com chocolate amargo em uma combinação sofisticada e apresentação gourmet.",
    accentHex: "#C21A35",
  },
  {
    id: "lacre-fruit-mix",
    name: "Lacrê Fruit Mix",
    slug: "fruit-mix",
    category: "Frutas & Iogurte",
    shortDescription: "Mix de frutas liofilizadas.",
    fullDescription:
      "Uma seleção de frutas liofilizadas em uma embalagem, reunindo diferentes cores, formatos e sabores em uma experiência lacrente.",
    mainImage: "/lacre/produtos/fruit-mix.webp",
    gallery: [
      {
        src: "/lacre/produtos/fruit-mix.webp",
        alt: "Embalagem stand-up pouch Lacrê Fruit Mix — mix de frutas liofilizadas lacrentes",
        caption: "Embalagem Lacrê Fruit Mix",
      },
      {
        src: "/lacre/produtos/fruit-mix-mao.webp",
        alt: "Na palma da mão de pedaços coloridos de frutas liofilizadas lacrentes",
        caption: "Variedade de frutas lacrentes na mão",
      },
      {
        src: "/lacre/produtos/fruit-mix-mesa.webp",
        alt: "De Lacrê Fruit Mix servido em tigela de cerâmica sobre mesa de madeira",
        caption: "Colorido e pronto para servir em bowls",
      },
      {
        src: "/lacre/produtos/fruit-mix-detalhe.webp",
        alt: "Detalhe macro de frutas liofilizadas coloridas com textura leve e lacrente",
        caption: "Close macro da textura leve e lacrente",
      },
      {
        src: PROC_LIOF,
        alt: "Bandeja de frutas liofilizadas lacrentes saindo do processo a frio",
        caption: "Frutas após liofilização em baixa pressão",
      },
      {
        src: PROC_ENVIO,
        alt: "De pacotes selados prontos para despacho Lacrê",
        caption: "Pacotes selados enviados com proteção de São Paulo",
      },
    ],
    price: 59.9,
    promoPrice: 39.9,
    weight: "250 g (referência de teste)",
    ingredients: null,
    nutritionalInfo: null,
    allergens: null,
    shelfLife: null,
    storage: null,
    stock: 25,
    publishStatus: "em_breve",
    availableForSale: false,
    priceStatus: "temporario_teste",
    weightStatus: "referencia_teste",
    headline: "Várias frutas. Uma experiência surpreendentemente lacrente.",
    subtitle: "Uma seleção de frutas para descobrir diferentes sabores.",
    highlights: [
      "Mix variado de frutas liofilizadas",
      "Variedade de sabores e cores em uma única embalagem",
      "Textura leve e lacrente característica da liofilização",
      "Diferentes frutas em uma seleção prática",
    ],
    experienceTitle: "Cada punhado, um novo sabor lacrente.",
    experienceText:
      "A liofilização preserva a cor, o aroma e o sabor característico das frutas em uma textura leve e lacrente — sem precisar escolher apenas uma fruta por pacote.",
    experienceCards: [
      {
        num: "01",
        title: "Cores vibrantes",
        description: "Como a fruta não é cozida, ela mantém o visual natural e colorido de cada variedade.",
        image: "/lacre/produtos/fruit-mix-mao.webp",
        alt: "Frutas liofilizadas coloridas na palma da mão",
      },
      {
        num: "02",
        title: "Estalo leve",
        description: "Textura seca e aerada que estala na primeira mordida e libera o aroma da fruta.",
        image: "/lacre/produtos/fruit-mix-detalhe.webp",
        alt: "Close macro das frutas liofilizadas lacrentes",
      },
      {
        num: "03",
        title: "Versátil no dia",
        description: "Perfeito para comer puro como snack ou finalizar iogurtes e bowls.",
        image: "/lacre/produtos/fruit-mix-mesa.webp",
        alt: "Tigela de cerâmica com Lacrê Fruit Mix sobre mesa de madeira",
      },
    ],
    howItIsMade: {
      titleStart: "Da fruta fresca ao mix ",
      titleItalic: "lacrente",
      lead: "A liofilização remove a água da fruta em baixa pressão e baixa temperatura, sem fritar e sem cozinhar.",
      steps: [
        {
          step: 1,
          title: "Seleção e corte",
          description: "Diferentes frutas são higienizadas, selecionadas e cortadas em pedaços ideais para degustação.",
          image: PROC_SELECAO,
          imageAlt: "Seleção de frutas frescas em bandejas",
          badgeLabel: "1 · Seleção e corte",
        },
        {
          step: 2,
          title: "Liofilização",
          description: "Em baixa pressão, a água congelada sai da fruta mantendo formato, cor viva e textura lacrente.",
          image: PROC_LIOF,
          imageAlt: "Frutas liofilizadas lacrentes em bandeja de aço inox",
          badgeLabel: "2 · Liofilização",
        },
        {
          step: 3,
          title: "Combinação do mix",
          description: "As frutas lacrentes são reunidas em uma seleção equilibrada de sabores e formatos.",
          image: "/lacre/produtos/fruit-mix-mesa.webp",
          imageAlt: "Mix colorido de frutas liofilizadas em tigela",
          badgeLabel: "3 · Combinação do mix",
        },
        {
          step: 4,
          title: "Pacote selado",
          description: "Embalado contra umidade para preservar o estalo leve até o último pedaço.",
          image: PROC_ENVIO,
          imageAlt: "Pacotes selados organizados para envio",
          badgeLabel: "4 · Pacote selado",
        },
      ],
    },
    consumptionMoments: [
      { title: "Snack leve do dia", description: "Pronto para abrir e comer entre uma tarefa e outra." },
      { title: "Com iogurte ou bowls", description: "Adiciona cor e crocância instantânea no café da manhã." },
      { title: "Na mochila ou viagem", description: "Leve de carregar e prático para qualquer trajeto." },
      { title: "Para experimentar em grupo", description: "Cada pessoa encontra sua fruta favorita dentro do mesmo pacote." },
    ],
    faqs: [
      {
        question: "O Lacrê Fruit Mix leva cobertura de chocolate?",
        answer: "Não. O Fruit Mix é uma seleção de frutas liofilizadas lacrentes, focado na variedade de sabores e texturas das frutas.",
      },
      {
        question: "Quais frutas exatas compõem o mix oficial?",
        answer: "A lista definitiva de frutas, proporções, ingredientes e tabela nutricional será confirmada na ficha técnica oficial antes do lançamento comercial final.",
      },
      {
        question: "Como conservar a crocância após abrir?",
        answer: "Recomenda-se manter a embalagem bem fechada em local seco e fresco. As orientações oficiais de conservação e validade constarão no rótulo definitivo.",
      },
    ],
    ctaLabel: "ESCOLHER MEU FRUIT MIX",
    relatedSlugs: ["mango-crisps", "yogurt-cubes", "raspberry-white", "fruit-selection"],
    seoTitle: "Lacrê Fruit Mix — Mix de Frutas Liofilizadas Lacrentes",
    seoDescription:
      "Conheça o Lacrê Fruit Mix: uma seleção variada de frutas liofilizadas com cores, formatos e sabores em uma experiência lacrente.",
    accentHex: "#C21A35",
  },
  {
    id: "lacre-mango-crisps",
    name: "Lacrê Mango Crisps",
    slug: "mango-crisps",
    category: "Frutas & Iogurte",
    shortDescription: "Manga liofilizada lacrente.",
    fullDescription:
      "Fatias de manga submetidas à liofilização, apresentadas em uma versão lacrente que destaca o sabor característico da fruta.",
    mainImage: "/lacre/produtos/mango-crisps.webp",
    gallery: [
      {
        src: "/lacre/produtos/mango-crisps.webp",
        alt: "Embalagem stand-up pouch Lacrê Mango Crisps — manga liofilizada lacrente",
        caption: "Embalagem Lacrê Mango Crisps",
      },
      {
        src: "/lacre/produtos/mango-crisps-mao.webp",
        alt: "Na mão de fatias douradas e lacrentes de manga liofilizada",
        caption: "Fatias leves e lacrentes na mão",
      },
      {
        src: "/lacre/produtos/mango-crisps-mesa.webp",
        alt: "De Lacrê Mango Crisps em tigela de cerâmica sob luz natural",
        caption: "Servido na mesa para degustação",
      },
      {
        src: "/lacre/produtos/mango-crisps-detalhe.webp",
        alt: "Detalhe macro de fatias douradas de manga liofilizada com textura leve e lacrente",
        caption: "Close macro da textura lacrente da manga",
      },
      {
        src: PROC_LIOF,
        alt: "Processo de liofilização em baixa pressão preservando cor e crocância",
        caption: "Liofilização a frio sem cozinhar",
      },
      {
        src: PROC_ENVIO,
        alt: "De pacotes selados prontos para envio Lacrê",
        caption: "Pacotes selados enviados direto de São Paulo",
      },
    ],
    price: 59.9,
    promoPrice: 39.9,
    weight: "250 g (referência de teste)",
    ingredients: null,
    nutritionalInfo: null,
    allergens: null,
    shelfLife: null,
    storage: null,
    stock: 25,
    publishStatus: "em_breve",
    availableForSale: false,
    priceStatus: "temporario_teste",
    weightStatus: "referencia_teste",
    headline: "O sabor tropical da manga em uma textura diferente.",
    subtitle: "Uma nova maneira de experimentar o sabor da manga.",
    highlights: [
      "Sabor tropical intenso e autêntico",
      "Textura leve e lacrente em fatias",
      "Manga liofilizada pronta para degustar",
    ],
    experienceTitle: "Crocância tropical que surpreende.",
    experienceText:
      "Ao morder, as fatias de manga liofilizada entregam um estalo seco e delicado, liberando imediatamente o aroma e a doçura tropical característicos da manga.",
    experienceCards: [
      {
        num: "01",
        title: "Fatias levíssimas",
        description: "Cada fatia de manga mantém a cor dourada e ganha leveza surpreendente na mão.",
        image: "/lacre/produtos/mango-crisps-mao.webp",
        alt: "Fatias douradas de manga liofilizada na mão",
      },
      {
        num: "02",
        title: "Estalo seco",
        description: "Diferente de frutas cristalizadas, a liofilização cria crocância delicada que derrete rápido.",
        image: "/lacre/produtos/mango-crisps-detalhe.webp",
        alt: "Detalhe macro das fatias lacrentes de manga",
      },
      {
        num: "03",
        title: "Sabor tropical",
        description: "Perfeito puro no meio da tarde ou quebrado sobre iogurte e sobremesas.",
        image: "/lacre/produtos/mango-crisps-mesa.webp",
        alt: "Tigela de Lacrê Mango Crisps sobre mesa iluminada",
      },
    ],
    howItIsMade: {
      titleStart: "Da manga madura às fatias ",
      titleItalic: "lacrentes",
      lead: "A água sai da manga em baixa pressão, preservando o amarelo vibrante e o perfume tropical sem cozinhar.",
      steps: [
        {
          step: 1,
          title: "Seleção e fatiamento",
          description: "Mangas maduras são cortadas em fatias finas e uniformes para secar por igual.",
          image: PROC_SELECAO,
          imageAlt: "Seleção de frutas frescas em bandejas",
          badgeLabel: "1 · Seleção e fatiamento",
        },
        {
          step: 2,
          title: "Liofilização",
          description: "As fatias congeladas perdem a umidade em baixa pressão, ficando leves e lacrentes.",
          image: PROC_LIOF,
          imageAlt: "Frutas lacrentes em bandeja após liofilização",
          badgeLabel: "2 · Liofilização",
        },
        {
          step: 3,
          title: "Revisão das fatias",
          description: "Cada lote mantém fatias inteiras, douradas e com crocância padronizada.",
          image: "/lacre/produtos/mango-crisps-mao.webp",
          imageAlt: "Fatias douradas de manga liofilizada prontas",
          badgeLabel: "3 · Revisão das fatias",
        },
        {
          step: 4,
          title: "Pacote selado",
          description: "Embalado com vedação contra umidade para manter o estalo até abrir em casa.",
          image: PROC_ENVIO,
          imageAlt: "Pacotes selados prontos para envio",
          badgeLabel: "4 · Pacote selado",
        },
      ],
    },
    consumptionMoments: [
      { title: "Lanche da tarde", description: "Uma opção leve e tropical para variar a rotina." },
      { title: "Em bowls e sobremesas", description: "Fica incrível sobre iogurte natural, sorvete ou saladas de frutas." },
      { title: "Na bolsa ou escritório", description: "Fatias secas e práticas de comer sem precisar cortar nada." },
      { title: "Para fãs de frutas tropicais", description: "Destaca o sabor vibrante da manga em uma apresentação surpreendente." },
    ],
    faqs: [
      {
        question: "Qual é a textura do Lacrê Mango Crisps?",
        answer: "Por passar pela liofilização, a manga em fatias fica seca, leve e lacrente — bem diferente da textura macia de frutas cristalizadas ou desidratadas comuns.",
      },
      {
        question: "Os dados nutricionais e ingredientes já estão disponíveis?",
        answer: "Os campos de ingredientes, tabela nutricional, alergênicos e validade estão pendentes de cadastro oficial e serão publicados assim que validados no rótulo definitivo.",
      },
      {
        question: "Posso comprar junto com outros sabores Lacrê?",
        answer: "Sim, basta adicionar ao carrinho e finalizar no checkout único da loja.",
      },
    ],
    ctaLabel: "QUERO MANGO CRISPS",
    relatedSlugs: ["fruit-mix", "yogurt-cubes", "banana-bites", "raspberry-white"],
    seoTitle: "Lacrê Mango Crisps — Manga Liofilizada Lacrente",
    seoDescription:
      "Experimente o Lacrê Mango Crisps: fatias de manga liofilizada em uma versão leve e lacrente que destaca o sabor tropical da fruta.",
    accentHex: "#C21A35",
  },
  {
    id: "lacre-date-pistachio",
    name: "Lacrê Date Pistachio",
    slug: "date-pistachio",
    category: "Nuts & Tâmaras",
    shortDescription: "Tâmaras recheadas com pistache.",
    fullDescription:
      "Tâmaras recheadas com pistache, reunindo a doçura característica da fruta e a presença marcante da oleaginosa.",
    mainImage: "/lacre/produtos/date-pistachio.webp",
    gallery: [
      {
        src: "/lacre/produtos/date-pistachio.webp",
        alt: "Embalagem stand-up pouch Lacrê Date Pistachio — tâmaras recheadas com pistache",
        caption: "Embalagem Lacrê Date Pistachio",
      },
      {
        src: "/lacre/produtos/date-pistachio-mao.webp",
        alt: "Na mão de uma tâmara macia recheada generosamente com pistaches verdes",
        caption: "Tâmara recheada com pistache na mão",
      },
      {
        src: "/lacre/produtos/date-pistachio-mesa.webp",
        alt: "De Lacrê Date Pistachio em prato de cerâmica ao lado de chá quente",
        caption: "Apresentação gourmet servida com chá",
      },
      {
        src: "/lacre/produtos/date-pistachio-detalhe.webp",
        alt: "Detalhe macro de tâmaras macias recheadas generosamente com pistaches verdes",
        caption: "Close macro do recheio de pistache na tâmara",
      },
      {
        src: PROC_SELECAO,
        alt: "Seleção artesanal de pistaches verdes e ingredientes nobres",
        caption: "Seleção cuidadosa dos pistaches para o recheio",
      },
      {
        src: PROC_ENVIO,
        alt: "De pacotes selados prontos para envio Lacrê",
        caption: "Envio seguro em pacotes selados direto de São Paulo",
      },
    ],
    price: 72.9,
    promoPrice: 48.9,
    weight: "250 g (referência de teste)",
    ingredients: null,
    nutritionalInfo: null,
    allergens: null,
    shelfLife: null,
    storage: null,
    stock: 25,
    publishStatus: "em_breve",
    availableForSale: false,
    priceStatus: "temporario_teste",
    weightStatus: "referencia_teste",
    headline: "Uma combinação gourmet que surpreende.",
    subtitle: "A textura macia da tâmara com o sabor marcante do pistache.",
    highlights: [
      "Tâmaras recheadas generosamente com pistache",
      "Contraste envolvente entre maciez e crocância",
      "Apresentação gourmet pronta para servir",
      "Equilíbrio entre a doçura da tâmara e o sabor da oleaginosa",
    ],
    experienceTitle: "Maciez caramelada com mordida lacrente.",
    experienceText:
      "A textura naturalmente macia e adocicada da tâmara encontra o frescor lacrente dos pistaches, criando uma mordida rica e equilibrada inspirada na confeitaria artesanal.",
    experienceCards: [
      {
        num: "01",
        title: "Tâmara macia",
        description: "Textura suculenta e notas naturalmente carameladas que abraçam o recheio.",
        image: "/lacre/produtos/date-pistachio-mao.webp",
        alt: "Tâmara recheada com pistache segurada na mão",
      },
      {
        num: "02",
        title: "Recheio generoso",
        description: "Pistaches verdes lacrentes quebram a doçura e trazem contraste marcante a cada mordida.",
        image: "/lacre/produtos/date-pistachio-detalhe.webp",
        alt: "Detalhe macro de tâmara recheada com pistache",
      },
      {
        num: "03",
        title: "Ritual gourmet",
        description: "Ideal para acompanhar café, chá ou compor uma mesa elegante para visitas.",
        image: "/lacre/produtos/date-pistachio-mesa.webp",
        alt: "Tâmaras recheadas com pistache em prato artesanal com xícara de chá",
      },
    ],
    howItIsMade: {
      titleStart: "Montagem cuidadosa com toque ",
      titleItalic: "artesanal",
      lead: "Tâmaras selecionadas recebem pistaches frescos em uma combinação inspirada na alta confeitaria.",
      steps: [
        {
          step: 1,
          title: "Seleção nobre",
          description: "Tâmaras macias e pistaches verdes de alta qualidade são escolhidos para o lote.",
          image: PROC_SELECAO,
          imageAlt: "Pistaches e ingredientes nobres selecionados em bandejas",
          badgeLabel: "1 · Seleção nobre",
        },
        {
          step: 2,
          title: "Abertura delicada",
          description: "Cada tâmara é aberta com cuidado mantendo o formato inteiro e a maciez da polpa.",
          image: "/lacre/produtos/date-pistachio-mao.webp",
          imageAlt: "Tâmara aberta e recheada com pistache",
          badgeLabel: "2 · Abertura delicada",
        },
        {
          step: 3,
          title: "Recheio de pistache",
          description: "Os pistaches preenchem o centro criando o equilíbrio exato entre maciez e crocância.",
          image: "/lacre/produtos/date-pistachio-mesa.webp",
          imageAlt: "Tâmaras recheadas com pistache dispostas em prato de cerâmica",
          badgeLabel: "3 · Recheio de pistache",
        },
        {
          step: 4,
          title: "Pacote selado",
          description: "Embalado e enviado em caixa protegida de São Paulo para todo o Brasil.",
          image: PROC_ENVIO,
          imageAlt: "Pacotes selados organizados para envio",
          badgeLabel: "4 · Pacote selado",
        },
      ],
    },
    consumptionMoments: [
      { title: "Com café ou chá árabe", description: "Harmonização clássica que valoriza tanto a tâmara quanto o pistache." },
      { title: "Para receber bem", description: "Visual gourmet perfeito para servir em pratos de degustação." },
      { title: "Presente elegante", description: "Uma opção diferenciada para quem aprecia alta gastronomia." },
      { title: "Sobremesa natural", description: "Satisfação doce e equilibrada em poucas unidades." },
    ],
    faqs: [
      {
        question: "As tâmaras vêm sem caroço?",
        answer: "As tâmaras são apresentadas recheadas com pistache. Todas as especificações técnicas oficiais, ingredientes e avisos de alergênicos serão confirmados no rótulo definitivo.",
      },
      {
        question: "Este produto tem chocolate?",
        answer: "A proposta do Date Pistachio destaca a combinação direta entre a tâmara macia e o pistache, sem cobertura de chocolate.",
      },
      {
        question: "O preço exibido é definitivo?",
        answer: "Este produto está em pré-lançamento com vendas suspensas até a conclusão do cadastro oficial de ingredientes, tabela nutricional, alergênicos e preço definitivo.",
      },
    ],
    ctaLabel: "DESCOBRIR DATE PISTACHIO",
    relatedSlugs: ["pistachio-dark", "almond-crunch", "fruit-selection", "grape-noir"],
    seoTitle: "Lacrê Date Pistachio — Tâmaras Recheadas com Pistache",
    seoDescription:
      "Descubra o Lacrê Date Pistachio: tâmaras macias recheadas com pistache em uma combinação gourmet cheia de contraste e textura.",
    accentHex: "#C21A35",
  },
  {
    id: "lacre-fruit-selection",
    name: "Lacrê Fruit Selection",
    slug: "fruit-selection",
    category: "Frutas com Chocolate",
    shortDescription: "Seleção de frutas secas com chocolate.",
    fullDescription:
      "Uma seleção de frutas secas combinadas com chocolate, desenvolvida para degustar, compartilhar e presentear.",
    mainImage: "/lacre/produtos/fruit-selection.webp",
    gallery: [
      {
        src: "/lacre/produtos/fruit-selection.webp",
        alt: "Embalagem stand-up pouch Lacrê Fruit Selection — seleção de frutas secas com chocolate",
        caption: "Embalagem Lacrê Fruit Selection",
      },
      {
        src: "/lacre/produtos/fruit-selection-mao.webp",
        alt: "Na mão de frutas secas banhadas e cobertas com chocolate",
        caption: "Frutas secas com chocolate na mão",
      },
      {
        src: "/lacre/produtos/fruit-selection-mesa.webp",
        alt: "De Lacrê Fruit Selection em prato de degustação ao lado de café",
        caption: "Prato de degustação para compartilhar",
      },
      {
        src: "/lacre/produtos/fruit-selection-detalhe.webp",
        alt: "Detalhe macro da seleção variada de frutas secas combinadas com chocolates",
        caption: "Close macro das combinações de frutas secas com chocolate",
      },
      {
        src: PROC_DRAGEADO,
        alt: "Banho artesanal de chocolate em frutas secas selecionadas",
        caption: "Cobertura artesanal com chocolate",
      },
      {
        src: PROC_ENVIO,
        alt: "De pacotes selados prontos para envio Lacrê",
        caption: "Embalagem selada pronta para presentear ou degustar",
      },
    ],
    price: 69.9,
    promoPrice: 46.9,
    weight: "250 g (referência de teste)",
    ingredients: null,
    nutritionalInfo: null,
    allergens: null,
    shelfLife: null,
    storage: null,
    stock: 25,
    publishStatus: "em_breve",
    availableForSale: false,
    priceStatus: "temporario_teste",
    weightStatus: "referencia_teste",
    headline: "Diferentes frutas, coberturas e combinações em uma seleção especial.",
    subtitle: "Uma experiência para quem gosta de descobrir novos sabores.",
    highlights: [
      "Seleção variada de frutas secas",
      "Combinações especiais com chocolate",
      "Diferentes sabores em uma única escolha",
      "Apresentação pensada para degustar, compartilhar e presentear",
    ],
    experienceTitle: "Um percurso de degustação em cada pacote.",
    experienceText:
      "Pensada para quem gosta de variedade, a Fruit Selection alterna notas frutadas, texturas e camadas de chocolate em uma experiência que convida a descobrir o próximo sabor.",
    experienceCards: [
      {
        num: "01",
        title: "Variedade real",
        description: "Cada unidade traz uma fruta seca diferente em contraste com a cobertura de chocolate.",
        image: "/lacre/produtos/fruit-selection-mao.webp",
        alt: "Frutas secas cobertas com chocolate seguradas na mão",
      },
      {
        num: "02",
        title: "Texturas ricas",
        description: "A maciez concentrada da fruta seca encontra o brilho e o derreter do chocolate.",
        image: "/lacre/produtos/fruit-selection-detalhe.webp",
        alt: "Detalhe macro da seleção de frutas secas com chocolate",
      },
      {
        num: "03",
        title: "Feita para dividir",
        description: "Pronta para montar uma mesa de café especial ou presentear com elegância.",
        image: "/lacre/produtos/fruit-selection-mesa.webp",
        alt: "Prato de degustação com Lacrê Fruit Selection e café",
      },
    ],
    howItIsMade: {
      titleStart: "Curadoria de frutas secas com ",
      titleItalic: "chocolate",
      lead: "Uma seleção pensada para harmonizar sabores intensos de frutas secas com coberturas equilibradas.",
      steps: [
        {
          step: 1,
          title: "Curadoria das frutas",
          description: "Frutas secas selecionadas por maciez, aroma e equilíbrio natural de doçura.",
          image: PROC_SELECAO,
          imageAlt: "Seleção de ingredientes em bandejas de preparo",
          badgeLabel: "1 · Curadoria das frutas",
        },
        {
          step: 2,
          title: "Banho de chocolate",
          description: "Cada fruta recebe a camada de chocolate pensada para realçar seu sabor próprio.",
          image: PROC_DRAGEADO,
          imageAlt: "Cobertura artesanal com chocolate derretido",
          badgeLabel: "2 · Banho de chocolate",
        },
        {
          step: 3,
          title: "Montagem da seleção",
          description: "As combinações são reunidas para entregar variedade e descoberta a cada mordida.",
          image: "/lacre/produtos/fruit-selection-mesa.webp",
          imageAlt: "Seleção de frutas secas com chocolate em prato de cerâmica",
          badgeLabel: "3 · Montagem da seleção",
        },
        {
          step: 4,
          title: "Pacote selado",
          description: "Embalado com cuidado e despachado de São Paulo em até 24 h úteis.",
          image: PROC_ENVIO,
          imageAlt: "Pacotes selados prontos para envio",
          badgeLabel: "4 · Pacote selado",
        },
      ],
    },
    consumptionMoments: [
      { title: "Para presentear", description: "Seleção variada ideal quando você quer surpreender sem errar no sabor." },
      { title: "Mesa de café ou chá", description: "Fácil de servir em encontros e ocasiões comemorativas." },
      { title: "Para compartilhar", description: "Diversas combinações para agradar diferentes gostos na mesma roda." },
      { title: "Momento de degustação", description: "Perfeito para quem não quer escolher apenas um tipo de fruta com chocolate." },
    ],
    faqs: [
      {
        question: "Quais frutas e coberturas vêm na Lacrê Fruit Selection?",
        answer: "Trata-se de uma seleção de frutas secas combinadas com chocolate. A composição exata, ingredientes e tabela nutricional estão pendentes de cadastro oficial.",
      },
      {
        question: "É uma boa opção para presente?",
        answer: "Sim! Ela foi pensada especialmente para degustar, compartilhar e presentear quem gosta de explorar diferentes sabores.",
      },
      {
        question: "O preço muda no Pix ou no cartão?",
        answer: "Não. O preço é o mesmo no Pix e no cartão de crédito (em até 5x), com as mesmas regras de toda a loja Lacrê.",
      },
    ],
    ctaLabel: "DESCOBRIR A SELEÇÃO",
    relatedSlugs: ["raspberry-white", "grape-noir", "date-pistachio", "pistachio-dark"],
    seoTitle: "Lacrê Fruit Selection — Seleção de Frutas Secas com Chocolate",
    seoDescription:
      "Conheça a Lacrê Fruit Selection: seleção especial de frutas secas combinadas com chocolate para degustar, compartilhar e presentear.",
    accentHex: "#C21A35",
  },
  {
    id: "lacre-yogurt-cubes",
    name: "Lacrê Yogurt Cubes",
    slug: "yogurt-cubes",
    category: "Frutas & Iogurte",
    shortDescription: "Cubos de iogurte liofilizados.",
    fullDescription:
      "Cubos de iogurte submetidos à liofilização, apresentados em pequenos pedaços para uma experiência diferente de degustação.",
    mainImage: "/lacre/produtos/yogurt-cubes.webp",
    gallery: [
      {
        src: "/lacre/produtos/yogurt-cubes.webp",
        alt: "Embalagem stand-up pouch Lacrê Yogurt Cubes — cubos de iogurte liofilizados",
        caption: "Embalagem Lacrê Yogurt Cubes",
      },
      {
        src: "/lacre/produtos/yogurt-cubes-mao.webp",
        alt: "Na mão de cubos pastéis aerados e lacrentes de iogurte liofilizado",
        caption: "Cubos aerados e leves na mão",
      },
      {
        src: "/lacre/produtos/yogurt-cubes-mesa.webp",
        alt: "De Lacrê Yogurt Cubes em tigela de cerâmica sobre mesa clara de café da manhã",
        caption: "Servido na tigela para o lanche",
      },
      {
        src: "/lacre/produtos/yogurt-cubes-detalhe.webp",
        alt: "Detalhe macro de cubos porosos e lacrentes de iogurte liofilizado",
        caption: "Close macro da textura aerada dos cubos",
      },
      {
        src: PROC_LIOF,
        alt: "Processo de liofilização a frio garantindo crocância leve",
        caption: "Liofilização a frio em baixa pressão",
      },
      {
        src: PROC_ENVIO,
        alt: "De pacotes selados prontos para envio Lacrê",
        caption: "Pacotes selados contra umidade enviados de São Paulo",
      },
    ],
    price: 62.9,
    promoPrice: 41.9,
    weight: "250 g (referência de teste)",
    ingredients: null,
    nutritionalInfo: null,
    allergens: null,
    shelfLife: null,
    storage: null,
    stock: 25,
    publishStatus: "em_breve",
    availableForSale: false,
    priceStatus: "temporario_teste",
    weightStatus: "referencia_teste",
    headline: "Pequenos cubos, uma experiência diferente de crocância.",
    subtitle: "Iogurte em uma apresentação leve e diferenciada.",
    highlights: [
      "Formato divertido e prático de pequenos cubos",
      "Iogurte liofilizado com leveza surpreendente",
      "Textura lacrente que se dissolve delicadamente na boca",
    ],
    experienceTitle: "Lacrente ao morder, cremoso ao derreter.",
    experienceText:
      "Os cubos de iogurte liofilizados começam leves e lacrentes na primeira mordida e logo se desfazem suavemente no paladar, trazendo a sensação delicada do iogurte.",
    experienceCards: [
      {
        num: "01",
        title: "Cubos aerados",
        description: "Pequenos cubos leves e secos ao toque, práticos para saborear a qualquer momento.",
        image: "/lacre/produtos/yogurt-cubes-mao.webp",
        alt: "Cubos de iogurte liofilizados na mão",
      },
      {
        num: "02",
        title: "Estalo suave",
        description: "A estrutura porosa da liofilização entrega crocância delicada na primeira mordida.",
        image: "/lacre/produtos/yogurt-cubes-detalhe.webp",
        alt: "Detalhe macro dos cubos de iogurte liofilizados",
      },
      {
        num: "03",
        title: "Sensação cremosa",
        description: "Dissolve rapidamente na boca devolvendo o toque suave e agradável do iogurte.",
        image: "/lacre/produtos/yogurt-cubes-mesa.webp",
        alt: "Tigela de cerâmica com Lacrê Yogurt Cubes sobre mesa clara",
      },
    ],
    howItIsMade: {
      titleStart: "Do iogurte cremoso aos cubos ",
      titleItalic: "lacrentes",
      lead: "A liofilização transforma o iogurte em cubos leves e lacrentes que não precisam de colher nem geladeira durante o transporte.",
      steps: [
        {
          step: 1,
          title: "Preparo e moldagem",
          description: "O iogurte é porcionado em pequenos cubos uniformes antes do congelamento.",
          image: "/lacre/produtos/yogurt-cubes-mesa.webp",
          imageAlt: "Cubos uniformes de iogurte em tigela de cerâmica",
          badgeLabel: "1 · Preparo e moldagem",
        },
        {
          step: 2,
          title: "Liofilização a frio",
          description: "Em baixa pressão, a umidade sai dos cubos congelados formando a textura aerada e lacrente.",
          image: PROC_LIOF,
          imageAlt: "Processo de liofilização a frio em bandeja",
          badgeLabel: "2 · Liofilização a frio",
        },
        {
          step: 3,
          title: "Textura final",
          description: "Os cubos ficam secos por fora, levíssimos na mão e derretem delicadamente ao morder.",
          image: "/lacre/produtos/yogurt-cubes-mao.webp",
          imageAlt: "Cubos de iogurte liofilizados prontos na mão",
          badgeLabel: "3 · Textura final",
        },
        {
          step: 4,
          title: "Pacote selado",
          description: "Vedação cuidadosa contra umidade e despacho rápido direto de São Paulo.",
          image: PROC_ENVIO,
          imageAlt: "Pacotes selados organizados para envio",
          badgeLabel: "4 · Pacote selado",
        },
      ],
    },
    consumptionMoments: [
      { title: "Lanche leve e prático", description: "Pequenos cubos fáceis de degustar a qualquer hora do dia." },
      { title: "Com frutas liofilizadas", description: "Combine com o Lacrê Fruit Mix ou Mango Crisps em um bowl lacrente." },
      { title: "Pausa da tarde", description: "Uma alternativa diferente e leve para sair do óbvio." },
      { title: "Para experimentar algo novo", description: "Textura única que surpreende já na primeira mordida." },
    ],
    faqs: [
      {
        question: "Precisa manter o Lacrê Yogurt Cubes na geladeira?",
        answer: "Por ser liofilizado, o iogurte passa por retirada de umidade em baixa pressão. As orientações definitivas de conservação, validade e alergênicos serão confirmadas na ficha técnica oficial.",
      },
      {
        question: "Qual é a sensação ao comer os cubos de iogurte?",
        answer: "Eles têm textura seca, leve e aerada na mordida inicial e se dissolvem rapidamente na boca.",
      },
      {
        question: "Os dados técnicos e preço já são finais?",
        answer: "As vendas estão temporariamente suspensas enquanto concluímos a ficha técnica oficial (ingredientes, alergênicos, tabela nutricional e validade) junto ao fornecedor.",
      },
    ],
    ctaLabel: "EXPERIMENTAR YOGURT CUBES",
    relatedSlugs: ["fruit-mix", "mango-crisps", "raspberry-white", "banana-bites"],
    seoTitle: "Lacrê Yogurt Cubes — Cubos de Iogurte Liofilizados",
    seoDescription:
      "Experimente o Lacrê Yogurt Cubes: cubos de iogurte liofilizados em apresentação leve e diferenciada com crocância surpreendente.",
    accentHex: "#C21A35",
  },
];

export function findCatalogProductBySlug(slug: string): CatalogProductRecord | null {
  const key = String(slug || "").trim().toLowerCase();
  return NEW_PRODUCTS.find((p) => p.slug === key) ?? null;
}

export function getRelatedProducts(product: CatalogProductRecord): CatalogProductRecord[] {
  const resolved = product.relatedSlugs
    .map((slug) => findCatalogProductBySlug(slug))
    .filter((p): p is CatalogProductRecord => p !== null && p.slug !== product.slug);
  if (resolved.length >= 4) return resolved.slice(0, 4);
  for (const candidate of NEW_PRODUCTS) {
    if (candidate.slug !== product.slug && !resolved.some((r) => r.slug === candidate.slug)) {
      resolved.push(candidate);
    }
    if (resolved.length >= 4) break;
  }
  return resolved;
}

export function computeTestPixPrice(promoPrice: number): number {
  const discount = Math.round(promoPrice * 0.15 * 100) / 100;
  return Math.round((promoPrice - discount) * 100) / 100;
}
