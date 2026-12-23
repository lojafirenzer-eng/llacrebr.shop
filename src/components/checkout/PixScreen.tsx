import { CheckCircle2, Copy, Loader2 } from "@/components/checkout/icons";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { formatBRL, type PixResult } from "@/lib/cart";
import { identifyTikTokBrowser, trackTikTokBrowser } from "@/lib/tiktok-tracking";
import { PaidScreen } from "./CardScreens";
import { PixIcon } from "./parts";

function pixTwclid(): string {
  try {
    const saved = JSON.parse(localStorage.getItem("ps_x_twclid") || "null");
    return saved && typeof saved.v === "string" ? `&tw=${encodeURIComponent(saved.v)}` : "";
  } catch {
    return "";
  }
}

export function PixScreen({ pix, onDone }: { pix: PixResult; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState(pix.status || "PENDING");
  const paid = status === "PAID";
  const cancelled = status === "CANCELLED";
  const failed = status === "FAILED";

  // X Purchase: disparado pela PaidScreen só quando o Pix é confirmado como pago.

  // Deduplicated TikTok Purchase fallback when Pix status confirms as PAID (same event_id pix-${tx}).
  useEffect(() => {
    const id = pix.transaction;
    if (!paid || !id) return;
    try {
      if (sessionStorage.getItem(`ps_tt_purchase_paid_${id}`)) return;
      sessionStorage.setItem(`ps_tt_purchase_paid_${id}`, "1");
    } catch {
      /* continue */
    }
    void identifyTikTokBrowser({ email: pix.email });
    trackTikTokBrowser("Purchase", `pix-${id}`, {
      currency: "BRL",
      value: pix.amount,
      contents:
        pix.contents && pix.contents.length
          ? pix.contents
          : [{ content_id: "lacre-leite", content_type: "product", content_name: "Lacrê (250 g)", price: pix.amount, quantity: 1 }],
    });
  }, [paid, pix.transaction, pix.amount, pix.email, pix.contents]);

  // Check every few seconds whether the Pix was paid.
  useEffect(() => {
    const transaction = pix.transaction;
    if (!transaction || paid || cancelled || failed) return;
    let stop = false;
    const check = async () => {
      try {
        const res = await fetch(`/api/public/payment-status?id=${encodeURIComponent(transaction)}${pixTwclid()}`);
        const data = await res.json();
        if (!stop && data.status) setStatus(data.status);
      } catch {
        /* try again on the next tick */
      }
    };
    const t = setInterval(check, 10000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [pix.transaction, paid, cancelled, failed]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(pix.pix);
    } catch {
      (document.getElementById("co-pix-code") as HTMLTextAreaElement | null)?.select();
      document.execCommand?.("copy");
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  if (paid) return <PaidScreen code={pix.code} amount={pix.amount} email={pix.email} phone={pix.phone} contents={pix.contents} transaction={pix.transaction ?? null} onDone={onDone} />;

  return (
    <div className="mx-auto max-w-lg">
      <div className="co-card p-6 text-center md:p-8">
        <CheckCircle2 className="mx-auto size-12 text-success" aria-hidden="true" />
        <h1 className="mt-3 text-2xl font-extrabold text-primary">Pedido criado!</h1>
        <p className="mt-1 text-muted-foreground">
          Pedido <strong className="text-foreground">{pix.code}</strong>. Pague o Pix para confirmar.
        </p>
        <p className="mt-4 text-4xl font-extrabold">{formatBRL(pix.amount)}</p>

        {cancelled || failed ? (
          <p role="alert" className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm font-medium text-destructive">
            {failed
              ? "Esta cobrança Pix falhou no adquirente e não pôde ser concluída. Volte à loja para gerar uma nova cobrança."
              : "Este Pix expirou. Volte à loja para gerar um novo."}
          </p>
        ) : (
          <>
            {pix.qrImage ? (
              <img src={pix.qrImage} alt="QR Code do Pix" width="224" height="224" className="mx-auto mt-6 size-56 rounded-xl border border-border bg-surface p-3" />
            ) : pix.qrSvg ? (
              <img
                src={`data:image/svg+xml;utf8,${encodeURIComponent(pix.qrSvg)}`}
                alt="QR Code do Pix"
                width="224"
                height="224"
                className="mx-auto mt-6 size-56 rounded-xl border border-border bg-surface p-3"
              />
            ) : null}

            <label htmlFor="co-pix-code" className="mt-6 block text-left text-sm font-semibold">Pix Copia e Cola</label>
            <textarea id="co-pix-code" readOnly rows={3} value={pix.pix} className="co-input mt-1.5 h-auto resize-none py-2 font-mono text-xs" />
            <Button variant="pay" size="xl" className="mt-3" onClick={copy}>
              <Copy aria-hidden="true" /> {copied ? "Código copiado!" : "Copiar código Pix"}
            </Button>

            <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Aguardando o pagamento…
            </p>
          </>
        )}

        <ol className="mt-6 space-y-2 text-left text-sm">
          {[
            <>Abra o app do seu banco e escolha <strong>Pix</strong>.</>,
            <>Escaneie o QR Code ou cole o código <strong>Pix Copia e Cola</strong>.</>,
            <>Confirme o pagamento. Esta tela atualiza sozinha e a confirmação chega em <strong>{pix.email || "seu e-mail"}</strong>.</>,
          ].map((t, i) => (
            <li key={i} className="flex gap-3">
              <span className="co-step-badge size-6 text-xs">{i + 1}</span>
              <span className="pt-0.5">{t}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <PixIcon className="size-4 text-success" /> Aprovação imediata após o pagamento
      </div>
      <Button variant="link" className="mx-auto mt-2 flex" onClick={onDone}>
        Voltar para a loja
      </Button>
    </div>
  );
}
