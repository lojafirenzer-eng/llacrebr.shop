import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/vizzionpay-webhook")({
  server: {
    handlers: {
      POST: async () =>
        new Response(JSON.stringify({ error: "Gateway desativada. Somente LiberPay está ativa." }), {
          status: 410,
          headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
        }),
    },
  },
});
