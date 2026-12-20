import { createFileRoute, Link } from "@tanstack/react-router";
import { CreditCard, LifeBuoy, ListOrdered, ShieldAlert } from "lucide-react";
import { PublicInfoPage } from "@/components/engageflow/PublicInfoPage";
import { breadcrumbSchema, seoHead } from "@/lib/seo";

export const Route = createFileRoute("/support")({
  head: () =>
    seoHead({
      title: "Support & Account Help | AuraBoost",
      description:
        "Get help with AuraBoost orders, wallet funding, account access and service questions.",
      path: "/support",
      graph: [breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Support", path: "/support" }])],
    }),
  component: SupportPage,
});

function SupportPage() {
  return <PublicInfoPage eyebrow="Support" title="Help when you need it" intro="The fastest way to get account-specific help is through the ticket area inside your AuraBoost account. Choose the closest topic and include enough information for the team to investigate." sections={[
    { icon: ListOrdered, title: "Order help", description: "For a delayed, partial, cancelled, failed, or incorrect order, include the AuraBoost order reference, submitted link, and a short explanation. Check the order's current status first." },
    { icon: CreditCard, title: "Payment and wallet help", description: "For a payment that is not reflected in your wallet, include the payment reference, amount, date, and the status shown by your payment provider. Do not share full card details." },
    { icon: LifeBuoy, title: "Service guidance", description: "If you are unsure which service fits your goal, mention the social platform, desired result, target quantity, and whether the account or content is public." },
    { icon: ShieldAlert, title: "Account safety", description: "AuraBoost support will not ask for your password, one-time code, or complete payment-card information. Keep those details private." },
  ]}>
    <div className="rounded-2xl border border-primary/30 bg-primary-light p-6 sm:p-8"><h2 className="text-xl font-bold">Contact support from your account</h2><p className="mt-2 text-muted-foreground">Sign in to open a ticket and keep all replies connected to your account. Prefer email? Use the contact form and we will answer in writing.</p><div className="mt-5 flex flex-wrap gap-2"><Link to="/tickets" className="btn-primary h-11 px-4 text-sm">Open support tickets</Link><Link to="/contact" className="btn-secondary h-11 px-4 text-sm">Use the contact form</Link></div></div>
  </PublicInfoPage>;
}
