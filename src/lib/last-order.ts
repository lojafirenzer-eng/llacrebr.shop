// Short summary of the order just paid, kept in sessionStorage so /obrigado can show it.
export const LAST_ORDER_KEY = "lacre-last-order-v1";
export type LastOrder = {
  code: string;
  amount: number;
  email?: string;
  items: { id: string; name: string; qty: number }[];
};

export function saveLastOrder(o: LastOrder) {
  try {
    sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(o));
  } catch {
    /* storage blocked: /obrigado shows a generic thank-you */
  }
}

export function readLastOrder(): LastOrder | null {
  try {
    const raw = sessionStorage.getItem(LAST_ORDER_KEY);
    return raw ? (JSON.parse(raw) as LastOrder) : null;
  } catch {
    return null;
  }
}
