import { createFileRoute } from "@tanstack/react-router";
import { pageRoute } from "@/lib/static-page";
import { storePageHead } from "@/lib/store-page-head";

export const Route = createFileRoute("/panetones")({
  head: () => storePageHead("panetones"),
  server: pageRoute("panetones"),
});
