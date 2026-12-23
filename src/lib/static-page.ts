import { injectGoogleTag } from "@/lib/google-tag";
import { injectXPixel } from "@/lib/x-pixel";
import { injectTikTokPixel } from "@/lib/tiktok-pixel";
import { injectVercelAnalytics } from "@/lib/vercel-analytics";
import { injectCommercialModules } from "@/lib/commercial-modules";
import { SITE_URL, absUrl } from "@/lib/site-url";

// Serves the store's original HTML pages (copied verbatim from the source site) as raw responses.
const pages = {
  index: () => import("@/site/index.html?raw"),
  garantia: () => import("@/site/garantia.html?raw"),
  "perguntas-frequentes": () => import("@/site/perguntas-frequentes.html?raw"),
  "politica-de-privacidade": () => import("@/site/politica-de-privacidade.html?raw"),
  "termos-e-condicoes": () => import("@/site/termos-e-condicoes.html?raw"),
  "seja-uma-influencer": () => import("@/site/seja-uma-influencer.html?raw"),
  "seja-um-revendedor": () => import("@/site/seja-um-revendedor.html?raw"),
  rastreio: () => import("@/site/rastreio.html?raw"),
  sobre: () => import("@/site/sobre.html?raw"),
  contato: () => import("@/site/contato.html?raw"),
  "como-funciona": () => import("@/site/como-funciona.html?raw"),
  "aviso-legal": () => import("@/site/aviso-legal.html?raw"),
  // Entregáveis interativos /mimo/* (guias + mini-quiz)
  "mimo-anfitria": () => import("@/site/mimo-anfitria.html?raw"),
  "mimo-encontro": () => import("@/site/mimo-encontro.html?raw"),
  "mimo-presente": () => import("@/site/mimo-presente.html?raw"),
  "mimo-sem-culpa": () => import("@/site/mimo-sem-culpa.html?raw"),
  "mimo-ritual-16h": () => import("@/site/mimo-ritual-16h.html?raw"),
  // Coleção Presentes (Carta Secreta e complementos) e Coleção Natal
  presentes: () => import("@/site/presentes.html?raw"),
  "colecao-presentes": () => import("@/site/colecao-presentes.html?raw"),
  natal: () => import("@/site/natal.html?raw"),
  amor: () => import("@/site/amor.html?raw"),
  panetones: () => import("@/site/panetones.html?raw"),
} as const;

export type PageName = keyof typeof pages;

// Our own cart drawer replaces the original store cart on every page.
const CART_TAGS =
  '<link rel="stylesheet" href="/cart/ps-cart.css"><script type="module" src="/cart/ps-cart.js"></script>';

export function injectCart(html: string): string {
  const i = html.lastIndexOf("</body>");
  return i === -1 ? html + CART_TAGS : html.slice(0, i) + CART_TAGS + html.slice(i);
}


// Metadados de compartilhamento: endereço canônico, og:url, nome do site, idioma e imagem
// com endereço absoluto (o X, o TikTok e o WhatsApp não leem imagem com caminho relativo).
const DEFAULT_SHARE_IMAGE = "/lacre/embalagens/linha-completa.webp?v=4";

export function injectSeo(html: string, name: PageName): string {
  const path = name === "index" ? "/" : name.startsWith("mimo-") ? `/mimo/${name.slice(5)}` : `/${name}`;
  const url = SITE_URL + path;
  const imgMatch = html.match(/<meta property="og:image" content="([^"]*)"\s*\/?>/);
  const image = absUrl(imgMatch?.[1] || DEFAULT_SHARE_IMAGE);
  let out = html.replace(/<meta property="og:image"[^>]*>/g, "").replace(/<meta name="twitter:[^"]*"[^>]*>/g, "");
  out = out.replace(/<link rel="preconnect" href="https:\/\/p16-oec-sg\.ibyteimg\.com"[^>]*>\s*/g, "");
  const tags = [
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:site_name" content="Lacrê">`,
    `<meta property="og:locale" content="pt_BR">`,
    `<meta property="og:image" content="${image}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:site" content="@lacre_presentes">`,
    `<meta name="twitter:image" content="${image}">`,
  ].join("");
  const i = out.search(/<\/head>/i);
  return i === -1 ? out : out.slice(0, i) + tags + out.slice(i);
}

export async function servePage(name: PageName): Promise<Response> {
  const mod = await pages[name]();
  return new Response(
    injectVercelAnalytics(injectTikTokPixel(injectXPixel(injectGoogleTag(injectCommercialModules(injectCart(injectSeo(mod.default, name))))))),
    {
      headers: { "content-type": "text/html; charset=utf-8" },
    },
  );
}

export function pageRoute(name: PageName) {
  return { handlers: { GET: () => servePage(name) } };
}
