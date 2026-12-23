import { useEffect, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { addItem, loadCart, saveCart, summarize } from "@/lib/cart";
import { COMPANY_INFO } from "@/lib/company";

declare global {
  interface Window {
    __lacreCart?: {
      add: (kitId: string, qty?: number, shouldOpen?: boolean) => boolean;
      open: () => void;
      close: () => void;
      sync: () => number;
      getCount: () => number;
    };
  }
}

let cartAssetsLoaded = false;

export function ensureStoreCartAssets(): void {
  if (typeof document === "undefined") return;
  if (!document.querySelector('link[href="/cart/ps-cart.css"]')) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/cart/ps-cart.css";
    document.head.appendChild(link);
  }
  if (!cartAssetsLoaded && !document.querySelector('script[src="/cart/ps-cart.js"]')) {
    cartAssetsLoaded = true;
    const script = document.createElement("script");
    script.type = "module";
    script.src = "/cart/ps-cart.js";
    document.body.appendChild(script);
  }
}

export function addToStoreCart(kitId: string, qty = 1): void {
  if (typeof window === "undefined") return;
  ensureStoreCartAssets();
  if (window.__lacreCart?.add) {
    window.__lacreCart.add(kitId, qty, true);
    return;
  }
  // Fallback while module script finishes hydrating on first click
  const current = loadCart();
  const next = { ...current, items: addItem(current.items, kitId, qty) };
  saveCart(next);
  const count = summarize(next.items).count;
  window.dispatchEvent(new CustomEvent("lacre:cart-updated", { detail: { count } }));
  const tryOpen = (attempts: number) => {
    if (window.__lacreCart?.open) {
      window.__lacreCart.open();
    } else if (attempts > 0) {
      setTimeout(() => tryOpen(attempts - 1), 80);
    }
  };
  tryOpen(15);
}

export function openStoreCart(): void {
  if (typeof window === "undefined") return;
  ensureStoreCartAssets();
  if (window.__lacreCart?.open) {
    window.__lacreCart.open();
    return;
  }
  const tryOpen = (attempts: number) => {
    if (window.__lacreCart?.open) {
      window.__lacreCart.open();
    } else if (attempts > 0) {
      setTimeout(() => tryOpen(attempts - 1), 80);
    }
  };
  tryOpen(15);
}

