import { createFileRoute } from "@tanstack/react-router";
import { pageRoute } from "@/lib/static-page";
import { storePageHead } from "@/lib/store-page-head";

export const Route = createFileRoute("/mimo/encontro")({
  head: () => storePageHead("mimo-encontro"),
  server: pageRoute("mimo-encontro"),
});
