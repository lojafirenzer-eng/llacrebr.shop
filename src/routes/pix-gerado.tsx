import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { CheckoutFooter, CheckoutHeader } from "@/components/checkout/parts";
import { PixScreen } from "@/components/checkout/PixScreen";
import { loadCart, saveCart, type CartState } from "@/lib/cart";

// Página para onde o checkout leva o cliente assim que o Pix é gerado (URL própria, útil para
// medir "Pix gerado" por URL nos anúncios). Mostra o mesmo QR salvo no carrinho do navegador.
export const Route = createFileRoute("/pix-gerado")({
  head: () => ({
    meta: [
      { title: "Pix gerado | Lacrê" },
      { name: "description", content: "Pague com Pix para concluir seu pedido Lacrê." },
      { name: "robots", content: "noindex" },
    ],
    links: [
      ...["Regular", "SemiBold", "Bold", "ExtraBold"].map((w) => ({ rel: "preload", href: `/fonts/Gilroy-${w}.woff2`, as: "font", type: "font/woff2", crossOrigin: "anonymous" as const })),
      { rel: "preload", href: "/logo-lacre.png", as: "image" },
    ],
  }),
  component: PixGeradoPage,
});

function PixGeradoPage() {
  const [cart, setCart] = useState<CartState | null>(null);

  useEffect(() => {
    const loaded = loadCart();
    // Sem Pix em aberto (aberto direto ou já concluído): volta ao checkout.
    if (!loaded.pix) {
      window.location.replace("/checkout");
      return;
    }
    setCart(loaded);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <CheckoutHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 py-4 sm:px-4 sm:py-6 md:py-10">
        {cart?.pix ? (
          <PixScreen
            pix={cart.pix}
            onDone={() => {
              saveCart({ ...cart, pix: null });
              window.location.href = "/";
            }}
          />
        ) : null}
      </main>
      <CheckoutFooter />
    </div>
  );
}
