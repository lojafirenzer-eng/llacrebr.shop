import { describe, expect, it } from "vitest";
import { MIMO_GUIAS, MOMENTO_OPTIONS, momentoKit } from "@/lib/quizz";
import { isSellableKit, findKit } from "@/lib/cart";

describe("/quizz-mimo", () => {
  it("tem os 5 momentos, cada um com seu guia", () => {
    expect(MOMENTO_OPTIONS.map((o) => o.value)).toEqual(["anfitria", "encontro", "presente", "sem-culpa", "ritual-16h"]);
    for (const o of MOMENTO_OPTIONS) expect(MIMO_GUIAS[o.value].href).toBe(`/mimo/${o.value}`);
  });
  it("todo momento recomenda um kit à venda de 3 pacotes com foto real", () => {
    for (const o of MOMENTO_OPTIONS) {
      for (const sugar of ["tradicional", "zero", "misto", null] as const) {
        const k = momentoKit(o.value, sugar);
        expect(isSellableKit(k.id)).toBe(true);
        expect(findKit(k.id)?.price).toBe(96.9);
        expect(k.pacotes).toHaveLength(3);
        for (const p of k.pacotes) expect(p.foto).toMatch(/^\/lacre\/embalagens\/.+\.webp/);
      }
    }
  });
  it("quem escolhe Zero Açúcar & Vegano recebe o trio com os Zero", () => {
    expect(momentoKit("encontro", "zero").id).toBe("kit-trio-zero");
    expect(momentoKit("presente", "tradicional").id).toBe("kit-presente");
  });
});
