import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NATAL_PRODUCTS, addItem, consolidatePacks, findKit, isSellableKit, summarize } from "@/lib/cart";
// @ts-expect-error módulo JS puro compartilhado com o servidor de pagamento
import { buildOrder } from "../../public/cart/cart-core.js";

const html = readFileSync("src/site/natal.html", "utf8");
const brl = (n: number) => n.toFixed(2).replace(".", ",");

describe("Coleção Natal Lacrê (/natal)", () => {
  it("tem as 7 peças natalinas à venda no carrinho", () => {
    expect(NATAL_PRODUCTS).toHaveLength(7);
    for (const g of NATAL_PRODUCTS) expect(isSellableKit(g.id)).toBe(true);
  });

  it("cada peça do seletor e dos cartões corresponde ao carrinho com preço e parcela de 5x exatos", () => {
    const choiceIds = [...html.matchAll(/data-nt-choice="([^"]+)"/g)].map((m) => m[1]!);
    const buyIds = [...html.matchAll(/data-nt-buy="([^"]+)"/g)].map((m) => m[1]!);

    expect(new Set(choiceIds)).toEqual(new Set(NATAL_PRODUCTS.map((g) => g.id)));
    expect(new Set(buyIds)).toEqual(new Set(NATAL_PRODUCTS.map((g) => g.id)));

    for (const g of NATAL_PRODUCTS) {
      const parcela = summarize([{ id: g.id, qty: 1 }], { method: "card" }).installment;
      expect(html).toContain(`R$&nbsp;${brl(g.price)}`);
      expect(html).toContain(`R$&nbsp;${brl(parcela)}`);
    }
  });

  it("todas as fotos 4K em /lacre/natal/img/ usadas na página e no carrinho existem em public/", () => {
    expect(html).not.toContain("/assets/aistudio/");
    const paths = new Set([
      ...[...html.matchAll(/\/lacre\/natal\/img\/[A-Za-z0-9._-]+/g)].map((m) => m[0]),
      ...NATAL_PRODUCTS.map((g) => g.image),
    ]);
    expect(paths.size).toBeGreaterThanOrEqual(15);
    for (const p of paths) {
      expect(existsSync(`public${p}`), `Arquivo ausente: public${p}`).toBe(true);
    }
  });

  it("peças de Natal não se fundem em kits de morango ao misturar no carrinho", () => {
    let items = addItem([], "natal-grande-cofre", 1);
    items = addItem(items, "lacre-rubi", 1);
    expect(consolidatePacks(items)).toEqual(items);
  });

  it("o pedido da Dupla da Ceia gera nomes e centavos corretos", () => {
    const { products, totals } = (buildOrder as any)(
      [
        { id: "natal-grande-cofre", qty: 1 },
        { id: "natal-cesta-luz", qty: 1 },
      ],
      {},
      "https://www.lacre.shop",
    );
    expect(products).toHaveLength(2);
    expect(products[0]!.name).toContain("Grande Cofre de Natal Lacrê");
    expect(products[1]!.name).toContain("Cesta Luz de Natal");
    const expected =
      Math.round(findKit("natal-grande-cofre")!.price * 100) +
      Math.round(findKit("natal-cesta-luz")!.price * 100);
    expect(totals.products).toBe(expected);
    expect(totals.products).toBe(15980);
  });
});
