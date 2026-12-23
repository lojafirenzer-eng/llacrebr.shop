import { createFileRoute } from "@tanstack/react-router";
import { pageRoute } from "@/lib/static-page";
import { storePageHead } from "@/lib/store-page-head";

export const Route = createFileRoute("/mimo/sem-culpa")({
  head: () => storePageHead("mimo-sem-culpa"),
  server: pageRoute("mimo-sem-culpa"),
});
