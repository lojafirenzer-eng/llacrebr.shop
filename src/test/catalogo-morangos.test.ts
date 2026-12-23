import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CATALOGO_MORANGOS, handleCatalogoMorangos, montarCatalogoMorangos } from "@/lib/catalogo-morangos";

describe("feed programado do catálogo Morangos Crocantes (/api/public/catalogo-morangos.csv)", () => {
  it("gera CSV com 18 variantes exclusivas e 1 imagem principal distinta por produto", () => {
    const csv = montarCatalogoMorangos();
    const linhas = csv.trim().split("\n");
    expect(linhas[0]).toBe(
      "id,title,description,availability,condition,price,link,image_link,additional_image_link,brand,product_type,item_group_id",
    );
    expect(linhas).toHaveLength(19); // cabeçalho + 18 produtos
    expect(CATALOGO_MORANGOS).toHaveLength(18);

    const ids = new Set(CATALOGO_MORANGOS.map((item) => item.id));
    const capas = new Set(CATALOGO_MORANGOS.map((item) => item.capaFeed));
    expect(ids.size).toBe(18);
    expect(capas.size).toBe(18);

    for (const item of CATALOGO_MORANGOS) {
      const fullPath = path.join(process.cwd(), "public", "assets", "aistudio", item.capaFeed);
      expect(fs.existsSync(fullPath)).toBe(true);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(0);
      expect(csv).toContain(`https://lacrebr.shop/assets/aistudio/${item.capaFeed}`);
    }
  });

  it("responde com content-type text/csv e preços em BRL", async () => {
    const res = handleCatalogoMorangos();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    const body = await res.text();
    expect(body).toContain("35.89 BRL");
    expect(body).toContain("68.19 BRL");
    expect(body).toContain("96.90 BRL");
    expect(body).toContain(",Lacrê,");
  });
});
