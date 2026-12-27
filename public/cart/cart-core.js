// Pure cart rules (no DOM). Shared by the cart drawer and its tests.
export const FREE_SHIPPING_MIN = 97;
export const FLAT_SHIPPING = 9.9;
// Valor máximo do pedido (soma dos produtos, em reais). Vale no carrinho e no servidor.
export const MAX_ORDER_VALUE = Infinity; // limite desativado por ora (era 99); volte para 99 para reativar
export const MAX_INSTALLMENTS = 5;
// Preço único: o mesmo valor no Pix e no cartão, sem cupom de desconto.
// Cupons (só no Pix): RECOMPRA15 = oferta da página de obrigado (2º pedido);
// FICA10 / FICA15 = funil de saída (public/lacre/exit/exit-offer.js), 1ª e 2ª oferta.
// PIX10: oferta do checkout quando o cartão é recusado (só vale no Pix).
export const COUPONS = { RECOMPRA15: 0.15, FICA10: 0.1, FICA15: 0.15, PIX10: 0.1 };
export const PRODUCT_NAME = "Lacrê";

// Lacrê: morango liofilizado drageado, pacote de 250 g. Preços do anúncio original (TikTok Shop, 28/11/2026).
const IMG = "/lacre/embalagens/";
export const KITS = [
  { id: "lacre-leite", option: "Ao Leite", title: "Ao Leite", packs: 1, dose: "250 g", price: 35.89, oldPrice: 35.89, image: IMG + "leite.webp" },
  { id: "lacre-branco", option: "Branco", title: "Branco", packs: 1, dose: "250 g", price: 35.89, oldPrice: 35.89, image: IMG + "branco.webp" },
  { id: "lacre-rubi", option: "Rubi", title: "Rubi", packs: 1, dose: "250 g", price: 35.89, oldPrice: 35.89, image: IMG + "rubi.webp" },
  { id: "lacre-limao", option: "Limão Siciliano", title: "Limão Siciliano", packs: 1, dose: "250 g", price: 35.89, oldPrice: 35.89, image: IMG + "limao.webp" },
  { id: "lacre-70", option: "70% Cacau", title: "70% Cacau", packs: 1, dose: "250 g", price: 35.89, oldPrice: 35.89, image: IMG + "70-cacau.webp" },
  { id: "lacre-zero-preto", option: "Preto Zero Açúcar & Vegano", title: "Preto Zero Açúcar & Vegano", packs: 1, dose: "250 g", price: 35.89, oldPrice: 35.89, image: IMG + "zero-preto.webp" },
  { id: "lacre-zero-branco", option: "Branco Zero Açúcar & Vegano", title: "Branco Zero Açúcar & Vegano", packs: 1, dose: "250 g", price: 35.89, oldPrice: 35.89, image: IMG + "zero-branco.webp" },
];

const round2 = (n) => Math.round(n * 100) / 100;

// Kits: desconto progressivo pelo número de pacotes (250 g por pacote).
export const PACK_DISCOUNT = { 2: 0.05, 3: 0.1, 5: 0.15, 7: 0.2 };
const FLAVOR_BY_SLUG = Object.fromEntries(KITS.map((k) => [k.id.replace("lacre-", ""), k]));
export const FLAVOR_SLUGS = Object.keys(FLAVOR_BY_SLUG);

function makeBundle(id, title, slugs, image) {
  const flavors = slugs.map((s) => FLAVOR_BY_SLUG[s]);
  if (flavors.some((f) => !f) || !PACK_DISCOUNT[slugs.length]) return null;
  const sum = flavors.reduce((t, f) => t + f.price, 0);
  return {
    id,
    option: title,
    title,
    packs: slugs.length,
    dose: `${slugs.length} × 250 g`,
    price: round2(sum * (1 - PACK_DISCOUNT[slugs.length])),
    oldPrice: round2(flavors.reduce((t, f) => t + f.oldPrice, 0)),
    image,
    flavors: slugs,
    bundle: true,
  };
}

