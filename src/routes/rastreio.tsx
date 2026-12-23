import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  Home,
  Loader2,
  Package,
  Search,
  Truck,
} from "lucide-react";
import { storePageHead } from "@/lib/store-page-head";
import { readLastOrder } from "@/lib/last-order";
import type { ComputedTrackingView } from "@/lib/orders/tracking";

export const Route = createFileRoute("/rastreio")({
  head: () => storePageHead("rastreio"),
  component: RastreioPage,
});

interface PublicTrackedOrder {
  orderCode: string;
  trackingCode: string;
  isRealTrackingCode: boolean;
  carrier: string;
  deliveryEstimate: string;
  paymentStatus: string;
  amount: number;
  paidAt: string | null;
  paidAtFormatted: string | null;
  customerName: string;
  customerEmail: string;
  tracking: ComputedTrackingView;
}

const STEPPER_STEPS = [
  { key: "confirmado", label: "Confirmado", icon: Check },
  { key: "embalado", label: "Embalado", icon: Package },
  { key: "transito", label: "Em Trânsito", icon: Truck },
  { key: "entregue", label: "Entregue", icon: Home },
] as const;

function badgeClasses(statusEnvio: string): string {
  if (statusEnvio === "Entregue") {
    return "bg-[#C9A86A]/16 text-[#C9A86A] border-[#C9A86A]/25";
  }
  if (statusEnvio === "Saiu para entrega") {
    return "bg-[#1B3B2B]/[0.05] text-[#1B3B2B] border-[#1B3B2B]/15";
  }
  return "bg-[#1B3B2B]/[0.04] text-[#C9A86A] border-[#C9A86A]/25";
}

