import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { handleOrdersApiRouter } from "./lib/orders/router";
import { handlePaymentRouter } from "./lib/payment-router";
import { handleChatConversao } from "./lib/agente/chat";
import { handleAgenteAdmin } from "./lib/agente/admin-router";
import { handleCatalogoX } from "./lib/catalogo-x";
import { handleCatalogoNatal } from "./lib/catalogo-natal";
import { handleCatalogoAmor } from "./lib/catalogo-amor";
import { handleCatalogoPanetones } from "./lib/catalogo-panetones";
import { handleCatalogoMorangos } from "./lib/catalogo-morangos";
import { handleCatalogoPresentesX } from "./lib/catalogo-presentes-x";
import { handleCatalogoShopify } from "./lib/catalogo-shopify";
import { bindRuntimeEnv } from "./lib/recovery/edge-crypto";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      bindRuntimeEnv(env);
      if (request.method === "POST" && new URL(request.url).pathname === "/api/public/vizzionpay-webhook") {
        return new Response(JSON.stringify({ error: "Gateway desativada. Somente LiberPay está ativa." }), {
          status: 410,
          headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
        });
      }
      if ((request.method === "GET" || request.method === "HEAD") && new URL(request.url).pathname === "/api/public/catalogo-x.csv") {
        return handleCatalogoX();
      }
      if ((request.method === "GET" || request.method === "HEAD") && new URL(request.url).pathname === "/api/public/catalogo-natal.csv") {
        return handleCatalogoNatal();
      }
      if ((request.method === "GET" || request.method === "HEAD") && new URL(request.url).pathname === "/api/public/catalogo-amor.csv") {
        return handleCatalogoAmor();
      }
      if ((request.method === "GET" || request.method === "HEAD") && new URL(request.url).pathname === "/api/public/catalogo-panetones.csv") {
        return handleCatalogoPanetones();
      }
      if ((request.method === "GET" || request.method === "HEAD") && new URL(request.url).pathname === "/api/public/catalogo-morangos.csv") {
        return handleCatalogoMorangos();
      }
      if ((request.method === "GET" || request.method === "HEAD") && new URL(request.url).pathname === "/api/public/catalogo-presentes-x.csv") {
        return handleCatalogoPresentesX();
      }
      if ((request.method === "GET" || request.method === "HEAD") && new URL(request.url).pathname === "/api/public/catalogo-shopify.csv") {
        return handleCatalogoShopify();
      }
      if (request.method === "POST" && new URL(request.url).pathname === "/api/chat-conversao") {
        return await handleChatConversao(request);
      }
      const agenteAdmin = await handleAgenteAdmin(request);
      if (agenteAdmin) return agenteAdmin;
      const paymentResponse = await handlePaymentRouter(request);
      if (paymentResponse) return paymentResponse;
      const ordersResponse = await handleOrdersApiRouter(request);
      if (ordersResponse) return ordersResponse;
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
