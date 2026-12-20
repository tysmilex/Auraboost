import { createFileRoute } from "@tanstack/react-router";
import { CircleDollarSign, ClipboardList, Link2, Search } from "lucide-react";
import { PublicInfoPage } from "@/components/engageflow/PublicInfoPage";
import { breadcrumbSchema, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/tutorials")({
  head: () =>
    seoHead({
      title: "Tutorials: How to Order on AuraBoost | AuraBoost Help",
      description:
        "Step-by-step guidance for checking your AuraBoost wallet, choosing a social media service, placing an order and tracking delivery.",
      path: "/tutorials",
      graph: [breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Tutorials", path: "/tutorials" }])],
    }),
  component: TutorialsPage,
});

function TutorialsPage() {
  return <PublicInfoPage eyebrow="Tutorials" title="Use AuraBoost with confidence" intro="These short guides cover the main tasks inside your account. Always read the selected service description and limits before submitting an order." sections={[
    { icon: CircleDollarSign, title: "Check your wallet", description: "Wallet shows your AuraBoost balance and recent transactions. Self-serve funding is paused until payment setup is complete, and the page says so instead of showing a method that is switched off. Open a support ticket if you need to add funds.", items: ["Funding is paused; the Wallet page states this clearly", "Keep any payment reference support gives you", "Check transaction status under Wallet", "Open a support ticket if a confirmed payment is missing"] },
    { icon: Search, title: "Choose the right service", description: "Open New Order, select a platform and category, then search the service list. Compare the price, minimum, maximum, refill information, and estimated time before selecting.", items: ["Choose the service that matches your goal", "Check whether a public profile is required", "Review refill terms where shown", "Do not order the same link twice while an order is active"] },
    { icon: Link2, title: "Submit a valid link", description: "Paste the exact public profile, post, video, page, or channel link requested by the service. Enter a quantity within the displayed limits and review the calculated charge before ordering." },
    { icon: ClipboardList, title: "Track an order", description: "Open Orders to view the current status. Pending means accepted, Processing means delivery has started, Completed means delivery finished, and Cancelled or Refunded means the order could not continue." },
  ]} />;
}
