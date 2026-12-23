// Endereço público oficial da loja Lacrê. Usado para montar links absolutos nos metadados
// (og:image, og:url, canonical), exigidos pelo X, TikTok e WhatsApp.
// Para trocar o domínio em produção, defina VITE_SITE_URL ou NEXT_PUBLIC_SITE_URL nas variáveis de ambiente.
const envUrl =
  (typeof import.meta !== "undefined" &&
    (import.meta.env?.["VITE_SITE_URL"] as string | undefined)) ||
  (typeof process !== "undefined" &&
    (process.env["NEXT_PUBLIC_SITE_URL"] || process.env["VITE_SITE_URL"])) ||
  "";

export const SITE_DOMAIN = envUrl
  ? envUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "")
  : "lacrebr.shop";

export const SITE_URL = envUrl
  ? envUrl.replace(/\/+$/, "")
  : "https://lacrebr.shop";

export function absUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return SITE_URL + (path.startsWith("/") ? path : `/${path}`);
}
