import { describe, expect, it } from "vitest";
// @ts-expect-error plain browser module without type declarations
import { buildOrder, normalizeCoupon, summarize } from "../../public/cart/cart-core.js";

const one = [{ id: "lacre-leite", qty: 1 }];

describe("cupons do funil de saída", () => {
  it("reconhece FICA10 e FICA15 (sem diferenciar maiúsculas)", () => {
    expect(normalizeCoupon("fica10")).toBe("FICA10");
    expect(normalizeCoupon("FICA15")).toBe("FICA15");
    expect(normalizeCoupon("FICA99")).toBeNull();
  });

  it("aplica 10% e 15% no Pix", () => {
    expect(summarize(one, { coupon: "FICA10", method: "pix" }).discount).toBeCloseTo(3.59, 2);
    expect(summarize(one, { coupon: "FICA15", method: "pix" }).discount).toBeCloseTo(5.38, 2);
  });

  it("não aplica no cartão", () => {
    expect(summarize(one, { coupon: "FICA15", method: "card" }).discount).toBe(0);
  });

  it("o servidor cobra o valor com desconto", () => {
    const order = buildOrder(one, { coupon: "FICA15", method: "pix" });
    expect(order.totals.total).toBe(3051);
  });
});
