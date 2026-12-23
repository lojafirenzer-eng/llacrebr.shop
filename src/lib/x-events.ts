// Browser helper for firing X (Twitter) conversion events from React routes.
// Always omits empty/null optional fields and generates a unique conversion_id per action.
// @ts-expect-error plain browser module without type declarations
import { X_EVENTS } from "../../public/x/x-core.js";
import { PRODUCT_NAME, findKit, type CartItem } from "@/lib/cart";

function uniqueId(prefix: string): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `${prefix}-${crypto.randomUUID()}`;
    }
  } catch {
    /* fallback below */
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function trackXAddToCart(entries: CartItem[]): void {
  if (typeof window === "undefined") return;
  const eventId = (X_EVENTS as { addToCart?: string }).addToCart || "";
  const twq = (window as unknown as { twq?: (...a: unknown[]) => void }).twq;
  if (!eventId || typeof twq !== "function") return;

  const contents: Array<{
    content_type: string;
    content_id: string;
    content_name: string;
    content_price: number;
    num_items: number;
    content_group_id: string;
  }> = [];
  let value = 0;

  for (const entry of entries) {
    const kit = findKit(entry.id);
    const qty = Math.max(1, Number(entry.qty) || 1);
    if (!kit) continue;
    contents.push({
      content_type: "product",
      content_id: kit.id,
      content_name: `${PRODUCT_NAME} (${kit.title} · ${kit.dose})`,
      content_price: Math.round(kit.price * 100) / 100,
      num_items: qty,
      content_group_id: "lacre",
    });
    value += kit.price * qty;
  }

  if (!contents.length) return;
  try {
    twq("event", eventId, {
      value: Math.round(value * 100) / 100,
      currency: "BRL",
      contents,
      conversion_id: uniqueId("atc"),
    });
  } catch {
    /* tracking must never interrupt cart */
  }
}
