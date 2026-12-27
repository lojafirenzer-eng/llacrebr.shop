import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findKit } from "@/lib/cart";
import {
  CATALOGO_PRESENTES_X,
  handleCatalogoPresentesX,
  montarCatalogoPresentesX,
} from "@/lib/catalogo-presentes-x";

describe("feed programado do catálogo Coleção Presentes — Noite Real (/api/public/catalogo-presentes-x.csv)", () => {
  it("gera CSV com 15 produtos distintos usando todas as 15 imagens enviadas", () => {
    const csv = montarCatalogoPresentesX();
    const linhas = csv.trim().split("\n");
    expect(linhas[0]).toBe(
      "id,title,description,availability,condition,price,link,image_link,additional_image_link,brand,product_type,item_group_id",
    );
    expect(linhas).toHaveLength(16); // cabeçalho + 15 produtos
    expect(CATALOGO_PRESENTES_X).toHaveLength(15);

    const ids = new Set(CATALOGO_PRESENTES_X.map((item) => item.id));
    const capas = new Set(CATALOGO_PRESENTES_X.map((item) => item.capaFeed));
    expect(ids.size).toBe(15);
    expect(capas.size).toBe(15);

    const kit = findKit("presente-noite-real")!;
    for (const item of CATALOGO_PRESENTES_X) {
      const fullPath = path.join(process.cwd(), "public", "assets", "aistudio", item.capaFeed);
      expect(fs.existsSync(fullPath)).toBe(true);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(0);
      expect(csv).toContain(`https://lacrebr.shop/assets/aistudio/${item.capaFeed}`);
      expect(csv).toContain("https://lacrebr.shop/colecao-presentes#noite-real");
      expect(csv).toContain(`${kit.price.toFixed(2)} BRL`);
    }
  });

  it("responde com content-type text/csv e preço correto em BRL", async () => {
    const res = handleCatalogoPresentesX();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    const body = await res.text();
    expect(body).toContain("53.39 BRL");
    expect(body).toContain(",in stock,new,");
    expect(body).toContain(",Lacrê,");
    expect(body).toContain(",lacre-presentes-noite-real");
  });

  it("pré-seleciona noite-real na página /colecao-presentes", () => {
    const html = fs.readFileSync(path.join(process.cwd(), "src", "site", "colecao-presentes.html"), "utf8");
    const js = fs.readFileSync(path.join(process.cwd(), "public", "lacre", "presentes", "colecao.js"), "utf8");
    expect(html).toContain('class="flavor is-selected" aria-checked="true" data-cp-caixa="presente-noite-real"');
    expect(html).toContain('<h1 class="buy__title" id="titulo-produto" data-cp-nome>Noite Real</h1>');
    expect(html).toContain('data-cp-preco>R$ 53,39</span>');
    expect(js).toContain('var DEFAULT_ID = "presente-noite-real"');
  });
});
