// Vercel Web Analytics (visitantes e páginas vistas), sem dependência extra: o script
// /_vercel/insights/script.js é servido pela própria Vercel depois de ligar o Analytics no painel.
//
// Funil de compra: cada etapa vira uma "página virtual" /funil/<etapa>, que aparece na lista
// de páginas do Analytics mesmo no plano gratuito. Também mandamos o evento personalizado
// com o mesmo nome, que passa a aparecer em "Events" se o time for para o plano Pro.
export const VERCEL_ANALYTICS_INLINE = `window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};
window.lacreFunil=function(etapa,dados){try{var p='/funil/'+etapa;window.va('pageview',{route:p,path:p});window.va('event',{name:etapa,data:dados||{}})}catch(e){}};`;

export const VERCEL_ANALYTICS_SRC = "/_vercel/insights/script.js";

const HEAD_TAG = `<script>${VERCEL_ANALYTICS_INLINE}</script><script defer src="${VERCEL_ANALYTICS_SRC}"></script>`;

export function injectVercelAnalytics(html: string): string {
  if (html.includes(VERCEL_ANALYTICS_SRC)) return html;
  const i = html.search(/<\/head>/i);
  return i === -1 ? html : html.slice(0, i) + HEAD_TAG + html.slice(i);
}

// Para as páginas em React (checkout etc.).
export function trackFunil(etapa: string, dados?: Record<string, string | number>): void {
  if (typeof window === "undefined") return;
  const fn = (window as unknown as { lacreFunil?: (e: string, d?: Record<string, string | number>) => void }).lacreFunil;
  try { fn?.(etapa, dados); } catch { /* analytics nunca pode travar a compra */ }
}