function RastreioPage() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [orders, setOrders] = useState<PublicTrackedOrder[]>([]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [recentOrderCode, setRecentOrderCode] = useState<string | null>(null);

  const lookup = useCallback(async (rawInput: string, pushUrl = true) => {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      setError("Digite seu código de rastreio, número do pedido ou e-mail.");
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
        orders?: PublicTrackedOrder[];
        order?: PublicTrackedOrder;
      };
      if (!res.ok || !data.found) {
        setOrders([]);
        setError(data.error || "Não encontramos nenhum pedido com esse código.");
        return;
      }
      const list = data.orders?.length ? data.orders : data.order ? [data.order] : [];
      setOrders(list);
      setSelectedIdx(0);
      if (pushUrl && typeof window !== "undefined" && list[0]) {
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.set("codigo", list[0].trackingCode);
        window.history.replaceState({}, "", nextUrl.toString());
      }
    } catch {
      setError("Não foi possível consultar o rastreio agora. Tente novamente em instantes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const last = readLastOrder();
    if (last?.code) {
      setRecentOrderCode(last.code);
    }
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const initial = params.get("codigo") || params.get("email") || params.get("q") || "";
    if (initial.trim()) {
      setQuery(initial.trim());
      void lookup(initial.trim(), false);
    }
  }, [lookup]);

  const activeOrder = orders[selectedIdx] ?? null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void lookup(query, true);
  }

  function handleReset() {
    setOrders([]);
    setSelectedIdx(0);
    setError("");
    setQuery("");
    if (typeof window !== "undefined") {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.delete("codigo");
      nextUrl.searchParams.delete("email");
      window.history.replaceState({}, "", nextUrl.toString());
    }
  }

  function handleCopyCode(code: string) {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    void navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-[#C9A86A] via-[#C9A86A] to-[#C9A86A] px-4 py-8 text-[#1B3B2B] sm:py-12">
      {/* Marca Lacrê no topo sobre o fundo colorido (estrutura visual Patch Sleep) */}
      <a
        href="/"
        aria-label="Lacrê — página inicial"
        className="mb-6 inline-flex items-center justify-center transition-opacity hover:opacity-90 sm:mb-8"
      >
        <img
          src="/logo-lacre-white.png"
          alt="Lacrê"
          width={142}
          height={40}
          className="h-9 w-auto sm:h-11"
        />
      </a>

      {/* Cartão central de rastreio */}
      <main className="w-full max-w-[540px] rounded-[26px] bg-[#FBF9F5] px-5 py-7 shadow-[0_24px_64px_rgba(27,59,43,0.38)] sm:px-8 sm:py-9">
        <header className="text-center">
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1B3B2B] sm:text-[26px]">
            Status da Entrega
          </h1>
          <p className="mt-1 text-sm text-[#1B3B2B]/70">
            Pedido oficial <strong className="font-bold text-[#1B3B2B]">Lacrê</strong>
          </p>
        </header>

        {!activeOrder ? (
          <div className="mt-6">
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="rastreio-input"
                  className="mb-1.5 block text-xs font-bold uppercase tracking-[0.08em] text-[#1B3B2B]/60"
                >
                  Código de rastreio, pedido ou e-mail
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#1B3B2B]/60"
                    aria-hidden="true"
                  />
                  <input
                    id="rastreio-input"
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Ex.: CR58204176BR, CRCTXEHJ9R ou seu e-mail"
                    autoComplete="off"
                    className="h-12 w-full rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5] pl-10 pr-4 text-[15px] font-medium text-[#1B3B2B] placeholder:text-[#1B3B2B]/45 focus:border-[#C9A86A] focus:outline-none focus:ring-3 focus:ring-[#C9A86A]/15"
                  />
                </div>
              </div>

              {error ? (
                <p
                  role="alert"
                  className="rounded-xl border border-[#C9A86A]/25 bg-[#1B3B2B]/[0.04] px-3.5 py-2.5 text-sm font-medium text-[#C9A86A]"
                >
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B3B2B] px-5 py-3 text-[15px] font-bold text-[#FBF9F5] transition-colors hover:bg-[#1B3B2B]/90 hover:ring-2 hover:ring-[#C9A86A]/70 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Consultando rastreio...
                  </>
                ) : (
                  "Rastrear pedido"
                )}
              </button>
            </form>

            {recentOrderCode ? (
              <div className="mt-4 rounded-xl border border-[#1B3B2B]/12 bg-[#FBF9F5]/80 p-3.5 text-center">
                <p className="text-xs text-[#1B3B2B]/60">Encontramos seu pedido recente neste dispositivo:</p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery(recentOrderCode);
                    void lookup(recentOrderCode, true);
                  }}
                  className="mt-1.5 inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#1B3B2B]/[0.04] px-4 py-1.5 text-sm font-bold text-[#C9A86A] transition-colors hover:bg-[#C9A86A]/16"
                >
                  Rastrear pedido #{recentOrderCode}
                </button>
              </div>
            ) : null}

            <div className="mt-6 grid grid-cols-1 gap-3 border-t border-[#1B3B2B]/12 pt-5 sm:grid-cols-2">
              <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#1B3B2B]/[0.04] px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#1B3B2B]/60">
                  Previsão de entrega
                </p>
                <p className="mt-1 text-sm font-bold text-[#1B3B2B]">9 a 12 dias úteis</p>
              </div>
              <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#1B3B2B]/[0.04] px-4 py-3">
                <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#1B3B2B]/60">
                  Transportadora
                </p>
                <p className="mt-1 text-sm font-bold text-[#1B3B2B]">Correios Sedex / Loggi</p>
              </div>
            </div>

            <p className="mt-5 text-center text-xs text-[#1B3B2B]/60">
              Quer consultar os itens e o comprovante do pagamento?{" "}
              <a href="/meu-pedido" className="font-bold text-[#C9A86A] underline">
                Abrir Meu Pedido
              </a>
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            {orders.length > 1 ? (
              <div className="flex flex-wrap items-center gap-2">
                {orders.map((item, idx) => (
                  <button
                    key={item.orderCode}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-bold transition-colors ${
                      idx === selectedIdx
                        ? "border-[#C9A86A] bg-[#1B3B2B] text-[#FBF9F5]"
                        : "border-[#1B3B2B]/12 bg-[#FBF9F5] text-[#1B3B2B] hover:border-[#C9A86A]"
                    }`}
                  >
                    Pedido {item.orderCode}
                  </button>
                ))}
              </div>
            ) : null}

            {/* Caixa de código de rastreio + badge de status */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1B3B2B]/12 bg-[#1B3B2B]/[0.04] px-4 py-4 sm:px-5">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#1B3B2B]/60">
                  Código de rastreio
                </p>
                <div className="mt-0.5 flex items-center gap-2">
                  <span className="break-all font-mono text-lg font-extrabold tracking-wider text-[#1B3B2B] sm:text-xl">
                    {activeOrder.tracking.trackingCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(activeOrder.tracking.trackingCode)}
                    aria-label="Copiar código de rastreio"
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#1B3B2B]/12 bg-[#FBF9F5] text-[#1B3B2B]/70 transition-colors hover:border-[#C9A86A] hover:text-[#C9A86A]"
                  >
                    {copied ? <Check className="size-3.5 text-[#C9A86A]" /> : <Copy className="size-3.5" />}
                  </button>
                </div>
                <p className="mt-1 text-xs text-[#1B3B2B]/60">
                  Pedido <strong className="font-semibold text-[#1B3B2B]">{activeOrder.orderCode}</strong>
                  {activeOrder.customerName ? ` · ${activeOrder.customerName}` : ""}
                </p>
              </div>
              <span
                className={`inline-flex shrink-0 items-center rounded-full border px-3.5 py-1.5 text-xs font-bold ${badgeClasses(
                  activeOrder.tracking.statusEnvio,
                )}`}
              >
                {activeOrder.tracking.badgeLabel}
              </span>
            </div>

            {/* Stepper horizontal de 4 etapas (visual Patch Sleep) */}
            <div className="relative px-1 pt-1">
              <div
                aria-hidden="true"
                className="absolute left-[12.5%] right-[12.5%] top-6 h-[2.5px] bg-[#1B3B2B]/[0.04]"
              >
                <div
                  className="h-full bg-[#C9A86A] transition-all duration-300"
                  style={{
                    width: `${(activeOrder.tracking.stepperIndex / 3) * 100}%`,
                  }}
                />
              </div>

              <div className="relative grid grid-cols-4 gap-1">
                {STEPPER_STEPS.map((step, idx) => {
                  const Icon = step.icon;
                  const isDone = idx < activeOrder.tracking.stepperIndex;
                  const isCurrent = idx === activeOrder.tracking.stepperIndex;
                  return (
                    <div key={step.key} className="flex flex-col items-center text-center">
                      <div
                        className={`flex size-10 items-center justify-center rounded-full border-2 transition-all sm:size-11 ${
                          isDone
                            ? "border-[#C9A86A] bg-[#1B3B2B] text-[#FBF9F5]"
                            : isCurrent
                              ? "border-[#C9A86A] bg-[#FBF9F5] text-[#C9A86A] ring-4 ring-[#C9A86A]/15"
                              : "border-[#1B3B2B]/12 bg-[#1B3B2B]/[0.04] text-[#1B3B2B]/45"
                        }`}
                      >
                        <Icon className="size-4 sm:size-[18px]" aria-hidden="true" />
                      </div>
                      <span
                        className={`mt-2 text-[11px] leading-tight sm:text-xs ${
                          isDone || isCurrent ? "font-bold text-[#1B3B2B]" : "font-medium text-[#1B3B2B]/60"
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cards Previsão & Transportadora */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#1B3B2B]/[0.04] px-4 py-3.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#1B3B2B]/60">
                  Previsão de entrega
                </p>
                <p className="mt-1 text-sm font-extrabold text-[#1B3B2B]">
                  {activeOrder.tracking.deliveryEstimate}
                </p>
              </div>
              <div className="rounded-xl border border-[#1B3B2B]/12 bg-[#1B3B2B]/[0.04] px-4 py-3.5">
                <p className="text-[10px] font-bold uppercase tracking-[0.09em] text-[#1B3B2B]/60">
                  Transportadora
                </p>
                <p className="mt-1 text-sm font-extrabold text-[#1B3B2B]">
                  {activeOrder.tracking.carrier}
                </p>
              </div>
            </div>

            {/* Histórico de Rastreio (linha do tempo vertical) */}
            <section aria-label="Histórico de Rastreio">
              <h2 className="text-[15px] font-extrabold text-[#1B3B2B]">Histórico de Rastreio</h2>
              <ol className="relative mt-4 space-y-5 pl-6 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-[2px] before:bg-[#1B3B2B]/[0.04]">
                {activeOrder.tracking.events.map((ev) => (
                  <li key={ev.id} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute -left-6 top-1 flex size-4 items-center justify-center rounded-full ${
                        ev.isCurrent
                          ? "bg-[#C9A86A] ring-4 ring-[#C9A86A]/20"
                          : "border-2 border-[#C9A86A] bg-[#FBF9F5]"
                      }`}
                    />
                    <div className="flex flex-col gap-0.5">
                      <p
                        className={`text-sm leading-snug ${
                          ev.isCurrent ? "font-extrabold text-[#1B3B2B]" : "font-bold text-[#1B3B2B]"
                        }`}
                      >
                        {ev.title}
                      </p>
                      <p className="text-xs leading-relaxed text-[#1B3B2B]/70">{ev.description}</p>
                      <p className="mt-0.5 text-[11px] font-medium tabular-nums text-[#1B3B2B]/60">
                        {ev.formattedDateTime} · {ev.location}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            {/* Ação inferior dentro do cartão */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleReset}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B3B2B]/[0.04] px-4 py-3 text-sm font-bold text-[#1B3B2B] transition-colors hover:bg-[#1B3B2B]/10"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Rastrear outro pedido
              </button>
              <a
                href={`/meu-pedido?codigo=${encodeURIComponent(activeOrder.orderCode)}`}
                className="flex min-h-[40px] w-full items-center justify-center text-xs font-bold text-[#C9A86A] underline-offset-2 hover:underline"
              >
                Ver resumo dos itens em Meu Pedido →
              </a>
            </div>
          </div>
        )}
      </main>

      {/* Rodapé abaixo do cartão */}
      <footer className="mt-6 flex flex-col items-center gap-2 text-center text-xs text-[#FBF9F5]/85">
        <p className="flex items-center gap-2">
          <span className="opacity-80">Rastreio oficial</span>
          <span className="rounded-md bg-[#FBF9F5] px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-[#C9A86A]">
            LACRÊ · CORREIOS SEDEX / LOGGI
          </span>
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-4">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 font-semibold text-[#FBF9F5]/95 transition-opacity hover:opacity-80"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Voltar para a loja Lacrê
          </a>
          <a
            href="/meu-pedido"
            className="font-semibold text-[#FBF9F5]/85 underline underline-offset-2 transition-opacity hover:text-[#FBF9F5]"
          >
            Meu Pedido
          </a>
        </div>
      </footer>
    </div>
  );
}
