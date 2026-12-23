import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AMOR_PRODUCTS } from "@/lib/cart";
import { CATALOGO_AMOR, handleCatalogoAmor, montarCatalogoAmor } from "@/lib/catalogo-amor";

const amorHtml = readFileSync("src/site/amor.html", "utf8");

describe("feed programado do catálogo Amor & Pistache (/api/public/catalogo-amor.csv)", () => {
  const csv = montarCatalogoAmor();
  const linhas = csv.trim().split("\n");

  it("tem cabeçalho com os campos obrigatórios e todos os 7 produtos da coleção", () => {
    expect(linhas[0]).toBe(
      "id,title,description,availability,condition,price,link,image_link,additional_image_link,brand,product_type",
    );
    expect(linhas).toHaveLength(1 + AMOR_PRODUCTS.length);
    expect(CATALOGO_AMOR).toHaveLength(7);
  });

  it("usa o preço do carrinho, link direto em /amor#slug e capa exclusiva do feed", () => {
    for (const g of AMOR_PRODUCTS) {
      const item = CATALOGO_AMOR.find((c) => c.id === g.id)!;
      expect(item).toBeDefined();
      const l = linhas.find((x) => x.startsWith(g.id + ","))!;
      expect(l).toContain(`,${g.price.toFixed(2)} BRL,`);
      expect(l).toContain(",in stock,new,");
      expect(l).toContain(`https://www.lacre.shop/amor#${item.slug}`);
      expect(l).toContain(`https://www.lacre.shop/lacre/amor/feed/${item.capaFeed}`);
      expect(l).toContain(",Lacrê,");
    }
  });

  it("as 7 artes principais do feed existem em public/ e não alteram a página /amor", () => {
    expect(amorHtml).not.toContain("/lacre/amor/feed/");
    for (const item of CATALOGO_AMOR) {
      expect(existsSync(`public/lacre/amor/feed/${item.capaFeed}`)).toBe(true);
      for (const extra of item.fotosAdicionais) {
        expect(existsSync(`public/lacre/amor/img/${extra}`)).toBe(true);
      }
    }
  });

  it("responde HTTP 200 com CSV UTF-8", async () => {
    const res = handleCatalogoAmor();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    const body = await res.text();
    expect(body).toBe(csv);
  });
});
