import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PANETONE_PRODUCTS, addItem, consolidatePacks, findKit, isSellableKit, summarize } from "@/lib/cart";
// @ts-expect-error módulo JS puro compartilhado com o servidor de pagamento
import { buildOrder } from "../../public/cart/cart-core.js";

const html = readFileSync("src/site/panetones.html", "utf8");
const brl = (n: number) => n.toFixed(2).replace(".", ",");

describe("Coleção Panetones & Brinde Lacrê (/panetones)", () => {
  it("tem as 10 peças da coleção à venda no carrinho", () => {
    expect(PANETONE_PRODUCTS).toHaveLength(10);
    for (const g of PANETONE_PRODUCTS) expect(isSellableKit(g.id)).toBe(true);
  });

  it("cada peça do seletor e dos botões de compra corresponde ao carrinho com preço e parcela de 5x exatos", () => {
    const choiceIds = [...html.matchAll(/data-pn-choice="([^"]+)"/g)].map((m) => m[1]!);
    const buyIds = [...html.matchAll(/data-pn-buy="([^"]+)"/g)].map((m) => m[1]!);

    expect(new Set(choiceIds)).toEqual(new Set(PANETONE_PRODUCTS.map((g) => g.id)));
    expect(new Set(buyIds)).toEqual(new Set(PANETONE_PRODUCTS.map((g) => g.id)));

    for (const g of PANETONE_PRODUCTS) {
      const parcela = summarize([{ id: g.id, qty: 1 }], { method: "card" }).installment;
      expect(html).toContain(`R$&nbsp;${brl(g.price)}`);
      expect(html).toContain(`R$&nbsp;${brl(parcela)}`);
    }
  });

  it("todas as 10 fotos em /assets/aistudio/ usadas na página e no carrinho existem em public/", () => {
    const paths = new Set([
      ...[...html.matchAll(/\/assets\/aistudio\/[A-Za-z0-9._-]+/g)].map((m) => m[0]),
      ...PANETONE_PRODUCTS.map((g) => g.image),
    ]);
    expect(paths.size).toBe(10);
    for (const p of paths) {
      expect(existsSync(`public${p}`), `Arquivo ausente: public${p}`).toBe(true);
    }
  });

  it("peças da Coleção Panetones & Brinde não se fundem em kits de morango ao misturar no carrinho", () => {
    let items = addItem([], "panetone-cofre-chandon", 1);
    items = addItem(items, "lacre-rubi", 1);
    expect(consolidatePacks(items)).toEqual(items);
  });

  it("o pedido da Dupla Ceia Inesquecível gera nomes e centavos corretos", () => {
    const { products, totals } = (buildOrder as any)(
      [
        { id: "panetone-cofre-chandon", qty: 1 },
        { id: "panetone-lata-pistache", qty: 1 },
      ],
      {},
      "https://www.lacre.shop",
    );
    expect(products).toHaveLength(2);
    expect(products[0]!.name).toContain("Cofre Branco Chandon Rosé & Brigadeiros");
    expect(products[1]!.name).toContain("Panetone Trufado Pistache na Lata");
    const expected =
      Math.round(findKit("panetone-cofre-chandon")!.price * 100) +
      Math.round(findKit("panetone-lata-pistache")!.price * 100);
    expect(totals.products).toBe(expected);
    expect(totals.products).toBe(16480);
  });
});