export const BUNDLES = [
  makeBundle("kit-dupla-classica", "Dupla Clássica", ["leite", "branco"], IMG + "leite.webp"),
  makeBundle("kit-dupla-frutada", "Dupla Frutada", ["rubi", "limao"], IMG + "rubi.webp"),
  makeBundle("kit-trio-favoritos", "Trio Favoritos", ["leite", "branco", "rubi"], IMG + "mix-3-sabores.webp"),
  makeBundle("kit-trio-zero", "Trio Intenso & Zero", ["70", "zero-preto", "zero-branco"], IMG + "70-cacau.webp"),
  makeBundle("kit-presente", "Kit Presente", ["rubi", "branco", "limao"], IMG + "pov-sabores.webp"),
  makeBundle("kit-degustacao", "Degustação 7 sabores", FLAVOR_SLUGS, IMG + "linha-completa.webp"),
];

// "Leve 3" / "Leve 5": o cliente escolhe os sabores. Id = "leve3:leite.branco.rubi".
export const FREE_CHOICE_SIZES = [2, 3, 5];
export function freeChoiceId(size, slugs) {
  return `leve${size}:${slugs.join(".")}`;
}
function parseFreeChoice(id) {
  const m = /^leve(2|3|5):([a-z0-9.-]+)$/.exec(String(id || ""));
  if (!m) return null;
  const size = Number(m[1]);
  const slugs = m[2].split(".");
  if (slugs.length !== size || slugs.some((s) => !FLAVOR_BY_SLUG[s])) return null;
  const counts = slugs.reduce((acc, s) => acc.set(s, (acc.get(s) || 0) + 1), new Map());
  const names = [...counts].map(([s, n]) => (n > 1 ? `${n}× ` : "") + FLAVOR_BY_SLUG[s].title).join(", ");
  const image = size === 2 ? FLAVOR_BY_SLUG[slugs[0]].image : size === 3 ? IMG + "mix-3-sabores.webp" : IMG + "linha-completa.webp";
  return makeBundle(id, `Leve ${size} · ${names}`, slugs, image);
}

// Order bump offered on the checkout payment step (one per order): mais um pacote Rubi, pelo mesmo preço do site.
export const BUMP = { id: "bump-1", option: "Oferta", title: "+1 pacote Rubi", packs: 1, dose: "250 g", price: 35.89, oldPrice: 35.89, image: IMG + "rubi.webp" };

// Coleção Presentes (/presentes): Carta Secreta (principal) + 7 complementos. Venda direta no carrinho,
// com os mesmos pagamentos e entregas dos outros produtos. Preços reduzidos em 65% em 20/12/2026
// (antes: escada dos pacotes de morango).
const GIFT_IMG = "/lacre/presentes/";
const gift = (id, title, dose, price, image) => ({ id, option: title, title, packs: 1, dose, price, oldPrice: price, image: GIFT_IMG + image, gift: true });
export const GIFT_PRODUCTS = [
  gift("presente-carta-secreta", "Carta Secreta Lacrê", "caixa com doces finos, cartões e lápis", 70.34, "carta-secreta-640.webp"),
  gift("presente-noite-real", "Noite Real", "caixa com 36 bombons", 53.39, "noite-real-640.webp"),
  gift("presente-bau-dourado", "Baú Dourado Imperial", "caixa com 50 bombons", 87.93, "bau-dourado-640.webp"),
  gift("presente-lingote", "Lingote de Ouro", "bloco de chocolate com esferas douradas", 53.39, "lingote-640.webp"),
  gift("presente-tronco-nozes", "Tronco Real de Nozes", "tronco com glacê e nozes", 33.92, "tronco-nozes-640.webp"),
  gift("presente-bem-querer", "Bem-Querer", "caixa com 6 doces embrulhados", 23.87, "bem-querer-640.webp"),
  gift("presente-orquidea", "Orquídea Parabéns", "mini bolo com orquídea de açúcar", 33.92, "orquidea-640.webp"),
  gift("presente-coracao", "Amor em Pedaços", "caixa de biscoitos coração", 12.56, "coracao-640.webp"),
];

