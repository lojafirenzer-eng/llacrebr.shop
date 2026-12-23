const CONTENT = {
  index: ["Lacrê — Morango lacrente com chocolate | 7 sabores", "Conheça os sete sabores Lacrê, monte seu kit e compre morango lacrente coberto de chocolate."],
  garantia: ["Política de Reembolso e Devolução | Lacrê", "Condições de troca, devolução, arrependimento (art. 49 do CDC) e reembolso dos produtos Lacrê."],
  "perguntas-frequentes": ["Perguntas frequentes | Lacrê", "Tire suas dúvidas sobre sabores, ingredientes, conservação e compras na Lacrê."],
  "politica-de-privacidade": ["Política de privacidade | Lacrê", "Conheça como a Lacrê trata e protege os seus dados pessoais."],
  "politicas-de-privacidade": ["Privacidade e proteção de dados | Lacrê", "Consulte as informações sobre o tratamento de dados pessoais pela Lacrê."],
  rastreio: ["Rastrear pedido | Lacrê", "Acompanhe a entrega do seu pedido Lacrê com seu código de rastreamento."],
  "meu-pedido": ["Meu Pedido | Lacrê", "Consulte seu pedido Lacrê, a confirmação de pagamento e acompanhe o rastreamento."],
  "seja-um-revendedor": ["Seja um revendedor | Lacrê", "Conheça as informações para revender Lacrê na sua loja."],
  "seja-uma-influencer": ["Seja uma influencer | Lacrê", "Conheça as oportunidades para criar conteúdo com os produtos Lacrê."],
  "termos-e-condicoes": ["Termos de Uso | Lacrê", "Termos de uso do site e condições de compra na loja Lacrê."],
  sobre: ["Sobre Nós | Lacrê", "Conheça a Lacrê, marca de morango liofilizado com chocolate da Lacrê Presentes e Confeitaria Ltda."],
  contato: ["Contato | Lacrê", "Canais oficiais de atendimento da Lacrê: e-mail, WhatsApp, telefone e endereço."],
  "como-funciona": ["Como Funciona | Lacrê", "Como é feito o Lacrê e como funcionam pagamento, envio, rastreio e devolução."],
  "aviso-legal": ["Aviso Legal | Lacrê", "Aviso legal do site www.lacre.shop: responsável, uso do conteúdo e legislação aplicável."],
  "mimo-anfitria": ["O Efeito Anfitriã Magnética | Lacrê", "Receba visitas em 10 minutos: checklist, combinações de mesa e mini-quiz da Lacrê."],
  "mimo-encontro": ["O Roteiro do Encontro Inesquecível | Lacrê", "Checklist, jogo dos sabores às cegas, perguntas para a conversa e cartão de dedicatória."],
  "colecao-presentes": ["Coleção Presentes Lacrê | Carta Secreta, Baú Dourado e mais", "Escolha sua caixa de presente Lacrê: doces finos, bombons e mais. Pix ou cartão em até 5x e Correios Grátis."],
  presentes: ["Carta Secreta Lacrê | Coleção de Presentes", "A caixa que diz o que você não consegue dizer: doces finos, cartões e lápis para escrever à mão. Pix ou cartão em até 5x."],
  natal: ["Coleção Natal Lacrê | Grande Cofre 60 Doces Finos, Cestas e Presentes", "Presentes artesanais de Natal Lacrê: caixa branca com 60 doces finos, Cesta Luz de Natal, barras recheadas com ouro e esferas de cristal. Pix ou cartão em até 5x e Correios Grátis."],
  amor: ["Coleção Amor & Pistache Lacrê | Coração Lapidado, Brinde Chandon e Doces Finos", "Presentes românticos de alta confeitaria Lacrê: Coração Lapidado de Pistache na caixa Tenha um Dia Cheio de Amor, Cofre Brinde Chandon, 24 Doces Finos e Brigadeiros de Colher. Pix ou 5x sem juros e Correios Grátis."],
  panetones: ["Coleção Panetones & Brinde Lacrê | Cofre Chandon Rosé, Panetones Trufados na Lata e Casinhas", "Presentes de alta confeitaria para a ceia: Cofre Branco com Baby Chandon Brut Rosé e 10 brigadeiros belgas, panetones trufados na lata xadrez (Pistache, Ninho & Nutella, Brigadeiro, Doce de Leite e Paçoca) e casinhas presenteáveis. Pix ou 5x sem juros e Correios Grátis."],
  "mimo-presente": ["A Estratégia do Presente Inesquecível | Lacrê", "Dedicatórias prontas para copiar e quiz para escolher o presente certo."],
  "mimo-sem-culpa": ["O Manual do Prazer Sem Culpa | Lacrê", "Como curtir um doce no meio da tarde com equilíbrio, com opções zero açúcar."],
  "mimo-ritual-16h": ["O Ritual das 16h | Lacrê", "Uma pausa de 5 minutos com café e Lacrê: timer e a combinação ideal."],
  fallback: ["Loja Lacrê | Morango lacrente com chocolate", "Explore os sabores e kits de morango lacrente com chocolate da loja Lacrê."],
} as const;

export function storePageHead(page: keyof typeof CONTENT) {
  const [title, description] = CONTENT[page];
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  };
}