import { createFileRoute } from "@tanstack/react-router";
import { PolicyPage } from "@/components/site/PolicyPage";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/terms-of-service")({
  head: () =>
    seoHead({
      title: "Terms of Service | AuraBoost",
      description: "The terms that apply when you create an AuraBoost account, add funds to your wallet and place social media service orders.",
      path: "/terms-of-service",
    }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <PolicyPage
      eyebrow="Legal"
      title="Terms of Service"
      intro="These terms explain what you agree to when you create an AuraBoost account, add funds and place orders. They are written to be read, not to hide behind."
      updated="3 December 2026"
      pendingNote="Some details are still being finalised: the contracting entity, the governing jurisdiction and the refund timetable. Those points are marked in the relevant sections and this page will be updated when they are confirmed."
      sections={[
        {
          heading: "Who these terms are between",
          paragraphs: [
            "These terms are between you (the account holder) and the operator of AuraBoost. AuraBoost is the public brand name used for this service. Private personal details, including a residential address, are not published on the site. You can contact the operator through the contact form or the support area in your account.",
          ],
          pending: true,
        },
        {
          heading: "Your account",
          bullets: [
            "You must provide an email address you control and keep your password private.",
            "You are responsible for activity that happens under your account.",
            "One account per person is the intended arrangement; accounts created to abuse promotions or referral rewards may be restricted.",
            "You must be old enough to enter a contract where you live.",
          ],
        },
        {
          heading: "Orders and delivery",
          paragraphs: [
            "An order is a request to deliver a quantity of a service to a link you supply. The price, quantity range and required link type are shown before you confirm, and the charge is taken from your wallet balance.",
            "Delivery times depend on the service and the platform. Statuses shown in your account (pending, processing, completed, cancelled, refunded) are the record of what happened to your order.",
            "You are responsible for supplying a correct, public link. Orders sent to a private, deleted or incorrect link may not be recoverable.",
          ],
        },
        {
          heading: "Acceptable use",
          paragraphs: [
            "Your use of AuraBoost must also comply with the Acceptable Use Policy, which forms part of these terms. It lists the content and behaviour that is not permitted.",
          ],
        },
        {
          heading: "Payments and wallet balance",
          paragraphs: [
            "Orders are paid from your wallet balance. Wallet balances are held in the currency shown in your account and are used only to pay for orders on AuraBoost.",
            "Where automatic online payment is switched off, the Add Funds page says so. AuraBoost does not present a payment method as available when it is not configured.",
            "Wallet balances are not a bank deposit and do not earn interest.",
          ],
        },
        {
          heading: "Refunds and cancellations",
          paragraphs: [
            "Refunds and cancellations are handled under the Refund & Cancellation Policy. Where a policy detail is still being confirmed, the policy page says so explicitly rather than implying a guarantee.",
          ],
          pending: true,
        },
        {
          heading: "Service availability",
          paragraphs: [
            "Services depend on third-party providers and on the social platforms themselves. A service can become unavailable, slower or subject to platform limits without notice.",
            "AuraBoost aims to keep the catalog accurate: services that are switched off are not shown as orderable. Availability is not a guarantee of a specific result on a social platform.",
          ],
        },
        {
          heading: "Limitation of liability",
          paragraphs: [
            "To the extent permitted by law, AuraBoost is not liable for indirect or consequential loss, or for losses caused by a social platform's own actions (for example, removing accounts, content or engagement).",
            "Nothing in these terms limits liability that cannot lawfully be limited.",
          ],
          pending: true,
        },
        {
          heading: "Suspension and termination",
          bullets: [
            "An account may be suspended where there is fraud, payment reversal, abuse of the platform, or a breach of the Acceptable Use Policy.",
            "Where an account is closed with an unused balance, the balance is reviewed under the Refund & Cancellation Policy.",
          ],
        },
        {
          heading: "Changes to these terms",
          paragraphs: [
            "These terms may be updated as the platform changes. The date at the top of the page shows the current version, and material changes will be described in the account updates area.",
          ],
        },
      ]}
    />
  );
}
