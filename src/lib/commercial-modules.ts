// Injects the isolated commercial modules (kits, combos, progressive offers,
// recommendations, and cart add-on offers) without modifying any original HTML page.
// O motor antigo de 8 ciclos (recovery-engine) segue desligado; o funil de saída atual é
// /lacre/exit/exit-offer.js (oferta 1 -> downsell -> carrinho com cupom -> checkout).

export const EXIT_OFFER_SRC = "/lacre/exit/exit-offer.js";
// Camila • Equipe Lacrê: chat de conversão proativo (public/lacre/agente/agente.js).
export const AGENTE_SRC = "/lacre/agente/agente.js";

const COMMERCIAL_TAGS =
  `<link rel="stylesheet" href="/lacre/commercial/commercial.css"><script type="module" src="/lacre/commercial/index.js"></script><script defer src="${EXIT_OFFER_SRC}"></script><script defer src="${AGENTE_SRC}"></script>`;

export function injectCommercialModules(html: string): string {
  if (html.includes("/lacre/commercial/index.js")) return html;
  const i = html.lastIndexOf("</body>");
  return i === -1 ? html + COMMERCIAL_TAGS : html.slice(0, i) + COMMERCIAL_TAGS + html.slice(i);
}
