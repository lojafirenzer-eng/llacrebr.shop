import { createFileRoute } from "@tanstack/react-router";
import { handlePaymentRouter } from "@/lib/payment-router";

const fallbackNotFound = () =>
  new Response(JSON.stringify({ error: "Rota indisponível." }), {
    status: 404,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export const Route = createFileRoute("/api/public/liberpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => (await handlePaymentRouter(request)) ?? fallbackNotFound(),
    },
  },
});
