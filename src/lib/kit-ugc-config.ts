export type CollectionProduct = {
  id: string;
  cartId: string;
  name: string;
  shortName: string;
  subtitle: string;
  description: string;
  desireAnchor: string;
  price: number;
  freeShippingEligible: boolean;
  image: string;
  secondaryImage?: string;
  alt: string;
  highlightNote: string;
  featured?: boolean;
};

export type ShowcaseCategory =
  | "Alimentos & Degustação"
  | "Beleza & Textura"
  | "Ganchos & Conversa";

export type ShowcaseVideo = {
  id: string;
  title: string;
  subtitle: string;
  category: ShowcaseCategory;
  duration: string;
  videoUrl: string;
  featured: boolean;
  desireUsed: string;
  hookNote: string;
  proofNote: string;
  ctaNote: string;
};

export type KitChapter = {
  number: string;
  title: string;
  stepsCount: number;
  promptsCount: number;
  summary: string;
  desireBenefit: string;
};

export type KitPromptItem = {
  id: string;
  chapter: string;
  title: string;
  beat: "Gancho (0–4s)" | "Mostra (4–7s)" | "Volta (7–10s)" | "Produção & Luz";
  desire: string;
  template: string;
};

export type CreatorAngle = {
  code: string;
  label: string;
  framing: string;
  roleInVideo: string;
};

export type TimelineBeat = {
  range: string;
  name: string;
  desire: string;
  description: string;
};

export type UnlockGoalOption = {
  id: "afiliado" | "anuncios" | "organico";
  label: string;
  description: string;
  ctaStyle: string;
};

export const FREE_SHIPPING_THRESHOLD = 97.0;

