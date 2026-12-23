import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NATAL_PRODUCTS } from "@/lib/cart";
import { CATALOGO_NATAL, handleCatalogoNatal, montarCatalogoNatal } from "@/lib/catalogo-natal";

const natalHtml = readFileSync("src/site/natal.html", "utf8");

describe("feed programado do catálogo de Natal (/api/public/catalogo-natal.csv)", () => {
  const csv = montarCatalogoNatal();
  const linhas = csv.trim().split("\n");

  it("tem cabeçalho com os campos obrigatórios e todos os 7 produtos de Natal", () => {
    expect(linhas[0]).toBe(
      "id,title,description,availability,condition,price,link,image_link,additional_image_link,brand,product_type",
    );
    expect(linhas).toHaveLength(1 + NATAL_PRODUCTS.length);
    expect(CATALOGO_NATAL).toHaveLength(7);
  });

  it("usa o preço do carrinho, link direto em /natal#slug e capa exclusiva do feed", () => {
    for (const g of NATAL_PRODUCTS) {
      const item = CATALOGO_NATAL.find((c) => c.id === g.id)!;
      expect(item).toBeDefined();
      const l = linhas.find((x) => x.startsWith(g.id + ","))!;
      expect(l).toContain(`,${g.price.toFixed(2)} BRL,`);
      expect(l).toContain(",in stock,new,");
      expect(l).toContain(`https://www.lacre.shop/natal#${item.slug}`);
      expect(l).toContain(`https://www.lacre.shop/lacre/natal/feed/${item.capaFeed}`);
      expect(l).toContain(",Lacrê,");
    }
  });

  it("as 7 artes principais do feed existem em public/ e não alteram a página /natal", () => {
    expect(natalHtml).not.toContain("/lacre/natal/feed/");
    for (const item of CATALOGO_NATAL) {
      expect(existsSync(`public/lacre/natal/feed/${item.capaFeed}`)).toBe(true);
      for (const extra of item.fotosAdicionais) {
        expect(existsSync(`public/lacre/natal/img/${extra}`)).toBe(true);
      }
    }
  });

  it("responde HTTP 200 com CSV UTF-8", async () => {
    const res = handleCatalogoNatal();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    const body = await res.text();
    expect(body).toBe(csv);
  });
});
