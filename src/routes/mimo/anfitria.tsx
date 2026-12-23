import { createFileRoute } from "@tanstack/react-router";
import { pageRoute } from "@/lib/static-page";
import { storePageHead } from "@/lib/store-page-head";

export const Route = createFileRoute("/mimo/anfitria")({
  head: () => storePageHead("mimo-anfitria"),
  server: pageRoute("mimo-anfitria"),
});
