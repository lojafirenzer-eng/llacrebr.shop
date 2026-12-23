import { beforeEach, describe, expect, it } from "vitest";
import {
  VIZZION_CHECK_EVERY_MS,
  VIZZION_FIRST_CHECK_MS,
  VIZZION_MAX_CHECKS,
  _resetVizzionStatusStore,
  markVizzionChecked,
  recordVizzionCreated,
  recordVizzionWebhook,
  vizzionNextStep,
} from "@/lib/vizzionpay-status";

const T0 = 1_000_000;
const hook = (id: string, status: string, token = "tok") => ({ event: "TRANSACTION_PAID", token, transaction: { id, status } });

describe("VizzionPay webhook-first status", () => {
  beforeEach(() => _resetVizzionStatusStore());

  it("does not query VizzionPay right away (avoids polling block)", () => {
    recordVizzionCreated("tx_1", "PENDING", T0);
    expect(vizzionNextStep("tx_1", T0 + 10_000)).toEqual({ answer: "PENDING" });
    expect(vizzionNextStep("tx_1", T0 + VIZZION_FIRST_CHECK_MS)).toEqual({ query: true });
  });

  it("paces fallback queries and caps them", () => {
    recordVizzionCreated("tx_2", "PENDING", T0);
    let now = T0 + VIZZION_FIRST_CHECK_MS;
    for (let i = 0; i < VIZZION_MAX_CHECKS; i++) {
      expect(vizzionNextStep("tx_2", now)).toEqual({ query: true });
      markVizzionChecked("tx_2", "PENDING", now);
      expect(vizzionNextStep("tx_2", now + 1_000)).toEqual({ answer: "PENDING" });
      now += VIZZION_CHECK_EVERY_MS;
    }
    expect(vizzionNextStep("tx_2", now + 10 * VIZZION_CHECK_EVERY_MS)).toEqual({ answer: "PENDING" });
  });

  it("a paid webhook triggers one confirming query, then answers from cache", () => {
    recordVizzionCreated("tx_3", "PENDING", T0);
    expect(recordVizzionWebhook(hook("tx_3", "COMPLETED"), "tok", T0 + 5_000)).toEqual({ ok: true, id: "tx_3", hint: "PAID" });
    expect(vizzionNextStep("tx_3", T0 + 6_000)).toEqual({ query: true });
    expect(markVizzionChecked("tx_3", "PAID", T0 + 6_000)).toBe("PAID");
    expect(vizzionNextStep("tx_3", T0 + 7_000)).toEqual({ answer: "PAID" });
  });

  it("never marks paid from the webhook alone", () => {
    recordVizzionWebhook(hook("tx_4", "COMPLETED"), undefined, T0);
    // Confirming query says it is still pending: the screen keeps waiting.
    expect(markVizzionChecked("tx_4", "PENDING", T0 + 1_000)).toBe("PENDING");
    expect(vizzionNextStep("tx_4", T0 + 2_000)).toEqual({ answer: "PENDING" });
  });

  it("refuses a wrong token and ignores unknown shapes", () => {
    expect(recordVizzionWebhook(hook("tx_5", "COMPLETED", "bad"), "tok", T0)).toEqual({ ok: false, reason: "token" });
    expect(recordVizzionWebhook({ event: "X" }, "tok", T0)).toEqual({ ok: false, reason: "shape" });
    expect(vizzionNextStep("tx_5", T0 + 1_000)).toEqual({ answer: "PENDING" });
  });
});