export const KIT_CONFIG = {
  brand: "Lacrê",
  playbookTitle: "Kit UGC com IA · Lacrê",
  metricsLine: "8 capítulos · 27 passos · 18 prompts prontos para copiar · Playbook em PDF",
  heroKicker: "Nova Coleção · Playbook Gratuito",
  heroSubcopy:
    "Transforme uma foto da Cesta Branca Atelier em vídeos verticais com cara de campanha de luxo — mesmo sem aparecer e sem câmera cara.",

  heroProduct: {
    id: "cesta-branca-atelier",
    cartId: "ugc-cesta-branca-atelier",
    name: "Cesta Branca Atelier — Bombons & Morangos Lacrê",
    shortName: "Cesta Branca Atelier",
    subtitle: "Edição Signature · Bombons finos & Morangos Lacrê",
    description:
      "A composição mais fotogênica e desejada da loja: cesta branca minimalista com seleção de bombons finos e Lacrê, pronta para presentear ou gravar vídeos de alto padrão que param o feed no primeiro segundo.",
    desireAnchor: "Atração · Status · Vida confortável",
    price: 149.9,
    freeShippingEligible: true,
    image: "/lacre/presentes/carta-secreta-macro.webp?v=2",
    secondaryImage: "/lacre/presentes/carta-secreta.webp?v=2",
    alt: "Macro da Cesta Branca Atelier Lacrê com seleção de bombons finos, flor de açúcar, folha de ouro e morangos Lacrê",
    highlightNote: "Já inclui Frete Grátis para todo o Brasil · Pix ou até 5x sem juros",
    featured: true,
  } satisfies CollectionProduct,

  complementaryProducts: [
    {
      id: "caixa-ouro-lacre",
      cartId: "ugc-caixa-ouro-3-sabores",
      name: "Caixa Ouro Lacrê — Degustação 3 Sabores",
      shortName: "Caixa Ouro 3 Sabores",
      subtitle: "Degustação completa · Frete Grátis incluso",
      description:
        "Ideal para quem quer provar variedade sem escolher um só sabor e já garantir o frete grátis sem esforço.",
      desireAnchor: "Comida e bebida · Vida confortável",
      price: 107.67,
      freeShippingEligible: true,
      image: "/lacre/presentes/bau-dourado-macro.webp",
      secondaryImage: "/lacre/presentes/bau-dourado.webp?v=2",
      alt: "Caixa Ouro Lacrê aberta em macro com laço de cetim e seleção de bombons artesanais",
      highlightNote: "Acima de R$ 97,00 · Frete Grátis garantido",
    },
    {
      id: "palha-ouro-chocolate",
      cartId: "ugc-palha-ouro-chocolate",
      name: "Palha Ouro de Chocolate (Edição Boutique)",
      shortName: "Palha Ouro de Chocolate",
      subtitle: "Acabamento dourado · Visual de vitrine",
      description:
        "Textura marcante e visual brilhante que elevam tábuas, cafés e takes macro com aparência imediata de confeitaria de luxo.",
      desireAnchor: "Atração · Status",
      price: 39.9,
      freeShippingEligible: false,
      image: "/lacre/presentes/lingote-macro.webp",
      secondaryImage: "/lacre/presentes/lingote.webp?v=2",
      alt: "Palha Ouro de Chocolate Lacrê em macro com esferas douradas comestíveis e medalhão gravado",
      highlightNote: "Combina perfeitamente em vídeos macro",
    },
    {
      id: "giant-camafeu-artesanal",
      cartId: "ugc-giant-camafeu-artesanal",
      name: "Giant Camafeu Artesanal",
      shortName: "Giant Camafeu Artesanal",
      subtitle: "Clássico de confeitaria fina",
      description:
        "Um clássico de confeitaria fina em versão exageradamente fotogênica para surpreender quem você ama e arrancar elogios à mesa.",
      desireAnchor: "Aprovação social · Proteger quem ama",
      price: 24.9,
      freeShippingEligible: false,
      image: "/lacre/presentes/tronco-nozes-macro.webp",
      secondaryImage: "/lacre/presentes/tronco-nozes.webp?v=2",
      alt: "Giant Camafeu Artesanal Lacrê com glacê delicado, nozes inteiras e medalhão dourado",
      highlightNote: "Mimo fotogênico de alto impacto",
    },
    {
      id: "mini-bolo-orquidea",
      cartId: "ugc-mini-bolo-orquidea",
      name: "Mini Bolo com Orquídea",
      shortName: "Mini Bolo com Orquídea",
      subtitle: "Estética de cafeteria boutique",
      description:
        "Estética de cafeteria boutique para datas especiais e conteúdo de alto valor percebido — parece presente de joalheria antes mesmo de abrir.",
      desireAnchor: "Status · Atração",
      price: 69.9,
      freeShippingEligible: false,
      image: "/lacre/presentes/orquidea.webp?v=2",
      secondaryImage: "/lacre/presentes/orquidea-2.webp?v=2",
      alt: "Mini Bolo com Orquídea de açúcar Lacrê em caixa cristal com laço dourado",
      highlightNote: "Pronto para presentear com laço dourado",
    },
    {
      id: "amanteigado-coracao",
      cartId: "ugc-amanteigado-coracao",
      name: "Amanteigado de Coração (Lata Presente)",
      shortName: "Amanteigado de Coração",
      subtitle: "Lata presente · Carinho imediato",
      description:
        "Leveza, aroma de manteiga fresca e formato que desperta carinho imediato e vende sozinho em presentes.",
      desireAnchor: "Proteger quem ama · Comida e bebida",
      price: 34.9,
      freeShippingEligible: false,
      image: "/lacre/presentes/coracao.webp?v=2",
      alt: "Amanteigado de Coração Lacrê em embalagem presenteável com laço rosé",
      highlightNote: "Complemento ideal para fechar o frete grátis",
    },
  ] satisfies CollectionProduct[],

  // Os 12 vídeos reais feitos com IA enviados como prova social de resultados.
  // Os 5 primeiros (featured: true) ocupam a grade principal horizontal 9:16 do Showcase.
  showcaseVideos: [
    {
      id: "ugc-demo-01",
      title: "Mordida real & fome das 16h",
      subtitle: "Alimentos · Abertura + degustação em câmera",
      category: "Alimentos & Degustação",
      duration: "0:15",
      videoUrl: "/assets/aistudio/Creating_UGC_product_presentatio__df6e7e92_f5567e94.mp4",
      featured: true,
      desireUsed: "Comida e bebida · Vida confortável",
      hookNote: "Abre com a dor cotidiana da fome às 16h na rua para gerar identificação em 2 segundos.",
      proofNote: "Close-up real na embalagem, retirada do snack e mordida lacrente sem cortes artificiais.",
      ctaNote: "Posiciona o produto como escolha inteligente que substitui opções caras e sem graça.",
    },
    {
      id: "ugc-demo-02",
      title: "Take contínuo com reação genuína",
      subtitle: "Degustação · Plano sequência sem cortes",
      category: "Alimentos & Degustação",
      duration: "0:15",
      videoUrl: "/assets/aistudio/Continuous_product_presentation___2b0002a6__1__d8d1aa8b.mp4",
      featured: true,
      desireUsed: "Atração · Aprovação social",
      hookNote: "Curiosidade imediata ('preciso descobrir por que isso chama tanta atenção').",
      proofNote: "Embalagem em primeiro plano, abertura natural e expressão autêntica ao provar.",
      ctaNote: "Valida o sabor marcante como se fosse uma amiga recomendando no privado.",
    },
    {
      id: "ugc-demo-03",
      title: "Macro textura & consistência",
      subtitle: "Beleza · Close-up de mãos e brilho",
      category: "Beleza & Textura",
      duration: "0:10",
      videoUrl: "/assets/aistudio/Hands_holding_product_video_script_f4819404_485ebd4a.mp4",
      featured: true,
      desireUsed: "Atração · Status",
      hookNote: "Começa direto na textura em macro na palma da mão antes mesmo de mostrar o frasco.",
      proofNote: "Mostra três formatos do kit em sequência ritmada para elevar percepção de valor.",
      ctaNote: "Reforça acabamento leve e premium — exatamente a técnica usada no chocolate Lacrê.",
    },
    {
      id: "ugc-demo-04",
      title: "Diálogo duplo com duas criadoras",
      subtitle: "Conversa · Troca de olhares natural",
      category: "Ganchos & Conversa",
      duration: "0:10",
      videoUrl: "/assets/aistudio/Actresses_discussing_workout_sup__85058997_4ab14b2d.mp4",
      featured: true,
      desireUsed: "Aprovação social · Livre do medo",
      hookNote: "Quebra objeção já na primeira frase, gerando credibilidade imediata sem parecer anúncio.",
      proofNote: "Duas pessoas em quadro conversando com sincronia labial e troca de turnos natural.",
      ctaNote: "Mostra como combinar dois produtos na mesma rotina (ideal para cross-sell da coleção).",
    },
    {
      id: "ugc-demo-05",
      title: "Câmera na mão & indicação nativa",
      subtitle: "UGC nativo · Micro-zoom de atenção",
      category: "Ganchos & Conversa",
      duration: "0:15",
      videoUrl: "/assets/aistudio/ZMA_Pro_video_script_3b43ea5b_22a2e9f6.mp4",
      featured: true,
      desireUsed: "Status · Vida confortável",
      hookNote: "Movimento dinâmico de celular aproxima o rótulo do espectador nos 3 primeiros segundos.",
      proofNote: "Explica os diferenciais sem jargão técnico, olhando direto na lente.",
      ctaNote: "Direciona naturalmente para o link da loja com argumento de preço acessível.",
    },
    {
      id: "ugc-demo-06",
      title: "Gancho visual + kit completo",
      subtitle: "Descoberta · Apresentação de 3 itens",
      category: "Beleza & Textura",
      duration: "0:10",
      videoUrl: "/assets/aistudio/Criar_v_deo_com_gancho_visual_41359d0a_1ce90d96.mp4",
      featured: false,
      desireUsed: "Atração · Status",
      hookNote: "Abertura de descoberta empolgante que prende o olhar no primeiro gesto com o produto.",
      proofNote: "Expande de um item para o kit inteiro em cena, multiplicando o valor percebido.",
      ctaNote: "Fechamento limpo convidando para clicar no link logo abaixo.",
    },
    {
      id: "ugc-demo-07",
      title: "Dor → Solução com legenda na tela",
      subtitle: "Roteiro estruturado · Retenção rápida",
      category: "Beleza & Textura",
      duration: "0:10",
      videoUrl: "/assets/aistudio/Diretrizes_para_roteiro_de_produto_33e5967d_e0de4e0f.mp4",
      featured: false,
      desireUsed: "Livre do medo · Vida confortável",
      hookNote: "Nomeia a dor específica em 2 segundos e entrega alívio visual com texto em tela.",
      proofNote: "Mostra abertura do pote e aplicação sequencial com cortes curtos de 2 segundos.",
      ctaNote: "Fecha apresentando a linha completa como solução definitiva.",
    },
    {
      id: "ugc-demo-08",
      title: "Prova emocional + CTA no carrinho",
      subtitle: "Conclusão · Benefício sentido no corpo",
      category: "Ganchos & Conversa",
      duration: "0:15",
      videoUrl: "/assets/aistudio/Create_TikTok_Shop_video_conclusion_a73ff105__1__88451dad.mp4",
      featured: false,
      desireUsed: "Vida e saúde · Status",
      hookNote: "Traduz característica técnica em sensação prática ('como você se sente no dia a dia').",
      proofNote: "Iluminação suave de quarto real que elimina a resistência de 'comercial engessado'.",
      ctaNote: "Gesto apontando diretamente para o carrinho com convite leve e seguro.",
    },
    {
      id: "ugc-demo-09",
      title: "Fechamento limpo de alta conversão",
      subtitle: "CTA final · Encerramento confiante",
      category: "Beleza & Textura",
      duration: "0:08",
      videoUrl: "/assets/aistudio/Creating_TikTok_Shop_video_ending_3e66d45a__1__81a7bb2b.mp4",
      featured: false,
      desireUsed: "Livre do medo · Aprovação social",
      hookNote: "Tom sereno e seguro para fechar vídeos de anúncio sem parecer forçado.",
      proofNote: "Enquadramento limpo com rótulo sempre legível na altura do peito.",
      ctaNote: "Chamada de baixa fricção ('dá uma olhadinha aqui na loja, acho que você vai gostar').",
    },
    {
      id: "ugc-demo-10",
      title: "Expressividade & curiosidade pura",
      subtitle: "Reação · Gesto natural em câmera",
      category: "Alimentos & Degustação",
      duration: "0:15",
      videoUrl: "/assets/aistudio/Video_Project_1__1__cbe3d44f_27fec8bd.mp4",
      featured: false,
      desireUsed: "Atração · Aprovação social",
      hookNote: "Começa com expressão facial surpresa e gestos espontâneos que seguram quem rola o feed.",
      proofNote: "Demonstra realismo de expressão, piscar e movimentação das mãos criados com IA.",
      ctaNote: "Prepara o espectador para testar o sabor sem criar resistência comercial.",
    },
    {
      id: "ugc-demo-11",
      title: "Master prompt 'Dica de amiga'",
      subtitle: "Take contínuo · Tom íntimo de feed",
      category: "Ganchos & Conversa",
      duration: "0:06",
      videoUrl: "/assets/aistudio/Master_prompt_continuous_take_video_91ec8557_73175417.mp4",
      featured: false,
      desireUsed: "Aprovação social · Proteger quem ama",
      hookNote: "Abre com história cotidiana de presente/relacionamento que prende em 1,5 segundo.",
      proofNote: "Visual caseiro autêntico que se mistura ao conteúdo orgânico de alto alcance.",
      ctaNote: "Entrega a 'dica' apontando para o produto como presente certeiro.",
    },
    {
      id: "ugc-demo-12",
      title: "Review multilíngue (escala global)",
      subtitle: "Inglês nativo · Mesma criadora",
      category: "Ganchos & Conversa",
      duration: "0:15",
      videoUrl: "/assets/aistudio/Reviewing_ZMA_Pro_supplement_bottle_726b28cb_4cbe2c0a.mp4",
      featured: false,
      desireUsed: "Status · Vida confortável",
      hookNote: "Prova de consistência de rosto e voz gerando a mesma criadora em outro idioma.",
      proofNote: "Rótulo nítido, áudio limpo e sincronização labial precisa do início ao fim.",
      ctaNote: "Permite multiplicar criativos vencedores sem regravar nada.",
    },
  ] satisfies ShowcaseVideo[],

  creatorAngles: [
    {
      code: "01",
      label: "Frontal olho na lente",
      framing: "Plano médio · 9:16",
      roleInVideo: "Gancho de 0–4s que cria conexão imediata e para o polegar.",
    },
    {
      code: "02",
      label: "3/4 Esquerdo natural",
      framing: "Luz de janela · 35mm",
      roleInVideo: "Alternância de câmera para manter retenção sem cansar o olhar.",
    },
    {
      code: "03",
      label: "3/4 Direito editorial",
      framing: "Fundo suave · f/2.0",
      roleInVideo: "Ideal para apresentar a Cesta Branca Atelier ao lado do rosto.",
    },
    {
      code: "04",
      label: "Close-up mãos & produto",
      framing: "Macro 1:1 · Textura",
      roleInVideo: "Bate direto no desejo sensorial: brilho do chocolate e folha de ouro.",
    },
    {
      code: "05",
      label: "POV abertura da caixa",
      framing: "Ângulo superior 45°",
      roleInVideo: "Simula o momento exato de abrir o presente — gera desejo de posse.",
    },
    {
      code: "06",
      label: "Segunda câmera reação",
      framing: "Corte dinâmico · 50mm",
      roleInVideo: "Fechamento confiante para o CTA final com aparência de indicação real.",
    },
  ] satisfies CreatorAngle[],

  timelineBeats: [
    {
      range: "0–4s",
      name: "Pergunta",
      desire: "Gancho · Atração",
      description:
        "Abre com uma cena magnética ou pergunta direta que interrompe a rolagem automática e desperta curiosidade imediata.",
    },
    {
      range: "4–7s",
      name: "Mostra",
      desire: "Produto em macro · Comida e bebida",
      description:
        "Corta para o close-up irresistível da Cesta Branca Atelier, brilho do chocolate e crocância — prova visual que dá água na boca.",
    },
    {
      range: "7–10s",
      name: "Volta",
      desire: "Conclusão e CTA · Status e Livre do medo",
      description:
        "Retorna para a criadora fechando com segurança, destacando o frete grátis e convidando sem pressão para garantir na loja.",
    },
  ] satisfies TimelineBeat[],

  // 8 capítulos · soma exata = 27 passos · 18 prompts prontos
  chapters: [
    {
      number: "01",
      title: "Planeje sua primeira gravação",
      stepsCount: 3,
      promptsCount: 1,
      summary: "Organize o projeto e separe os 3 arquivos base para a edição em menos de 5 minutos.",
      desireBenefit: "Elimina a travada inicial e entrega um caminho copia-e-cola sem tentativa e erro.",
    },
    {
      number: "02",
      title: "Escreva duas linhas",
      stepsCount: 3,
      promptsCount: 3,
      summary: "Transforme a dúvida real do público em um diálogo curto que prende atenção na tela.",
      desireBenefit: "Substitui roteiros artificiais por falas magnéticas que parecem indicação de amiga.",
    },
    {
      number: "03",
      title: "Crie seu criador",
      stepsCount: 4,
      promptsCount: 3,
      summary: "Gere um retrato base consistente, confira os 6 ângulos e salve uma segunda câmera.",
      desireBenefit: "Anúncios com presença de marca premium mesmo sem aparecer nem contratar estúdio.",
    },
    {
      number: "04",
      title: "Enquadre a cena",
      stepsCount: 3,
      promptsCount: 3,
      summary: "Defina luz natural e câmera uma única vez e dê a cada take seu próprio quadro inicial.",
      desireBenefit: "Garante estética de campanha boutique coesa do primeiro ao último segundo.",
    },
    {
      number: "05",
      title: "Grave os dois takes",
      stepsCount: 4,
      promptsCount: 2,
      summary: "Acerte a voz natural em português brasileiro e sincronize a fala com gestos autênticos.",
      desireBenefit: "Zero cara de robô: expressão humana, pausa respirada e confiança que vende.",
    },
    {
      number: "06",
      title: "Inserção macro do produto",
      stepsCount: 3,
      promptsCount: 2,
      summary: "Transforme a foto estática da Lacrê em takes macro de brilho, abertura e mordida lacrente.",
      desireBenefit: "Ativa apetite visual instantâneo e eleva o valor percebido do produto na hora.",
    },
    {
      number: "07",
      title: "Monte o ritmo de 10 segundos",
      stepsCount: 4,
      promptsCount: 2,
      summary: "Una Pergunta, Mostra e Volta com cortes precisos, som ambiente e legendas limpas.",
      desireBenefit: "Mantém a retenção alta do início ao CTA sem perder horas em edição complexa.",
    },
    {
      number: "08",
      title: "Publique e escale variações",
      stepsCount: 3,
      promptsCount: 2,
      summary: "Reaproveite o mesmo corpo de vídeo para testar 5 novos ganchos e multiplicar vendas.",
      desireBenefit: "Transforma uma única peça da coleção em uma máquina previsível de criativos.",
    },
  ] satisfies KitChapter[],

  unlockGoals: [
    {
      id: "afiliado",
      label: "Vender como criador ou afiliado",
      description: "Ganchos de descoberta e recomendação orgânica para gerar comissões todos os dias.",
      ctaStyle: "Indicação natural estilo 'dica de amiga' com link direto para a loja.",
    },
    {
      id: "anuncios",
      label: "Criar anúncios que param o feed",
      description: "Estrutura de 10 segundos com estética boutique para aumentar cliques e ROAS.",
      ctaStyle: "Fechamento direto destacando frete grátis acima de R$ 97 e envio rápido.",
    },
    {
      id: "organico",
      label: "Produzir reviews virais sem aparecer",
      description: "Criador consistente gerado por IA + takes macro para publicar com constância.",
      ctaStyle: "Convite leve de alta aprovação social para comentar, salvar e conhecer a coleção.",
    },
  ] satisfies UnlockGoalOption[],

  // Biblioteca completa dos 18 prompts prontos (os 6 principais ficam em destaque interativo no desbloqueio,
  // e todos os 18 acompanham o Playbook completo para baixar/imprimir).
  prompts: [
    {
      id: "p01",
      chapter: "Cap. 01",
      title: "Briefing expresso dos 3 arquivos base",
      beat: "Produção & Luz",
      desire: "Vida confortável",
      template:
        "Atue como diretor de criação UGC boutique. Produto foco: {produto} da Lacrê. Gere o checklist dos 3 arquivos base (foto macro limpa, retrato de referência da criadora e roteiro de 2 linhas) destacando desejo de Status + Atração em menos de 10 segundos.",
    },
    {
      id: "p02",
      chapter: "Cap. 02",
      title: "Gancho de 2 linhas — Presente que ninguém esquece",
      beat: "Gancho (0–4s)",
      desire: "Atração · Status",
      template:
        "Escreva 3 variações de abertura de até 14 palavras para um vídeo vertical 9:16 sobre {produto}. A frase precisa parecer uma amiga confidenciando um achado de luxo acessível, sem jargão publicitário, ativando desejo imediato de impressionar quem recebe.",
    },
    {
      id: "p03",
      chapter: "Cap. 02",
      title: "Gancho de quebra de objeção — Zero cara de presente comum",
      beat: "Gancho (0–4s)",
      desire: "Livre do medo · Aprovação social",
      template:
        "Crie um diálogo de 2 linhas em português brasileiro natural comparando presentes comuns de supermercado com {produto} da Lacrê. Foque no alívio de acertar em cheio na escolha e no brilho dos olhos de quem abre a caixa.",
    },
    {
      id: "p04",
      chapter: "Cap. 02",
      title: "Roteiro completo de 10 segundos (3 batidas)",
      beat: "Volta (7–10s)",
      desire: "Status · Vida confortável",
      template:
        "Monte um roteiro cronometrado para {produto}: [0–4s Pergunta magnética], [4–7s Mostra em macro da textura e acabamento artesanal], [7–10s Volta para a criadora com CTA leve mencionando Frete Grátis acima de R$ 97 na Lacrê]. Objetivo: {objetivo}.",
    },
    {
      id: "p05",
      chapter: "Cap. 03",
      title: "Retrato base da criadora UGC realista",
      beat: "Produção & Luz",
      desire: "Atração · Status",
      template:
        "Retrato vertical 9:16 hiper-realista de uma criadora brasileira de 26 anos em sala iluminada por luz natural de janela pela manhã, pele real sem filtro artificial, camiseta neutra creme, segurando {produto} na altura do peito com expressão acolhedora, câmera smartphone 35mm, estética editorial boutique.",
    },
    {
      id: "p06",
      chapter: "Cap. 03",
      title: "Grade dos 6 ângulos consistentes da criadora",
      beat: "Produção & Luz",
      desire: "Vida confortável",
      template:
        "Mantendo exatamente o mesmo rosto, cabelo, roupa e iluminação da imagem de referência, gere 6 ângulos coerentes: (1) frontal olho na lente, (2) 3/4 esquerdo, (3) 3/4 direito sorrindo, (4) mãos segurando {produto} em close, (5) POV abrindo a embalagem, (6) segunda câmera em plano médio.",
    },
    {
      id: "p07",
      chapter: "Cap. 03",
      title: "Segunda câmera para diálogo dinâmico",
      beat: "Gancho (0–4s)",
      desire: "Aprovação social",
      template:
        "Mesma criadora e ambiente de luz natural quente, câmera posicionada a 25 graus à direita com leve desfoque de fundo, segurando {produto} com gesto natural de quem conta uma novidade imperdível.",
    },
    {
      id: "p08",
      chapter: "Cap. 04",
      title: "Quadro inicial do Take 1 (Gancho)",
      beat: "Gancho (0–4s)",
      desire: "Atração",
      template:
        "Frame inicial 9:16 ultra nítido: criadora aproximando {produto} da câmera nos primeiros 2 segundos, luz lateral suave destacando detalhes dourados e textura artesanal, foco cravado no rótulo Lacrê, profundidade de campo natural.",
    },
    {
      id: "p09",
      chapter: "Cap. 04",
      title: "Quadro inicial do Take 2 (Macro sensorial)",
      beat: "Mostra (4–7s)",
      desire: "Comida e bebida",
      template:
        "Fotografia macro 9:16 sobre pedra clara aquecida por luz de manhã: mãos femininas abrindo {produto}, revelando brilho do chocolate, detalhes de confeitaria fina e acabamento artesanal de boutique, zero distorção de rótulo.",
    },
    {
      id: "p10",
      chapter: "Cap. 04",
      title: "Quadro inicial do Take 3 (Fechamento confiante)",
      beat: "Volta (7–10s)",
      desire: "Status · Livre do medo",
      template:
        "Frame 9:16 em plano médio confortável: criadora sorrindo com naturalidade segurando {produto} já aberto, ambiente acolhedor de cafeteria/casa clara, postura relaxada que transmite segurança absoluta na recomendação.",
    },
    {
      id: "p11",
      chapter: "Cap. 05",
      title: "Direção de voz e cadência brasileira",
      beat: "Gancho (0–4s)",
      desire: "Aprovação social",
      template:
        "Direção de locução PT-BR para vídeo UGC de {produto}: ritmo conversacional rápido nos 3 primeiros segundos, pequena pausa respirada antes de revelar o detalhe gourmet, entonação próxima e entusiasmada sem tom de locutor de rádio.",
    },
    {
      id: "p12",
      chapter: "Cap. 05",
      title: "Sincronização de gestos e micro-expressões",
      beat: "Volta (7–10s)",
      desire: "Atração",
      template:
        "Anime o frame de referência em 9:16 com movimento sutil de câmera na mão, piscadas naturais, leve inclinação do rosto ao enfatizar o sabor de {produto} e gesto apontando suavemente para baixo no fechamento da frase.",
    },
    {
      id: "p13",
      chapter: "Cap. 06",
      title: "Animação macro de brilho e crocância",
      beat: "Mostra (4–7s)",
      desire: "Comida e bebida · Atração",
      template:
        "A partir da foto real de {produto}, crie um movimento suave de aproximação macro (push-in de 3 segundos em câmera lenta), fazendo a luz deslizar pelo chocolate e realçando a textura lacrente sem alterar o formato original da peça.",
    },
    {
      id: "p14",
      chapter: "Cap. 06",
      title: "Take POV de abertura de presente",
      beat: "Mostra (4–7s)",
      desire: "Proteger quem ama · Status",
      template:
        "Vídeo vertical 9:16 em primeira pessoa: duas mãos desfazendo suavemente o laço de cetim e revelando {produto} sobre mesa de madeira clara iluminada pelo sol, ritmo delicado de unboxing boutique.",
    },
    {
      id: "p15",
      chapter: "Cap. 07",
      title: "Mapa de cortes de 10 segundos + som",
      beat: "Mostra (4–7s)",
      desire: "Vida confortável",
      template:
        "Estruture a timeline de edição para {produto}: 0.0s–3.8s Take 1 frontal com corte seco na respiração; 3.8s–7.0s B-roll macro com efeito sonoro sutil de crocância/papel de seda; 7.0s–10.0s retorno para criadora + CTA limpo.",
    },
    {
      id: "p16",
      chapter: "Cap. 07",
      title: "Legendas curtas de alta retenção",
      beat: "Gancho (0–4s)",
      desire: "Vida confortável",
      template:
        "Quebre o roteiro de {produto} em blocos de 2 a 4 palavras por legenda para leitura sem esforço no celular, destacando palavras sensoriais ('lacrente', 'boutique', 'frete grátis') sem poluir o produto em quadro.",
    },
    {
      id: "p17",
      chapter: "Cap. 08",
      title: "Matriz de 5 ganchos para escalar testes",
      beat: "Gancho (0–4s)",
      desire: "Status · Atração",
      template:
        "Gere 5 novos ganchos de 3 segundos para reaproveitar no mesmo vídeo de {produto}: (1) Curiosidade estética, (2) Presente impossível de errar, (3) Desejo da tarde, (4) Comparação com presente comum, (5) Prova social de quem já recebeu.",
    },
    {
      id: "p18",
      chapter: "Cap. 08",
      title: "Variação de CTA para objetivo específico",
      beat: "Volta (7–10s)",
      desire: "Livre do medo · Status",
      template:
        "Crie 3 fechamentos curtos de 3 segundos para {produto} alinhados ao objetivo '{objetivo}', destacando pagamento facilitado (Pix ou até 5x sem juros) e Frete Grátis acima de R$ 97,00 na loja Lacrê.",
    },
  ] satisfies KitPromptItem[],
};