// Coleção Natal Lacrê (/natal): Grande Cofre (60 doces finos na caixa branca) + Cesta Luz de Natal + 5 complementos.
// Todos marcados com gift: true para não se fundirem em kits de morango no carrinho.
const natalGift = (id, title, dose, price, image) => ({
  id,
  option: title,
  title,
  packs: 1,
  dose,
  price,
  oldPrice: price,
  image,
  gift: true,
});
export const NATAL_PRODUCTS = [
  natalGift("natal-grande-cofre", "Grande Cofre de Natal Lacrê", "caixa branca com 60 doces finos artesanais", 84.9, "/lacre/natal/img/grande-cofre-4k.webp"),
  natalGift("natal-cesta-luz", "Cesta Luz de Natal", "vela pinheiro, caneca, 5 bombons dourados e biscoitos", 74.9, "/lacre/natal/img/cesta-luz-4k.webp"),
  natalGift("natal-cesta-manha", "Cesta Manhã de Natal", "caneca, lata com laço, cookies e drip coffee gourmet", 68.9, "/lacre/natal/img/cesta-manha-4k.webp"),
  natalGift("natal-esferas-cristal", "Esferas de Cristal & Amêndoas", "trio de bolas natalinas com medalhões de amêndoas", 49.9, "/lacre/natal/img/esferas-cristal-4k.webp"),
  natalGift("natal-barra-ouro", "Barra Ouro de Natal", "tablete recheado trufado com ouro comestível", 44.9, "/lacre/natal/img/barra-ouro-4k.webp"),
  natalGift("natal-caneca-abraco", "Caneca Abraço de Natal", "caneca natalina recheada com cookies ou bombons", 38.9, "/lacre/natal/img/caneca-abraco-4k.webp"),
  natalGift("natal-bola-noel", "Bola Encantada do Noel", "esfera vintage recheada com trufas ao leite e branco", 29.9, "/lacre/natal/img/bola-noel-4k.webp"),
];

// Coleção Amor & Pistache (/amor): Coração Lapidado Pistache & Amor (principal) + Cofre Brinde Chandon + 5 complementos.
export const AMOR_PRODUCTS = [
  natalGift("amor-coracao-pistache", "Coração Lapidado Pistache & Amor", "caixa vermelha com coração de pistache, 5 mini corações e colher", 74.9, "/lacre/amor/img/coracao-pistache-4k.webp"),
  natalGift("amor-brinde-chandon", "Cofre Brinde Chandon & Pistache", "Baby Chandon 187 ml + placas de pistache, meio amargo e lacrente", 89.9, "/lacre/amor/img/brinde-chandon-4k.webp"),
  natalGift("amor-coracao-ouro", "Coração Lapidado Ao Leite & Ouro", "caixa vermelha com coração ao leite, ouro comestível, 5 mini corações e colher", 72.9, "/lacre/amor/img/coracao-ouro-4k.webp"),
  natalGift("amor-atelier-bombons", "Atelier de 24 Doces Finos", "caixa pistache com visor cristal e 24 bombons artesanais", 68.9, "/lacre/amor/img/atelier-bombons-4k.webp"),
  natalGift("amor-trio-colherada", "Trio Colherada Gourmet", "3 potes de brigadeiro de colher (Pistache, Caramelo e Casadinho)", 54.9, "/lacre/amor/img/trio-colherada-4k.webp"),
  natalGift("amor-tablete-pistache", "Tablete Supremo de Pistache", "tablete geométrico ao leite recheado de creme de pistache", 44.9, "/lacre/amor/img/tablete-pistache-4k.webp"),
  natalGift("amor-tablete-ouro", "Tablete Trufado Belga & Ouro", "barra lapidada com ouro comestível e ganache trufada cremosa", 42.9, "/lacre/amor/img/tablete-ouro-4k.webp"),
];

