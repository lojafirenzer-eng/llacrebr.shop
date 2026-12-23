import { createFileRoute } from "@tanstack/react-router";
import { pageRoute } from "@/lib/static-page";
import { storePageHead } from "@/lib/store-page-head";

export const Route = createFileRoute("/colecao-presentes")({
  head: () => storePageHead("colecao-presentes"),
  server: pageRoute("colecao-presentes"),
});
