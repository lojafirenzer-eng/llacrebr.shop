import { createFileRoute } from "@tanstack/react-router";
import { pageRoute } from "@/lib/static-page";
import { storePageHead } from "@/lib/store-page-head";

export const Route = createFileRoute("/mimo/ritual-16h")({
  head: () => storePageHead("mimo-ritual-16h"),
  server: pageRoute("mimo-ritual-16h"),
});