// Coleção Panetones & Brinde (/panetones): Cofre Branco Chandon Rosé & Brigadeiros (principal) + 9 complementos artesanais.
export const PANETONE_PRODUCTS = [
  natalGift("panetone-cofre-chandon", "Cofre Branco Chandon Rosé & Brigadeiros", "caixa rígida branca com Baby Chandon Brut Rosé e 10 brigadeiros belgas", 89.9, "/assets/aistudio/42389-23a47ace-vmf7ureaz8_211cb51d.jpg"),
  natalGift("panetone-lata-pistache", "Panetone Trufado Pistache na Lata", "lata xadrez Feliz Natal com chocotone recheado de creme de pistache", 74.9, "/assets/aistudio/lata-com-pistache-f5632c2a-70alnlq482_48896e63.png"),
  natalGift("panetone-lata-ninho-nutella", "Panetone Trufado Ninho & Nutella na Lata", "lata xadrez com chocotone duplo recheio de leite Ninho e Nutella", 72.9, "/assets/aistudio/lata-com-ninho-e-nutella-5e90f44c-wcr638lj9a_ab42628f.png"),
  natalGift("panetone-lata-brigadeiro", "Panetone Trufado Brigadeiro Belga na Lata", "lata xadrez com chocotone recheado e coberto com brigadeiro belga", 69.9, "/assets/aistudio/lata-com-brigadeiro-822726ec-kqzo4lcim5_cde7fdfa.png"),
  natalGift("panetone-lata-doce-leite", "Panetone Trufado Doce de Leite na Lata", "lata xadrez com chocotone trufado de doce de leite cremoso e splits", 68.9, "/assets/aistudio/lata-com-doce-de-leite-23861524-o696ppevnz_70f8f7cf.png"),
  natalGift("panetone-lata-pacoca", "Panetone Trufado Paçoca Cremosa na Lata", "lata xadrez com panetone recheado de creme de paçoca artesanal", 68.9, "/assets/aistudio/lata-com-pa-oca-a162d957-fwjio9f7zz_16fb554e.png"),
  natalGift("panetone-carrossel-trufado", "Panetone Carrossel Encantado Trufado", "caixa vintage carrossel com chocotone trufado de ganache belga", 59.9, "/assets/aistudio/42217-462dc62b-pc7u4bip7f_7937ab2c.png"),
  natalGift("panetone-casinha-acreditar", "Casinha Acreditar · Duo Mini Panetones", "casinha presenteável com alça e 2 mini panetones (Ninho e avelã)", 54.9, "/assets/aistudio/6097-casinha-com-alca-2-mini-panetones-acreditar-4-c2ce4e3a-gislb771ak_18c701bb.png"),
  natalGift("panetone-casinha-quebra-nozes", "Casinha Quebra-Nozes · Duo Mini Panetones", "casinha natalina Quebra-Nozes com 2 mini panetones trufados", 54.9, "/assets/aistudio/6099-casinha-com-alca-2-mini-panetones-1-43526481-gketi5ri8a_86699adb.png"),
  natalGift("panetone-laco-rubi", "Mini Panetone Artesanal Laço Rubi", "mini panetone coberto com chocolate em saquinho cristal e laço de cetim", 34.9, "/assets/aistudio/45931-844d4ae4-e0o6sdqa7m_9251232e.png"),
];

