import { createFileRoute } from "@tanstack/react-router";
import { OrdersAdminConsole } from "@/components/admin/OrdersAdminConsole";

export const Route = createFileRoute("/admin/pedidos")({
  head: () => ({
    meta: [
      { title: "Painel Admin — Pedidos & Despacho | Lacrê" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: OrdersAdminConsole,
});
