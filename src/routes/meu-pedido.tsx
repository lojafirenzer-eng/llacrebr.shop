import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Package,
  Search,
  Truck,
} from "lucide-react";
import { StoreChrome } from "@/components/store/StoreChrome";
import { formatBRL } from "@/lib/cart";
import { readLastOrder } from "@/lib/last-order";
import { storePageHead } from "@/lib/store-page-head";
import type { ComputedTrackingView } from "@/lib/orders/tracking";

export const Route = createFileRoute("/meu-pedido")({
  head: () => storePageHead("meu-pedido"),
  component: MeuPedidoPage,
});

interface PublicOrderSummary {
  orderCode: string;
  trackingCode: string;
  isRealTrackingCode: boolean;
  carrier: string;
  deliveryEstimate: string;
  paymentStatus: string;
  amount: number;
  items?: Array<{ name: string; quantity: number; price: number }>;
  paidAt: string | null;
  paidAtFormatted: string | null;
  customerName: string;
  customerEmail: string;
  tracking: ComputedTrackingView;
}

function statusPillClasses(statusEnvio: string): string {
  if (statusEnvio === "Entregue") {
    return "border-[#C9A86A]/25 bg-[#C9A86A]/16 text-[#C9A86A]";
  }
  if (statusEnvio === "Saiu para entrega") {
    return "border-[#1B3B2B]/15 bg-[#1B3B2B]/[0.05] text-[#1B3B2B]";
  }
  if (statusEnvio === "Aguardando postagem" || statusEnvio === "Pagamento confirmado") {
    return "border-[#C9A86A]/25 bg-[#1B3B2B]/[0.04] text-[#C9A86A]";
  }
  return "border-[#1B3B2B]/12 bg-[#1B3B2B]/[0.04] text-[#1B3B2B]";
}

