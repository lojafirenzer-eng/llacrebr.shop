import { describe, expect, it } from "vitest";
import { GIFT_PRODUCTS } from "@/lib/cart";
import { montarCatalogoX } from "@/lib/catalogo-x";

describe("feed do catálogo do X", () => {
  const csv = montarCatalogoX();
  const linhas = csv.trim().split("\n");
  it("tem cabeçalho com os campos obrigatórios e as 8 peças", () => {
    expect(linhas[0]).toBe("id,title,description,availability,condition,price,link,image_link,additional_image_link,brand,product_type");
    expect(linhas).toHaveLength(1 + GIFT_PRODUCTS.length);
  });
  it("usa o preço do carrinho no formato do X", () => {
    for (const g of GIFT_PRODUCTS) {
      const l = linhas.find((x) => x.startsWith(g.id + ","))!;
      expect(l).toContain(`,${g.price.toFixed(2)} BRL,`);
      expect(l).toContain(",in stock,new,");
      expect(l).toContain("https://www.lacre.shop/colecao-presentes#");
      expect(l).toContain(",Lacrê,");
    }
  });
});
