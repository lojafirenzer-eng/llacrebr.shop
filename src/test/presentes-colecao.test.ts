import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GIFT_PRODUCTS, addItem, consolidatePacks, findKit, isSellableKit, summarize } from "@/lib/cart";
// @ts-expect-error módulo JS puro compartilhado com o servidor de pagamento
import { buildOrder } from "../../public/cart/cart-core.js";

const html = readFileSync("src/site/presentes.html", "utf8");
const brl = (n: number) => n.toFixed(2).replace(".", ",");

describe("Coleção Presentes", () => {
  it("tem as 8 peças à venda no carrinho", () => {
    expect(GIFT_PRODUCTS).toHaveLength(8);
    for (const g of GIFT_PRODUCTS) expect(isSellableKit(g.id)).toBe(true);
  });

  it("cada botão da página aponta para uma peça do carrinho, com o preço e a parcela certos", () => {
    const ids = [...html.matchAll(/data-comprar="([^"]+)"/g)].map((m) => m[1]!);
    expect(new Set(ids)).toEqual(new Set(GIFT_PRODUCTS.map((g) => g.id)));
    for (const g of GIFT_PRODUCTS) {
      const parcela = summarize([{ id: g.id, qty: 1 }], { method: "card" }).installment;
      expect(html).toContain(`R$&nbsp;${brl(g.price)}`);
      expect(html).toContain(`R$&nbsp;${brl(parcela)}`);
    }
  });

  it("peças da coleção não viram kit de morango ao juntar no carrinho", () => {
    let items = addItem([], "presente-coracao", 1);
    items = addItem(items, "lacre-rubi", 1);
    expect(consolidatePacks(items)).toEqual(items);
  });

  it("o pedido leva o nome da peça e o valor em centavos", () => {
    const { products, totals } = (buildOrder as any)([{ id: "presente-carta-secreta", qty: 2 }], {}, "https://www.lacre.shop");
    expect(products[0]!.name).toContain("Carta Secreta Lacrê");
    expect(totals.products).toBe(Math.round(findKit("presente-carta-secreta")!.price * 100) * 2);
  });
});