// Expansão do catálogo: 10 novos produtos em pré-lançamento (vendas suspensas até validação oficial
// de ingredientes, tabela nutricional, alergênicos, peso líquido, validade e preço definitivo).
const PROD_IMG = "/lacre/produtos/";
export const CATALOG_PRODUCTS = [
  { id: "lacre-raspberry-white", slug: "raspberry-white", option: "Raspberry White", title: "Raspberry White", packs: 1, dose: "A confirmar", price: 42.9, oldPrice: 42.9, image: PROD_IMG + "raspberry-white.webp", isTemporaryTestPrice: true, availableForSale: false },
  { id: "lacre-grape-noir", slug: "grape-noir", option: "Grape Noir", title: "Grape Noir", packs: 1, dose: "A confirmar", price: 42.9, oldPrice: 42.9, image: PROD_IMG + "grape-noir.webp", isTemporaryTestPrice: true, availableForSale: false },
  { id: "lacre-banana-bites", slug: "banana-bites", option: "Banana Bites", title: "Banana Bites", packs: 1, dose: "A confirmar", price: 38.9, oldPrice: 38.9, image: PROD_IMG + "banana-bites.webp", isTemporaryTestPrice: true, availableForSale: false },
  { id: "lacre-almond-crunch", slug: "almond-crunch", option: "Almond Crunch", title: "Almond Crunch", packs: 1, dose: "A confirmar", price: 44.9, oldPrice: 44.9, image: PROD_IMG + "almond-crunch.webp", isTemporaryTestPrice: true, availableForSale: false },
  { id: "lacre-pistachio-dark", slug: "pistachio-dark", option: "Pistachio Dark", title: "Pistachio Dark", packs: 1, dose: "A confirmar", price: 49.9, oldPrice: 49.9, image: PROD_IMG + "pistachio-dark.webp", isTemporaryTestPrice: true, availableForSale: false },
  { id: "lacre-fruit-mix", slug: "fruit-mix", option: "Fruit Mix", title: "Fruit Mix", packs: 1, dose: "A confirmar", price: 39.9, oldPrice: 39.9, image: PROD_IMG + "fruit-mix.webp", isTemporaryTestPrice: true, availableForSale: false },
  { id: "lacre-mango-crisps", slug: "mango-crisps", option: "Mango Crisps", title: "Mango Crisps", packs: 1, dose: "A confirmar", price: 39.9, oldPrice: 39.9, image: PROD_IMG + "mango-crisps.webp", isTemporaryTestPrice: true, availableForSale: false },
  { id: "lacre-date-pistachio", slug: "date-pistachio", option: "Date Pistachio", title: "Date Pistachio", packs: 1, dose: "A confirmar", price: 48.9, oldPrice: 48.9, image: PROD_IMG + "date-pistachio.webp", isTemporaryTestPrice: true, availableForSale: false },
  { id: "lacre-fruit-selection", slug: "fruit-selection", option: "Fruit Selection", title: "Fruit Selection", packs: 1, dose: "A confirmar", price: 46.9, oldPrice: 46.9, image: PROD_IMG + "fruit-selection.webp", isTemporaryTestPrice: true, availableForSale: false },
  { id: "lacre-yogurt-cubes", slug: "yogurt-cubes", option: "Yogurt Cubes", title: "Yogurt Cubes", packs: 1, dose: "A confirmar", price: 41.9, oldPrice: 41.9, image: PROD_IMG + "yogurt-cubes.webp", isTemporaryTestPrice: true, availableForSale: false },
];

// Coleção Atelier & Kit UGC (/kit-ugc): Cesta Branca Atelier (principal) + 5 complementos gourmet.
export const UGC_COLLECTION_PRODUCTS = [
  natalGift("ugc-cesta-branca-atelier", "Cesta Branca Atelier — Bombons & Morangos Lacrê", "cesta branca minimalista com seleção de bombons finos e Lacrê", 149.9, "/lacre/presentes/carta-secreta-macro.webp?v=2"),
  natalGift("ugc-caixa-ouro-3-sabores", "Caixa Ouro Lacrê — Degustação 3 Sabores", "caixa ouro com degustação de 3 sabores Lacrê", 107.67, "/lacre/presentes/bau-dourado-macro.webp"),
  natalGift("ugc-palha-ouro-chocolate", "Palha Ouro de Chocolate (Edição Boutique)", "edição boutique com acabamento brilhante em ouro", 39.9, "/lacre/presentes/lingote-macro.webp"),
  natalGift("ugc-giant-camafeu-artesanal", "Giant Camafeu Artesanal", "camafeu artesanal de confeitaria fina com nozes", 24.9, "/lacre/presentes/tronco-nozes-macro.webp"),
  natalGift("ugc-mini-bolo-orquidea", "Mini Bolo com Orquídea", "mini bolo boutique com orquídea de açúcar e laço dourado", 69.9, "/lacre/presentes/orquidea.webp?v=2"),
  natalGift("ugc-amanteigado-coracao", "Amanteigado de Coração (Lata Presente)", "biscoitos amanteigados de coração em embalagem presente", 34.9, "/lacre/presentes/coracao.webp?v=2"),
];

