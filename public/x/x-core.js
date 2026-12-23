// X (Twitter) ads settings shared by the browser pixel (x-pixel.js), the checkout and the server
// (src/lib/x-conversions.ts). Event IDs are public (they also appear in the browser pixel calls).
// Paste each event's ID from X Events Manager (format tw-rj2co-xxxxx). An empty ID sends nothing.
export const X_PIXEL_ID = "rmwk8";
export const X_EVENTS = {
  siteVisit: "", // "Site visits": every page view
  landingPageView: "", // "Landing page views": first page of each visit
  purchase: "tw-rmwk8-rnm7h", // "compra lacre" (tipo Purchase) do pixel rmwk8 (navegador + Conversion API no servidor, mesmo conversion_id)
  // "Adição de informações de pagamento" (personalizado, pixel rmwk8): dispara quando o cliente termina de
  // preencher o pagamento — cartão com número, nome, validade e CVV válidos, ou clique para gerar o Pix.
  addPaymentInfo: "tw-rmwk8-ro1dn",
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
