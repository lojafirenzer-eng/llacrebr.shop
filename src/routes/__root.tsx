import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { X_PIXEL_SCRIPT } from "../lib/x-pixel";
import { AGENTE_SRC, EXIT_OFFER_SRC } from "../lib/commercial-modules";
import { TIKTOK_PIXEL_SCRIPT } from "../lib/tiktok-pixel";
import { GA_INLINE_SCRIPT, GA_SCRIPT_SRC } from "../lib/google-tag";
import { VERCEL_ANALYTICS_INLINE, VERCEL_ANALYTICS_SRC } from "../lib/vercel-analytics";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Each content route must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1" },
      { name: "theme-color", content: "#1E120D" },
      { title: "Lacrê — Presentes & Confeitaria Boutique" },
      {
        name: "description",
        content:
          "Daqui a um ano, ninguém lembra do que comeu. Lembra de quem deu. Presentes artesanais e morango liofilizado com chocolate Lacrê.",
      },
      {
        name: "keywords",
        content:
          "Lacrê, presentes gourmet, confeitaria boutique, morango liofilizado com chocolate, cestas de presente, bombons artesanais",
      },
      { name: "author", content: "Lacrê" },
      { property: "og:title", content: "Lacrê — Presentes & Confeitaria Boutique" },
      {
        property: "og:description",
        content:
          "Daqui a um ano, ninguém lembra do que comeu. Lembra de quem deu. Presentes artesanais e morango liofilizado com chocolate Lacrê.",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Lacrê" },
      { property: "og:locale", content: "pt_BR" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@lacre_presentes" },
      { name: "twitter:creator", content: "@lacre_presentes" },
      { name: "twitter:title", content: "Lacrê — Presentes & Confeitaria Boutique" },
      {
        name: "twitter:description",
        content: "Daqui a um ano, ninguém lembra do que comeu. Lembra de quem deu.",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/lacre/symbol.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/logo-lacre.png" },
      { rel: "manifest", href: "/site.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Lora:ital,wght@0,600;0,700;1,600;1,700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <script async src={GA_SCRIPT_SRC} />
        <script dangerouslySetInnerHTML={{ __html: GA_INLINE_SCRIPT }} />
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: X_PIXEL_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: TIKTOK_PIXEL_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: VERCEL_ANALYTICS_INLINE }} />
        <script defer src={VERCEL_ANALYTICS_SRC} />
        {/* Funil de saída: oferta 1 (10%) -> downsell (15%) -> carrinho com cupom -> checkout. */}
        <script defer src={EXIT_OFFER_SRC} />
        <script defer src={AGENTE_SRC} />
        {/* Painel de atribuição TikTok × X (rastreamento-x-tiktok). Só coleta; não altera a loja. */}
        <script
          async
          src="https://rastreamento-x-tiktok.vercel.app/tracker.js"
          data-key="4e95a45eba58fecd89697322"
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