export function findKit(idOrOption) {
  if (idOrOption === BUMP.id) return BUMP;
  const key = String(idOrOption || "").toLowerCase();
  return (
    KITS.find((k) => k.id === idOrOption || k.option.toLowerCase() === key) ||
    BUNDLES.find((b) => b.id === idOrOption || b.option.toLowerCase() === key) ||
    CATALOG_PRODUCTS.find((p) => p.id === idOrOption || p.slug === key || p.option.toLowerCase() === key) ||
    GIFT_PRODUCTS.find((g) => g.id === idOrOption) ||
    NATAL_PRODUCTS.find((g) => g.id === idOrOption) ||
    AMOR_PRODUCTS.find((g) => g.id === idOrOption) ||
    PANETONE_PRODUCTS.find((g) => g.id === idOrOption) ||
    UGC_COLLECTION_PRODUCTS.find((g) => g.id === idOrOption) ||
    parseFreeChoice(idOrOption) ||
    null
  );
}

export function isSellableKit(idOrKit) {
  const kit = typeof idOrKit === "string" ? findKit(idOrKit) : idOrKit;
  return Boolean(kit) && kit.availableForSale !== false;
}

export function addItem(items, kitId, qty = 1) {
  const kit = findKit(kitId);
  if (!kit || kit.availableForSale === false) return items;
  const existing = items.find((i) => i.id === kit.id);
  if (existing) return items.map((i) => (i.id === kit.id ? { ...i, qty: i.qty + qty } : i));
  return [...items, { id: kit.id, qty }];
}

export function setQty(items, kitId, qty) {
  if (qty <= 0) return items.filter((i) => i.id !== kitId);
  return items.map((i) => (i.id === kitId ? { ...i, qty } : i));
}

function itemsValue(items) {
  return round2(items.reduce((sum, i) => { const k = findKit(i.id); return k ? sum + k.price * i.qty : sum; }, 0));
}

export function exceedsOrderLimit(items) {
  return itemsValue(items) > MAX_ORDER_VALUE;
}

// Como addItem/setQty, mas recusam (devolvem a lista original) o que passar de MAX_ORDER_VALUE.
function withinLimit(before, after) {
  return !exceedsOrderLimit(after) || itemsValue(after) <= itemsValue(before) ? after : before;
}
export const addItemLimited = (items, kitId, qty = 1) => withinLimit(items, addItem(items, kitId, qty));
export const setQtyLimited = (items, kitId, qty) => withinLimit(items, setQty(items, kitId, qty));

// 2 ou 3 pacotes avulsos viram um kit "Leve N" (5% / 10% de desconto, e o pedido fica dentro do limite).
export function consolidatePacks(items) {
  const singles = items.every((i) => { const k = findKit(i.id); return k && !k.bundle && !k.gift && k.availableForSale !== false && k.flavors == null; });
  const slugs = [];
  for (const i of items) for (let n = 0; n < i.qty; n++) slugs.push(String(i.id).replace(/^lacre-/, ""));
  if (!singles || !PACK_DISCOUNT[slugs.length] || slugs.length > 3) return items;
  const id = `leve${slugs.length}:${slugs.join(".")}`;
  return findKit(id) ? [{ id, qty: 1 }] : items;
}

export function normalizeCoupon(code) {
  const c = String(code || "").trim().toUpperCase();
  return COUPONS[c] ? c : null;
}

export function isValidCep(cep) {
  return /^\d{8}$/.test(String(cep || "").replace(/\D/g, ""));
}

export const DISPATCH_ORIGIN = "São Paulo - SP";

export const SHIPPING_METHODS = [
  {
    id: "correios-gratis",
    carrier: "Correios",
    name: "Correios Grátis",
    service: "Envio Econômico",
    eta: "11 a 14 dias úteis",
    price: 0,
    logo: "/lacre/frete/correios-real.webp",
    badge: null,
  },
  {
    id: "sedex",
    carrier: "Correios e-SEDEX",
    name: "Correios SEDEX",
    service: "Envio SEDEX",
    eta: "9 a 12 dias úteis",
    price: 25.45,
    logo: "/lacre/frete/sedex-real.webp",
    badge: null,
  },
  {
    id: "correios-expresso",
    carrier: "Correios",
    name: "Correios Expresso",
    service: "Envio Prioritário",
    eta: "6 a 8 dias úteis",
    price: 27.36,
    logo: "/lacre/frete/correios-real.webp",
    badge: "Mais rápido",
  },
];

