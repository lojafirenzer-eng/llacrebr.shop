import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PANETONE_PRODUCTS } from "@/lib/cart";
import { CATALOGO_PANETONES, handleCatalogoPanetones, montarCatalogoPanetones } from "@/lib/catalogo-panetones";

const panetonesHtml = readFileSync("src/site/panetones.html", "utf8");

describe("feed programado do catálogo Panetones & Brinde (/api/public/catalogo-panetones.csv)", () => {
  const csv = montarCatalogoPanetones();
  const linhas = csv.trim().split("\n");

  it("tem cabeçalho com os campos obrigatórios e todos os 10 produtos da coleção", () => {
    expect(linhas[0]).toBe(
      "id,title,description,availability,condition,price,link,image_link,additional_image_link,brand,product_type",
    );
    expect(linhas).toHaveLength(1 + PANETONE_PRODUCTS.length);
    expect(CATALOGO_PANETONES).toHaveLength(10);
  });

  it("usa o preço do carrinho, link direto em /panetones#slug e capa exclusiva do feed", () => {
    for (const g of PANETONE_PRODUCTS) {
      const item = CATALOGO_PANETONES.find((c) => c.id === g.id)!;
      expect(item).toBeDefined();
      const l = linhas.find((x) => x.startsWith(g.id + ","))!;
      expect(l).toContain(`,${g.price.toFixed(2)} BRL,`);
      expect(l).toContain(",in stock,new,");
      expect(l).toContain(`https://www.lacre.shop/panetones#${item.slug}`);
      expect(l).toContain(`https://www.lacre.shop/lacre/panetones/feed/${item.capaFeed}`);
      expect(l).toContain(",Lacrê,");
    }
  });

  it("todas as capas principais do feed existem em public/ e não alteram a página /panetones", () => {
    expect(panetonesHtml).not.toContain("/lacre/panetones/feed/");
    for (const item of CATALOGO_PANETONES) {
      expect(existsSync(`public/lacre/panetones/feed/${item.capaFeed}`)).toBe(true);
      for (const extra of item.fotosAdicionais) {
        expect(existsSync(`public${extra}`)).toBe(true);
      }
    }
  });

  it("responde HTTP 200 com CSV UTF-8", async () => {
    const res = handleCatalogoPanetones();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    const body = await res.text();
    expect(body).toBe(csv);
  });
});
