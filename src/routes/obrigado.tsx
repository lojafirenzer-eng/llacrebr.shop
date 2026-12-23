import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { CheckoutFooter, CheckoutHeader } from "@/components/checkout/parts";
import { CheckCircle2, Truck } from "@/components/checkout/icons";
import { Button } from "@/components/ui/button";
import { KITS, formatBRL, loadCart, saveCart } from "@/lib/cart";
import { readLastOrder, type LastOrder } from "@/lib/last-order";

// Page the buyer lands on after a confirmed payment (Pix paid or card approved).
// The checkout's PaidScreen fires the purchase events, saves a short summary in sessionStorage and comes here.

export const Route = createFileRoute("/obrigado")({
  head: () => ({
    meta: [
      { title: "Pedido confirmado | Lacrê" },
      { name: "description", content: "Seu pedido da Lacrê foi confirmado." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ObrigadoPage,
});

type Kit = {
  id: string;
  title: string;
  price: number;
  image: string;
  packs: number;
  availableForSale?: boolean;
};
const FLAVORS = (KITS as Kit[]).filter(
  (k) =>
    k.packs === 1 &&
    k.id.startsWith("lacre-") &&
    k.availableForSale !== false &&
    k.image.includes("/embalagens/"),
);

function ObrigadoPage() {
  const [order, setOrder] = useState<LastOrder | null>(null);

  useEffect(() => {
    setOrder(readLastOrder());
  }, []);

  const bought = new Set(order?.items.map((i) => i.id) ?? []);
  const offers = [
    ...FLAVORS.filter((f) => !bought.has(f.id)),
    ...FLAVORS.filter((f) => bought.has(f.id)),
  ].slice(0, 4);

  const buyAgain = (id: string) => {
    const cart = loadCart();
    saveCart({ ...cart, items: [{ id, qty: 1 }], pix: null });
    window.location.href = "/checkout";
  };

  const claimOffer = () => {
    const cart = loadCart();
    saveCart({ ...cart, items: [], coupon: "RECOMPRA15", pix: null });
    window.location.href = "/";
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <CheckoutHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 md:py-10">
        <div className="co-card p-6 text-center md:p-8">
          <CheckCircle2 className="mx-auto size-14 text-success" aria-hidden="true" />
          <h1 className="mt-3 text-2xl font-extrabold text-primary md:text-3xl">
            Obrigado! Pagamento confirmado
          </h1>
          {order ? (
            <p className="mt-2 text-muted-foreground">
              Pedido <strong className="text-foreground">{order.code}</strong> ·{" "}
              {formatBRL(order.amount)}
            </p>
          ) : null}
          {order?.items.length ? (
            <ul className="mx-auto mt-4 max-w-sm space-y-1 text-left text-sm">
              {order.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-3 border-b border-border py-1.5">
                  <span>{i.name}</span>
                  <span className="text-muted-foreground">× {i.qty}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mt-4 text-sm">
            Enviamos a confirmação para <strong>{order?.email || "o seu e-mail"}</strong>.
            Despachamos de São Paulo em até 24 horas úteis.
          </p>
          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button asChild variant="checkout" size="xl" className="w-full sm:w-auto">
              <a href={order?.code ? `/rastreio?codigo=${encodeURIComponent(order.code)}` : "/rastreio"}>
                <Truck className="mr-2 size-5" aria-hidden="true" />
                Acompanhar meu pedido
              </a>
            </Button>
            <a
              href={order?.code ? `/meu-pedido?codigo=${encodeURIComponent(order.code)}` : "/meu-pedido"}
              className="text-sm font-bold text-primary underline"
            >
              Ver resumo em Meu Pedido
            </a>
            <a href="/" className="text-sm font-semibold underline">
              Voltar para a loja
            </a>
          </div>
        </div>

        <section className="co-card mt-8 p-6 text-center">
          <p className="text-xs font-bold uppercase tracking-wide text-primary">Oferta exclusiva</p>
          <h2 className="mt-1 text-xl font-extrabold">15% de desconto no seu próximo pedido</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Para quem acabou de comprar: o desconto é aplicado no Pix, no seu segundo pedido.
          </p>
          <Button variant="checkout" size="xl" className="mt-4" onClick={claimOffer}>
            Quero minha oferta exclusiva
          </Button>
        </section>

        {offers.length ? (
          <section className="mt-8">
            <h2 className="text-center text-xl font-extrabold">Que tal provar outro sabor?</h2>
            <p className="mt-1 text-center text-sm text-muted-foreground">
              Mesmo preço de sempre, com Correios Grátis.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              {offers.map((f) => (
                <div key={f.id} className="co-card flex flex-col items-center p-3 text-center">
                  <img
                    src={f.image}
                    alt={`Lacrê ${f.title}`}
                    width={160}
                    height={160}
                    loading="lazy"
                    className="size-28 object-contain md:size-32"
                  />
                  <p className="mt-2 text-sm font-bold leading-tight">Lacrê {f.title}</p>
                  <p className="text-sm text-muted-foreground">{formatBRL(f.price)}</p>
                  <Button
                    variant="checkout"
                    size="sm"
                    className="mt-2 w-full"
                    onClick={() => buyAgain(f.id)}
                  >
                    Quero esse
                  </Button>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </main>
      <CheckoutFooter />
    </div>
  );
}
