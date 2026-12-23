import { createFileRoute } from "@tanstack/react-router";
import { pageRoute } from "@/lib/static-page";
import { storePageHead } from "@/lib/store-page-head";

export const Route = createFileRoute("/como-funciona")({
  head: () => storePageHead("como-funciona"),
  server: pageRoute("como-funciona"),
});