export function findShippingMethod(id) {
  return SHIPPING_METHODS.find((m) => m.id === id) || null;
}

export function summarize(items, { coupon = null, cep = null, method = "pix", shippingMethod = null } = {}) {
  const isCard = method === "card";
  const lines = items
    .map((i) => ({ ...i, kit: findKit(i.id) }))
    .filter((l) => l.kit && l.qty > 0)
    .map((l) => (l.kit.id === BUMP.id ? { ...l, qty: 1 } : l));
  const count = lines.reduce((s, l) => s + l.qty, 0);
  const promoSubtotal = round2(lines.reduce((s, l) => s + l.kit.price * l.qty, 0));
  const oldSubtotal = round2(lines.reduce((s, l) => s + l.kit.oldPrice * l.qty, 0));
  const subtotal = promoSubtotal; // preço único: cartão = Pix
  const rate = !isCard && coupon && COUPONS[coupon] ? COUPONS[coupon] : 0;
  const discount = round2(subtotal * rate);
  const hasFreeKit = lines.some((l) => l.kit.bundle && l.kit.packs >= 3); // kits de 3+ pacotes: frete grátis
  const freeShipping = count > 0 && (hasFreeKit || promoSubtotal >= FREE_SHIPPING_MIN);
  const remainingForFree = freeShipping ? 0 : round2(Math.max(0, FREE_SHIPPING_MIN - promoSubtotal));
  const progress = freeShipping ? 1 : Math.min(1, promoSubtotal / FREE_SHIPPING_MIN);
  const selectedShip = shippingMethod ? findShippingMethod(shippingMethod) : null;
  let shipping = null; // null = not calculated yet
  if (count > 0 && selectedShip && isValidCep(cep)) shipping = selectedShip.price;
  else if (count > 0 && freeShipping && !selectedShip) shipping = 0;
  else if (count > 0 && isValidCep(cep)) shipping = FLAT_SHIPPING;
  const total = round2(Math.max(0, subtotal - discount + (shipping || 0)));
  const installment = round2(total / MAX_INSTALLMENTS);
  return {
    lines,
    count,
    subtotal,
    oldSubtotal,
    discount,
    freeShipping,
    remainingForFree,
    progress,
    shipping,
    shippingMethod: selectedShip ? selectedShip.id : null,
    total,
    installment,
  };
}

export function formatBRL(n) {
  return "R$ " + Number(n || 0).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// ---- Checkout order (payment gateway) ----
export const toCents = (n) => Math.round(Number(n || 0) * 100);

export function isValidCpf(value) {
  const d = String(value || "").replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const check = (len) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return check(9) === Number(d[9]) && check(10) === Number(d[10]);
}

export function isValidPhone(value) {
  return /^\d{10,11}$/.test(String(value || "").replace(/\D/g, ""));
}

// Builds the priced order sent to the payment gateway. Values are in cents and
// totals.total always equals products + shipping - discount.
export function buildOrder(items, { coupon = null, cep = null, method = "pix", shippingMethod = null } = {}, origin = "") {
  const isCard = method === "card";
  const summary = summarize(items, { coupon: isCard ? null : coupon, cep, method, shippingMethod });
  const products = summary.lines.map(({ kit, qty }) => ({
    code: kit.id,
    name: `${PRODUCT_NAME} (${kit.title} · ${kit.dose})`,
    unit_price: toCents(kit.price), // preço único: cartão = Pix
    quantity: qty,
    image_url: /^https?:/.test(kit.image) ? kit.image : origin + kit.image,
  }));
  const productsCents = products.reduce((s, p) => s + p.unit_price * p.quantity, 0);
  const shipping = toCents(summary.shipping || 0);
  const discount = toCents(summary.discount);
  return {
    summary,
    products,
    totals: { products: productsCents, shipping, discount, total: productsCents + shipping - discount, currency: "BRL" },
  };
}
