import { createFileRoute } from "@tanstack/react-router";
import { pageRoute } from "@/lib/static-page";
import { storePageHead } from "@/lib/store-page-head";

export const Route = createFileRoute("/sobre")({
  head: () => storePageHead("sobre"),
  server: pageRoute("sobre"),
});