function MeuPedidoPage() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [orders, setOrders] = useState<PublicOrderSummary[]>([]);
  const [recentCode, setRecentCode] = useState<string | null>(null);

  const searchOrder = useCallback(async (raw: string, updateUrl = true) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setError("Informe o código do pedido (ex.: CRCTXEHJ9R) ou o e-mail usado na compra.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const param = trimmed.includes("@")
        ? `email=${encodeURIComponent(trimmed)}`
        : `codigo=${encodeURIComponent(trimmed)}`;
      const res = await fetch(`/api/rastreio?${param}`);
      const data = (await res.json().catch(() => ({}))) as {
        found?: boolean;
        error?: string;
        orders?: PublicOrderSummary[];
        order?: PublicOrderSummary;
      };
      if (!res.ok || !data.found) {
        setOrders([]);
        setError(data.error || "Pedido não encontrado. Verifique o código ou e-mail informado.");
        return;
      }
      const list = data.orders?.length ? data.orders : data.order ? [data.order] : [];
      setOrders(list);
      if (updateUrl && typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.delete("codigo");
        url.searchParams.delete("email");
        url.searchParams.set(trimmed.includes("@") ? "email" : "codigo", trimmed);
        window.history.replaceState({}, "", url.toString());
      }
    } catch {
      setError("Não foi possível consultar seu pedido agora. Tente novamente em instantes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const last = readLastOrder();
    if (last?.code) setRecentCode(last.code);
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const initial = params.get("codigo") || params.get("email") || params.get("q") || "";
    if (initial.trim()) {
      setQuery(initial.trim());
      void searchOrder(initial.trim(), false);
    }
  }, [searchOrder]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void searchOrder(query, true);
  }

  return (
    <StoreChrome activeNav="meu-pedido">
      <section className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 md:py-14">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#C9A86A]">
            Central do Cliente Lacrê
          </p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1B3B2B] sm:text-4xl">
            Meu Pedido
          </h1>
          <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-[#1B3B2B]/70 sm:text-base">
            Consulte a confirmação do pagamento, o status atual do despacho, os itens comprados e abra o
            rastreamento completo da entrega.
          </p>
        </div>

        {/* Formulário de busca */}
        <form
          onSubmit={handleSubmit}
          className="mt-7 rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-5 shadow-[0_8px_24px_rgba(27, 59, 43, 0.06)] sm:p-6"
        >
          <label
            htmlFor="meu-pedido-search"
            className="block text-xs font-bold uppercase tracking-[0.08em] text-[#1B3B2B]/60"
          >
            Código do pedido ou e-mail da compra
          </label>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#1B3B2B]/60"
                aria-hidden="true"
              />
              <input
                id="meu-pedido-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ex.: CRCTXEHJ9R ou seu@email.com"
                className="h-12 w-full rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] pl-10 pr-4 text-[15px] text-[#1B3B2B] placeholder:text-[#1B3B2B]/45 focus:border-[#C9A86A] focus:outline-none focus:ring-3 focus:ring-[#C9A86A]/15"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B3B2B] px-6 py-3 text-sm font-bold text-[#FBF9F5] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 disabled:opacity-60 sm:w-auto sm:shrink-0"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Buscando...
                </>
              ) : (
                "Buscar pedido"
              )}
            </button>
          </div>

          {recentCode && orders.length === 0 ? (
            <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-[#1B3B2B]/60">
              <span>Pedido recente neste aparelho:</span>
              <button
                type="button"
                onClick={() => {
                  setQuery(recentCode);
                  void searchOrder(recentCode, true);
                }}
                className="rounded-lg bg-[#1B3B2B]/[0.04] px-2.5 py-1 font-bold text-[#C9A86A] hover:bg-[#C9A86A]/16"
              >
                {recentCode}
              </button>
            </div>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-[#C9A86A]/25 bg-[#1B3B2B]/[0.04] px-4 py-3 text-sm font-medium text-[#C9A86A]"
            >
              {error}
            </p>
          ) : null}
        </form>

        {/* Resultado(s) do pedido */}
        {orders.length > 0 ? (
          <div className="mt-6 space-y-5">
            {orders.map((order) => (
              <article
                key={order.orderCode}
                className="overflow-hidden rounded-2xl border border-[#1B3B2B]/12 bg-[#FBF9F5] shadow-[0_8px_24px_rgba(27, 59, 43, 0.06)]"
              >
                {/* Cabeçalho do pedido */}
                <div className="flex flex-col gap-3 border-b border-[#1B3B2B]/12 bg-[#FBF9F5] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#1B3B2B]/60">
                      Número do pedido
                    </p>
                    <p className="mt-0.5 font-mono text-xl font-extrabold tracking-wide text-[#1B3B2B]">
                      {order.orderCode}
                    </p>
                  </div>
                  <span
                    className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold ${statusPillClasses(
                      order.tracking.statusEnvio,
                    )}`}
                  >
                    <Package className="size-3.5" aria-hidden="true" />
                    {order.tracking.statusEnvio}
                  </span>
                </div>

                {/* Confirmação de pagamento + código de rastreio */}
                <div className="grid grid-cols-1 gap-4 px-5 py-5 sm:grid-cols-2 sm:px-6">
                  <div className="rounded-xl border border-[#C9A86A]/25 bg-[#C9A86A]/16 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.06em] text-[#C9A86A]">
                      <CheckCircle2 className="size-4" aria-hidden="true" />
                      Pagamento confirmado
                    </div>
                    <p className="mt-1.5 text-sm font-extrabold tabular-nums text-[#1B3B2B]">
                      {order.paidAtFormatted || "Confirmado"}
                    </p>
                    <p className="mt-0.5 text-xs text-[#1B3B2B]/70">
                      Horário de Brasília · {order.paymentStatus}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] p-4">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.06em] text-[#1B3B2B]/60">
                      <Truck className="size-4 text-[#C9A86A]" aria-hidden="true" />
                      Rastreamento ({order.carrier})
                    </div>
                    <p className="mt-1.5 break-all font-mono text-base font-extrabold tracking-wider text-[#1B3B2B]">
                      {order.trackingCode}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-[#1B3B2B]/70">
                      <Clock className="size-3.5" aria-hidden="true" />
                      Previsão: {order.deliveryEstimate}
                    </p>
                  </div>
                </div>

                {/* Resumo do pedido */}
                <div className="border-t border-[#1B3B2B]/12 px-5 py-4 sm:px-6">
                  <h2 className="text-xs font-bold uppercase tracking-[0.09em] text-[#1B3B2B]/60">
                    Resumo do pedido
                  </h2>
                  {order.items && order.items.length > 0 ? (
                    <ul className="mt-3 divide-y divide-[#1B3B2B]/12 text-sm">
                      {order.items.map((item, idx) => (
                        <li key={`${item.name}-${idx}`} className="flex items-center justify-between gap-4 py-2">
                          <span className="font-medium text-[#1B3B2B]">
                            {item.name}{" "}
                            <span className="text-[#1B3B2B]/60">× {item.quantity}</span>
                          </span>
                          <span className="shrink-0 font-bold tabular-nums text-[#1B3B2B]">
                            {formatBRL(item.price * item.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-[#1B3B2B]/70">
                      Pedido oficial Lacrê confirmado para <strong>{order.customerName}</strong>.
                    </p>
                  )}

                  <div className="mt-3 flex items-center justify-between border-t border-[#1B3B2B]/12 pt-3">
                    <span className="text-sm font-bold text-[#1B3B2B]">Total pago</span>
                    <span className="text-lg font-extrabold tabular-nums text-[#C9A86A]">
                      {formatBRL(order.amount)}
                    </span>
                  </div>
                </div>

                {/* Botão direto para /rastreio */}
                <div className="flex flex-col items-stretch justify-between gap-3 border-t border-[#1B3B2B]/12 bg-[#FBF9F5]/60 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                  <p className="text-xs text-[#1B3B2B]/70">
                    Última etapa:{" "}
                    <strong className="text-[#1B3B2B]">
                      {order.tracking.events[0]?.title || order.tracking.statusEnvio}
                    </strong>
                  </p>
                  <a
                    href={`/rastreio?codigo=${encodeURIComponent(order.trackingCode)}`}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B3B2B] px-5 py-3 text-sm font-bold text-[#FBF9F5] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 sm:w-auto"
                  >
                    Acompanhar rastreamento
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </StoreChrome>
  );
}