export const ALL_COLLECTION_PRODUCTS: CollectionProduct[] = [
  KIT_CONFIG.heroProduct,
  ...KIT_CONFIG.complementaryProducts,
];

export function resolvePromptText(
  template: string,
  productName: string,
  goalLabel: string,
): string {
  return template
    .replaceAll("{produto}", productName)
    .replaceAll("{objetivo}", goalLabel);
}

export function buildPlaybookTextDocument(params: {
  userName: string;
  productName: string;
  goalLabel: string;
}): string {
  const { userName, productName, goalLabel } = params;
  const lines: string[] = [
    "======================================================================",
    "KIT UGC COM IA · LACRÊ — PLAYBOOK COMPLETO",
    "8 capítulos · 27 passos · 18 prompts prontos para copiar",
    "======================================================================",
    "",
    `Preparado para: ${userName || "Criador(a) Lacrê"}`,
    `Produto foco selecionado: ${productName}`,
    `Objetivo principal: ${goalLabel}`,
    `Loja oficial: https://lacrebr.shop/kit-ugc`,
    "",
    "----------------------------------------------------------------------",
    "ESTRUTURA DAS 3 BATIDAS (VÍDEO VERTICAL 9:16 DE 10 SEGUNDOS)",
    "----------------------------------------------------------------------",
    ...KIT_CONFIG.timelineBeats.map(
      (b) => `• ${b.range} · ${b.name} (${b.desire}): ${b.description}`,
    ),
    "",
    "----------------------------------------------------------------------",
    "OS 8 CAPÍTULOS DO PLAYBOOK (27 PASSOS)",
    "----------------------------------------------------------------------",
    ...KIT_CONFIG.chapters.map(
      (c) =>
        `${c.number} — ${c.title} (${c.stepsCount} passos · ${c.promptsCount} prompt${c.promptsCount > 1 ? "s" : ""})\n    O que fazer: ${c.summary}\n    Resultado: ${c.desireBenefit}\n`,
    ),
    "----------------------------------------------------------------------",
    "OS 18 PROMPTS PRONTOS PARA COPIAR (PERSONALIZADOS)",
    "----------------------------------------------------------------------",
    ...KIT_CONFIG.prompts.map(
      (p, idx) =>
        `[${String(idx + 1).padStart(2, "0")}] ${p.title} (${p.chapter} · ${p.beat} · ${p.desire})\n${resolvePromptText(p.template, productName, goalLabel)}\n`,
    ),
    "======================================================================",
    "Lacrê — Morango lacrente com chocolate & Coleção Atelier",
    "lacrebr.shop",
    "======================================================================",
  ];
  return lines.join("\n");
}
