// Feed do catálogo do X (Shopping Manager > Catálogo > Feed agendado), em CSV.
// Campos obrigatórios do X: id, title, description, availability, condition, price ("70.34 BRL"),
// link, image_link e brand. O preço vem do carrinho (cart-core), então muda junto com o site.
import { findKit } from "@/lib/cart";
import { SITE_URL } from "@/lib/site-url";

const SITE = SITE_URL;
const IMG = `${SITE}/lacre/presentes/`;

type ItemCatalogo = { id: string; slug: string; descricao: string; fotos: string[]; tipo: string };

export const CATALOGO_PRESENTES: ItemCatalogo[] = [
  { id: "presente-carta-secreta", slug: "carta-secreta", tipo: "Presentes > Caixa de doces finos", fotos: ["x/degustacao-1.jpg", "x/degustacao-2.jpg", "x/degustacao-3.jpg", "x/degustacao-4.jpg", "x/degustacao-5.jpg", "x/degustacao-6.jpg", "x/degustacao-7.jpg", "x/degustacao-8.jpg", "x/degustacao-9.jpg", "x/colecao-premium.jpg", "carta-secreta"],
    descricao: "A caixa que abre como um livro: doces finos, cada um com sabor e acabamento próprios, e cartões com um lápis Lacrê para você escrever à mão o que sempre quis dizer. Chega pronta para presentear." },
  { id: "presente-bau-dourado", slug: "bau-dourado", tipo: "Presentes > Caixa de bombons", fotos: ["x/gold-1.jpg", "x/gold-2.jpg", "x/gold-3.jpg", "x/gold-4.jpg", "x/colecao-premium.jpg", "bau-dourado", "bau-dourado-macro"],
    descricao: "A maior caixa da Coleção Presentes Lacrê: 50 bombons em 10 sabores, com pistache, folha de ouro e coroas, numa caixa dourada com monograma Lacrê." },
  { id: "presente-noite-real", slug: "noite-real", tipo: "Presentes > Caixa de bombons", fotos: ["x/blue-1.jpg", "x/blue-2.jpg", "x/blue-3.jpg", "x/blue-4.jpg", "x/colecao-premium.jpg", "noite-real", "noite-real-macro"],
    descricao: "Caixa azul-marinho com laço de cetim e 36 bombons em fileiras: coroas douradas, bombons azuis marmorizados, flores de lótus e quadrados com pó de ouro." },
  { id: "presente-lingote", slug: "lingote", tipo: "Presentes > Chocolate", fotos: ["lingote", "lingote-macro"],
    descricao: "Um bloco de chocolate coberto de esferas douradas e uma medalha Lacrê no centro, em caixa caramelo com borla." },
  { id: "presente-tronco-nozes", slug: "tronco-nozes", tipo: "Presentes > Doces", fotos: ["tronco-nozes", "tronco-nozes-macro"],
    descricao: "Tronco coberto de glacê e de nozes inteiras, com a medalha dourada Lacrê, em caixa caramelo com laço." },
  { id: "presente-orquidea", slug: "orquidea", tipo: "Presentes > Doces", fotos: ["orquidea", "orquidea-2"],
    descricao: "Mini bolo de três andares em chocolate branco, com orquídea de açúcar e plaquinha Parabéns, em caixa de cristal com laço dourado." },
  { id: "presente-bem-querer", slug: "bem-querer", tipo: "Presentes > Doces", fotos: ["bem-querer", "bem-querer-macro"],
    descricao: "Caixa rosa de bolinhas que abre como um estojo, com 6 doces embrulhados um a um e amarrados com laço de cetim." },
  { id: "presente-coracao", slug: "coracao", tipo: "Presentes > Biscoitos", fotos: ["coracao"],
    descricao: "Caixa de cristal com tampa e laço pêssego, cheia de biscoitos amanteigados em forma de coração, polvilhados de açúcar." },
];

const COLUNAS = ["id", "title", "description", "availability", "condition", "price", "link", "image_link", "additional_image_link", "brand", "product_type"] as const;

const celula = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function montarCatalogoX(): string {
  const linhas = CATALOGO_PRESENTES.map((p) => {
    const kit = findKit(p.id);
    if (!kit) throw new Error(`peça sem preço no carrinho: ${p.id}`);
    const fotos = p.fotos.map((f) => (f.includes(".") ? `${IMG}${f}` : `${IMG}${f}.webp`));
    const valores: Record<(typeof COLUNAS)[number], string> = {
      id: p.id,
      title: kit.title,
      description: p.descricao,
      availability: kit.availableForSale === false ? "out of stock" : "in stock",
      condition: "new",
      price: `${Number(kit.price).toFixed(2)} BRL`,
      link: `${SITE}/colecao-presentes#${p.slug}`,
      image_link: fotos[0]!,
      additional_image_link: fotos.slice(1, 11).join(","),
      brand: "Lacrê",
      product_type: p.tipo,
    };
    return COLUNAS.map((c) => celula(valores[c])).join(",");
  });
  return [COLUNAS.join(","), ...linhas].join("\n") + "\n";
}

export function handleCatalogoX(): Response {
  return new Response(montarCatalogoX(), {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'inline; filename="catalogo-lacre-presentes.csv"',
      "cache-control": "public, max-age=900",
    },
  });
}
