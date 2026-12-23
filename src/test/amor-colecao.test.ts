import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AMOR_PRODUCTS, addItem, consolidatePacks, findKit, isSellableKit, summarize } from "@/lib/cart";
// @ts-expect-error módulo JS puro compartilhado com o servidor de pagamento
import { buildOrder } from "../../public/cart/cart-core.js";

const html = readFileSync("src/site/amor.html", "utf8");
const brl = (n: number) => n.toFixed(2).replace(".", ",");

describe("Coleção Amor & Pistache Lacrê (/amor)", () => {
  it("tem as 7 peças da coleção à venda no carrinho", () => {
    expect(AMOR_PRODUCTS).toHaveLength(7);
    for (const g of AMOR_PRODUCTS) expect(isSellableKit(g.id)).toBe(true);
  });

  it("cada peça do seletor e dos cartões corresponde ao carrinho com preço e parcela de 5x exatos", () => {
    const choiceIds = [...html.matchAll(/data-am-choice="([^"]+)"/g)].map((m) => m[1]!);
    const buyIds = [...html.matchAll(/data-am-buy="([^"]+)"/g)].map((m) => m[1]!);

    expect(new Set(choiceIds)).toEqual(new Set(AMOR_PRODUCTS.map((g) => g.id)));
    expect(new Set(buyIds)).toEqual(new Set(AMOR_PRODUCTS.map((g) => g.id)));

    for (const g of AMOR_PRODUCTS) {
      const parcela = summarize([{ id: g.id, qty: 1 }], { method: "card" }).installment;
      expect(html).toContain(`R$&nbsp;${brl(g.price)}`);
      expect(html).toContain(`R$&nbsp;${brl(parcela)}`);
    }
  });

  it("todas as fotos 4K em /lacre/amor/img/ usadas na página e no carrinho existem em public/", () => {
    expect(html).not.toContain("/assets/aistudio/");
    expect(html).not.toContain("/lacre/amor/feed/");
    const paths = new Set([
      ...[...html.matchAll(/\/lacre\/amor\/img\/[A-Za-z0-9._-]+/g)].map((m) => m[0]),
      ...AMOR_PRODUCTS.map((g) => g.image),
    ]);
    expect(paths.size).toBeGreaterThanOrEqual(16);
    for (const p of paths) {
      expect(existsSync(`public${p}`), `Arquivo ausente: public${p}`).toBe(true);
    }
  });

  it("peças da Coleção Amor & Pistache não se fundem em kits de morango ao misturar no carrinho", () => {
    let items = addItem([], "amor-coracao-pistache", 1);
    items = addItem(items, "lacre-rubi", 1);
    expect(consolidatePacks(items)).toEqual(items);
  });

  it("o pedido da Dupla Noite Inesquecível gera nomes e centavos corretos", () => {
    const { products, totals } = (buildOrder as any)(
      [
        { id: "amor-coracao-pistache", qty: 1 },
        { id: "amor-brinde-chandon", qty: 1 },
      ],
      {},
      "https://www.lacre.shop",
    );
    expect(products).toHaveLength(2);
    expect(products[0]!.name).toContain("Coração Lapidado Pistache & Amor");
    expect(products[1]!.name).toContain("Cofre Brinde Chandon & Pistache");
    const expected =
      Math.round(findKit("amor-coracao-pistache")!.price * 100) +
      Math.round(findKit("amor-brinde-chandon")!.price * 100);
    expect(totals.products).toBe(expected);
    expect(totals.products).toBe(16480);
  });
});
