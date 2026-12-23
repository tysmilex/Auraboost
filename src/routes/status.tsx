import { createFileRoute } from "@tanstack/react-router";
import { CircleCheck, Clock3, CreditCard, ListChecks } from "lucide-react";
import { PublicInfoPage } from "@/components/engageflow/PublicInfoPage";
import { breadcrumbSchema, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/status")({
  head: () =>
    seoHead({
      title: "Platform and Order Status Guide | AuraBoost",
      description:
        "Understand AuraBoost platform areas and the order statuses shown in your account, from pending to processing and completed.",
      path: "/status",
      graph: [breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Status", path: "/status" }])],
    }),
  component: StatusPage,
});

function StatusPage() {
  return <PublicInfoPage eyebrow="Status" title="Understand service and order progress" intro="This page explains the status information available in AuraBoost. For live updates on a specific purchase, sign in and check the Orders or Wallet page." sections={[
    { icon: ListChecks, title: "Order status", description: "Every order has its own progress state in the Orders page.", items: ["Pending: received and awaiting processing", "Processing: delivery is underway", "Completed: delivery has finished", "Cancelled or Refunded: the order could not continue"] },
    { icon: CreditCard, title: "Payment status", description: "Wallet credits, Paystack top-ups and transactions are shown in Wallet. Keep the payment reference from your transaction history and share it in a support ticket if a confirmed payment is not reflected." },
    { icon: Clock3, title: "Expected delivery", description: "Average completion time is shown per service where available. It is an estimate rather than a guarantee, and larger quantities may take longer." },
    { icon: CircleCheck, title: "Getting an account-specific update", description: "Open the relevant order first. If the displayed status has not changed beyond the service's expected time, create a support ticket with the order reference." },
  ]} />;
}
