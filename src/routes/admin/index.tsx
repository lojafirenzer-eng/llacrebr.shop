import { createFileRoute } from "@tanstack/react-router";
import { OrdersAdminConsole } from "@/components/admin/OrdersAdminConsole";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Painel Admin — Pedidos & Rastreio | Lacrê" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: OrdersAdminConsole,
});
