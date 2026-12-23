import { afterEach, describe, expect, it, vi } from "vitest";
import { ORDER_EMAIL_FROM, orderEmailHtml, sendOrderEmail, type OrderEmail } from "@/lib/order-email";

const order: OrderEmail = {
  to: "cliente@example.com",
  name: "Ana <b>Souza</b>",
  code: "PS10ZD1ZWS",
  transactionId: "tx_123",
  amount: 35.89,
  items: [{ name: "Lacrê Ao Leite", quantity: 1, price: 35.89 }],
  method: "pix",
};

describe("order e-mail", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("shows the order and escapes customer text", () => {
    const html = orderEmailHtml(order);
    expect(html).toContain("PS10ZD1ZWS");
    expect(html).toContain("Lacrê Ao Leite");
    expect(html).toContain("/rastreio");
    expect(html).toContain("Ana");
    expect(html).not.toContain("<b>Souza</b>");
  });

  it("sends nothing without RESEND_API_KEY", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await sendOrderEmail(order);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends once per transaction from vendas@lacrebr.shop", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await sendOrderEmail(order);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    const headers = init.headers as Record<string, string>;
    expect(headers["idempotency-key"]).toBe("order-tx_123");
    const body = JSON.parse(String(init.body));
    expect(body.from).toBe(ORDER_EMAIL_FROM);
    expect(body.from).toContain("vendas@lacrebr.shop");
    expect(body.to).toEqual(["cliente@example.com"]);
  });

  it("never throws when Resend fails", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    await expect(sendOrderEmail(order)).resolves.toBeUndefined();
  });
});
