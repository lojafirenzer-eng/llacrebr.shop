// X (Twitter) ads settings shared by the browser pixel (x-pixel.js), the cart drawer, the checkout and the server
// (src/lib/x-conversions.ts). Event IDs are public (they also appear in the browser pixel calls).
// Pixel oficial Lacrê: ro9yz.
export const X_PIXEL_ID = "ro9yz";
export const X_EVENTS = {
  siteVisit: "", // "Site visits": every page view
  landingPageView: "", // "Landing page views": first page of each visit
  // Compra / conversão principal (navegador + Conversion API no servidor, mesmo conversion_id)
  purchase: "tw-ro9yz-roctr",
  // Add to Cart (dispara quando o cliente adiciona qualquer produto ou kit ao carrinho)
  addToCart: "tw-ro9yz-rocts",
  // Add Payment Info (dispara quando o cliente preenche cartão válido ou clica para gerar o Pix no checkout)
  addPaymentInfo: "tw-ro9yz-roctv",
};
// Version of the checkout notice the customer agreed to before email/phone are shared for matching.
export const X_MATCH_NOTICE = "checkout-x-match-v1";

const TWCLID_KEY = "ps_x_twclid";
const TWCLID_DAYS = 30;

export function saveTwclid(value) {
  if (!value || !/^[A-Za-z0-9_-]{1,200}$/.test(value)) return;
  try {
    localStorage.setItem(TWCLID_KEY, JSON.stringify({ v: value, at: Date.now() }));
  } catch {}
}

export function readTwclid() {
  try {
    const saved = JSON.parse(localStorage.getItem(TWCLID_KEY) || "null");
    if (saved && typeof saved.v === "string" && Date.now() - saved.at < TWCLID_DAYS * 86400000) return saved.v;
  } catch {}
  return "";
}

export function clearTwclid() {
  try {
    localStorage.removeItem(TWCLID_KEY);
  } catch {}
}
