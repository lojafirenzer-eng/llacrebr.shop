import { createFileRoute } from "@tanstack/react-router";
import { pageRoute } from "@/lib/static-page";
import { storePageHead } from "@/lib/store-page-head";

export const Route = createFileRoute("/aviso-legal")({
  head: () => storePageHead("aviso-legal"),
  server: pageRoute("aviso-legal"),
});
