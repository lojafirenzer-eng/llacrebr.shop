import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { MIMO_GUIAS, mimoParaRespostas } from "@/lib/quizz";
// @ts-expect-error plain browser module without type declarations
import { findKit, isSellableKit } from "../../public/cart/cart-core.js";

describe("guias /mimo ligados ao quiz", () => {
  it("escolhe o guia pela ocasião e pela preferência de açúcar", () => {
    expect(mimoParaRespostas("presentear", "tradicional").principal).toBe("presente");
    expect(mimoParaRespostas("compartilhar", "misto").principal).toBe("anfitria");
    expect(mimoParaRespostas("para-mim", "tradicional").principal).toBe("ritual-16h");
    expect(mimoParaRespostas("presentear", "zero").principal).toBe("sem-culpa");
    const r = mimoParaRespostas("presentear", "tradicional");
    expect(r.outros).toContain("encontro");
    expect(r.outros).not.toContain(r.principal);
    expect(Object.keys(MIMO_GUIAS)).toHaveLength(5);
  });

  it("toda página /mimo termina no quiz e só oferece kits que existem no carrinho", () => {
    const arquivos = readdirSync("src/site").filter((f) => f.startsWith("mimo-"));
    expect(arquivos).toHaveLength(5);
    for (const f of arquivos) {
      const html = readFileSync(`src/site/${f}`, "utf8");
      expect(html, `${f}: bloco final do quiz`).toMatch(/class="quiz-cta"[\s\S]*href="\/quizz"/);
      expect(html, f).not.toMatch(/class="buy-box"/);
      const ids = [...html.matchAll(/data-(?:add-)?kit="([^"]+)"/g)].map((m) => m[1]);
      for (const id of ids) expect(isSellableKit(findKit(id)), `${f}: ${id}`).toBe(true);
      expect(html, f).not.toMatch(/Trio Mais Pedido|Coleção Completa|Trio Carinho|1,25 kg/);
    }
  });
});