export function StoreChrome({
  children,
  activeNav,
  extraBottomPadding = false,
}: {
  children: ReactNode;
  activeNav?: "produtos" | "sabores" | "quizz" | "meu-pedido";
  extraBottomPadding?: boolean;
}) {
  const [cartCount, setCartCount] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    ensureStoreCartAssets();
    const sync = () => {
      const state = loadCart();
      setCartCount(summarize(state.items).count);
    };
    sync();

    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ count?: number }>).detail;
      if (typeof detail?.count === "number") setCartCount(detail.count);
      else sync();
    };
    const onStorage = () => sync();

    window.addEventListener("lacre:cart-updated", onUpdated);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("lacre:cart-updated", onUpdated);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return (
    <div className={`flex min-h-screen flex-col bg-[#FFFDF9] text-[#1E120D] ${extraBottomPadding ? "pb-20 md:pb-0" : ""}`}>
      {/* Cabeçalho Lacrê — contrato de 3 zonas */}
      <header className="sticky top-0 z-40 border-b border-[#1E120D]/12 bg-[#FFFDF9]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1220px] items-center justify-between gap-4 px-4 sm:px-6">
          <a href="/" className="shrink-0 whitespace-nowrap" aria-label="Lacrê — página inicial">
            <img src="/logo-lacre.png" alt="Lacrê" width="120" height="34" className="h-8 w-auto sm:h-[34px]" />
          </a>

          <nav
            className="hidden items-center gap-4 text-[14px] font-medium text-[#1E120D] lg:flex xl:gap-5 xl:text-[15px]"
            aria-label="Principal"
          >
            <a href="/" className="shrink-0 whitespace-nowrap transition-colors hover:text-[#C21A35]">
              Início
            </a>
            <a href="/presentes" className="shrink-0 whitespace-nowrap transition-colors hover:text-[#C21A35]">
              Presentes
            </a>
            <a href="/natal" className="shrink-0 whitespace-nowrap transition-colors hover:text-[#C21A35]">
              Natal
            </a>
            <a href="/amor" className="shrink-0 whitespace-nowrap transition-colors hover:text-[#C21A35]">
              Amor
            </a>
            <a href="/panetones" className="shrink-0 whitespace-nowrap transition-colors hover:text-[#C21A35]">
              Panetones
            </a>
            <a href="/sobre" className="shrink-0 whitespace-nowrap transition-colors hover:text-[#C21A35]">
              Sobre Nós
            </a>
            <a href="/como-funciona" className="shrink-0 whitespace-nowrap transition-colors hover:text-[#C21A35]">
              Como Funciona
            </a>
            <a href="/perguntas-frequentes" className="shrink-0 whitespace-nowrap transition-colors hover:text-[#C21A35]">
              Dúvidas Frequentes
            </a>
            <a href="/rastreio" className="shrink-0 whitespace-nowrap transition-colors hover:text-[#C21A35]">
              Acompanhar Pedido
            </a>
            <a
              href="/meu-pedido"
              aria-current={activeNav === "meu-pedido" ? "page" : undefined}
              className={`shrink-0 whitespace-nowrap transition-colors hover:text-[#C21A35] ${
                activeNav === "meu-pedido" ? "font-bold text-[#C21A35]" : ""
              }`}
            >
              Meu Pedido
            </a>
            <a href="/contato" className="shrink-0 whitespace-nowrap transition-colors hover:text-[#C21A35]">
              Contato
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <a
              href="/#comprar"
              className="hidden whitespace-nowrap rounded-full bg-[#C21A35] px-4 py-2 text-sm font-bold text-[#FFFDF9] transition-colors hover:bg-[#C21A35]/90 xl:inline-flex"
            >
              Comprar
            </a>
            <button
              type="button"
              onClick={() => openStoreCart()}
              aria-label={`Abrir carrinho (${cartCount} ${cartCount === 1 ? "item" : "itens"})`}
              className="relative inline-flex size-11 items-center justify-center rounded-full text-[#1E120D] transition-colors hover:bg-[#1E120D]/5"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 4h2l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.2L20 8H7" />
                <circle cx="9.5" cy="19.5" r="1.3" />
                <circle cx="17" cy="19.5" r="1.3" />
              </svg>
              <span className="js-cart-widget-amount absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C21A35] px-1 text-[11px] font-bold tabular-nums text-[#FFFDF9]">
                {cartCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-controls="lacre-mobile-nav"
              aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
              className="inline-flex size-11 items-center justify-center rounded-full text-[#1E120D] transition-colors hover:bg-[#1E120D]/5 lg:hidden"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav
            id="lacre-mobile-nav"
            aria-label="Menu mobile"
            className="flex flex-col border-t border-[#1E120D]/12 bg-[#FFFDF9] px-5 py-3 text-[15px] font-medium lg:hidden"
          >
            <a href="/" className="py-2.5 text-[#1E120D] hover:text-[#C21A35]" onClick={() => setMenuOpen(false)}>
              Início
            </a>
            <a href="/presentes" className="py-2.5 text-[#1E120D] hover:text-[#C21A35]" onClick={() => setMenuOpen(false)}>
              Presentes
            </a>
            <a href="/natal" className="py-2.5 text-[#1E120D] hover:text-[#C21A35]" onClick={() => setMenuOpen(false)}>
              Natal
            </a>
            <a href="/amor" className="py-2.5 text-[#1E120D] hover:text-[#C21A35]" onClick={() => setMenuOpen(false)}>
              Amor
            </a>
            <a href="/panetones" className="py-2.5 text-[#1E120D] hover:text-[#C21A35]" onClick={() => setMenuOpen(false)}>
              Panetones
            </a>
            <a href="/sobre" className="py-2.5 text-[#1E120D] hover:text-[#C21A35]" onClick={() => setMenuOpen(false)}>
              Sobre Nós
            </a>
            <a href="/como-funciona" className="py-2.5 text-[#1E120D] hover:text-[#C21A35]" onClick={() => setMenuOpen(false)}>
              Como Funciona
            </a>
            <a href="/perguntas-frequentes" className="py-2.5 text-[#1E120D] hover:text-[#C21A35]" onClick={() => setMenuOpen(false)}>
              Dúvidas Frequentes
            </a>
            <a href="/rastreio" className="py-2.5 text-[#1E120D] hover:text-[#C21A35]" onClick={() => setMenuOpen(false)}>
              Acompanhar Pedido
            </a>
            <a
              href="/meu-pedido"
              className={`py-2.5 hover:text-[#C21A35] ${activeNav === "meu-pedido" ? "font-bold text-[#C21A35]" : "text-[#1E120D]"}`}
              onClick={() => setMenuOpen(false)}
            >
              Meu Pedido
            </a>
            <a href="/contato" className="py-2.5 text-[#1E120D] hover:text-[#C21A35]" onClick={() => setMenuOpen(false)}>
              Contato
            </a>
            <a href="/#comprar" className="py-2.5 text-[#1E120D] hover:text-[#C21A35]" onClick={() => setMenuOpen(false)}>
              Comprar
            </a>
          </nav>
        )}
      </header>

      <main id="conteudo" className="flex-1">
        {children}
      </main>

      {/* Rodapé institucional: empresa, atendimento, endereço e políticas */}
      <footer className="bg-[#1E120D] text-[#FFFDF9]/85">
        <div className="mx-auto max-w-[1160px] px-4 py-12 sm:px-6 md:py-14">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.25fr_1.1fr_1.1fr_1fr]">
            <div>
              <img src="/logo-lacre-white.png" alt="Lacrê" width="120" height="34" className="h-[34px] w-auto" />
              <p className="mt-4 max-w-xs font-['Lora',Georgia,serif] text-sm italic leading-relaxed text-[#FFFDF9]/90">
                “{COMPANY_INFO.slogan}”
              </p>
              <p className="mt-3 text-sm text-[#FFFDF9]/80">
                <strong className="text-[#FFFDF9]">{COMPANY_INFO.legalName}</strong>
                <br />
                CNPJ {COMPANY_INFO.cnpjFormatted.replace(/^CNPJ:?\s*/, "")}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-[#FFFDF9]">Atendimento</h4>
              <ul className="mt-3.5 space-y-2 text-sm text-[#FFFDF9]/80">
                <li>E-mail: <a href={`mailto:${COMPANY_INFO.adminEmail}`} className="underline hover:text-[#FFFDF9]">{COMPANY_INFO.adminEmail}</a></li>
                <li>Vendas: <a href={`mailto:${COMPANY_INFO.supportEmail}`} className="underline hover:text-[#FFFDF9]">{COMPANY_INFO.supportEmail}</a></li>
                <li>WhatsApp: <a href={COMPANY_INFO.whatsappUrl} className="underline hover:text-[#FFFDF9]">{COMPANY_INFO.salesPhone}</a></li>
                <li>Instagram / X: <a href={COMPANY_INFO.instagramUrl} target="_blank" rel="noreferrer" className="underline hover:text-[#FFFDF9]">{COMPANY_INFO.instagramHandle}</a></li>
                <li><a href="/contato" className="underline hover:text-[#FFFDF9]">Todos os canais de contato</a></li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-[#FFFDF9]">Endereço</h4>
              <address className="mt-3.5 space-y-1.5 text-sm not-italic leading-relaxed text-[#FFFDF9]/80">
                <p>{COMPANY_INFO.distributionLabel} ({COMPANY_INFO.physicalStoreNote.toLowerCase()})</p>
                <p>{COMPANY_INFO.streetAddress}</p>
              </address>
            </div>

            <div>
              <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-[#FFFDF9]">Institucional</h4>
              <ul className="mt-3.5 space-y-2 text-sm">
                <li>
                  <a href="/sobre" className="transition-colors hover:text-[#FFFDF9]">
                    Sobre Nós
                  </a>
                </li>
                <li>
                  <a href="/kit-ugc" className="transition-colors hover:text-[#FFFDF9]">
                    Coleção Atelier &amp; Kit UGC
                  </a>
                </li>
                <li>
                  <a href="/panetones" className="transition-colors hover:text-[#FFFDF9]">
                    Coleção Panetones &amp; Brinde
                  </a>
                </li>
                <li>
                  <a href="/amor" className="transition-colors hover:text-[#FFFDF9]">
                    Coleção Amor &amp; Pistache
                  </a>
                </li>
                <li>
                  <a href="/natal" className="transition-colors hover:text-[#FFFDF9]">
                    Coleção Natal
                  </a>
                </li>
                <li>
                  <a href="/presentes" className="transition-colors hover:text-[#FFFDF9]">
                    Coleção Presentes
                  </a>
                </li>
                <li>
                  <a href="/produtos" className="transition-colors hover:text-[#FFFDF9]">
                    Todos os produtos
                  </a>
                </li>
                <li>
                  <a href="/como-funciona" className="transition-colors hover:text-[#FFFDF9]">
                    Como Funciona
                  </a>
                </li>
                <li>
                  <a href="/perguntas-frequentes" className="transition-colors hover:text-[#FFFDF9]">
                    Dúvidas Frequentes
                  </a>
                </li>
                <li>
                  <a href="/rastreio" className="transition-colors hover:text-[#FFFDF9]">
                    Rastrear pedido
                  </a>
                </li>
                <li>
                  <a href="/meu-pedido" className="transition-colors hover:text-[#FFFDF9]">
                    Meu Pedido
                  </a>
                </li>
                <li>
                  <a href="/seja-um-revendedor" className="transition-colors hover:text-[#FFFDF9]">
                    Seja um revendedor
                  </a>
                </li>
              </ul>
              <h4 className="mt-5 text-xs font-bold uppercase tracking-[0.12em] text-[#FFFDF9]">Políticas</h4>
              <ul className="mt-3.5 space-y-2 text-sm">
                <li>
                  <a href="/politica-de-privacidade" className="transition-colors hover:text-[#FFFDF9]">
                    Política de Privacidade
                  </a>
                </li>
                <li>
                  <a href="/termos-e-condicoes" className="transition-colors hover:text-[#FFFDF9]">
                    Termos de Uso
                  </a>
                </li>
                <li>
                  <a href="/garantia" className="transition-colors hover:text-[#FFFDF9]">
                    Política de Reembolso e Devolução
                  </a>
                </li>
                <li>
                  <a href="/aviso-legal" className="transition-colors hover:text-[#FFFDF9]">
                    Aviso Legal
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col gap-2 border-t border-[#FFFDF9]/15 pt-6 text-xs text-[#FFFDF9]/65 sm:flex-row sm:items-center sm:justify-between">
            <span>
              © 2026 Lacrê. Todos os direitos reservados · {COMPANY_INFO.legalName} · CNPJ {COMPANY_INFO.cnpjFormatted.replace(/^CNPJ:?\s*/, "")}.
            </span>
            <a href="/politica-de-privacidade#cookies" className="underline hover:text-[#FFFDF9]">
              Preferências de cookies
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
