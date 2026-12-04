import { createFileRoute } from "@tanstack/react-router";
import { PolicyPage } from "@/components/site/PolicyPage";

export const Route = createFileRoute("/refund-policy")({
  head: () => ({
    meta: [
      { title: "Refund & Cancellation Policy — AuraBoost" },
      { name: "description", content: "How cancellations and refunds are handled for AuraBoost orders and wallet balances." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: RefundPage,
});

function RefundPage() {
  return (
    <PolicyPage
      eyebrow="Legal"
      title="Refund & Cancellation Policy"
      intro="This policy explains how cancellation requests and refunds are handled. It separates what is already true of the platform from the decisions that are still being confirmed, so nothing here is presented as a guarantee it is not."
      updated="3 December 2026"
      pendingNote="The review timetable, the treatment of partially delivered orders and the exact rounding rules for partial refunds are still to be confirmed. They are marked below."
      sections={[
        {
          heading: "Before an order starts",
          paragraphs: [
            "You can request cancellation while an order is still pending and before processing has begun. If nothing has been sent to a supplier, the order can normally be cancelled and the amount returned to your wallet balance.",
          ],
        },
        {
          heading: "After processing has started",
          paragraphs: [
            "Once an order is processing, the work may already be in a supplier's queue and cannot always be stopped. In that case the order may continue to completion, or be partially completed.",
            "Where an order cannot be cancelled, the reason is recorded on the order so you can see why.",
          ],
        },
        {
          heading: "When a refund is considered",
          bullets: [
            "The order could not be started at all.",
            "Delivery failed for a reason within the platform's control.",
            "The delivered quantity is materially short of what was ordered and the supplier cannot complete it.",
            "A duplicate charge occurred for the same order.",
          ],
        },
        {
          heading: "When a refund is not normally considered",
          bullets: [
            "The link supplied was private, deleted, incorrect or changed after the order started.",
            "The service completed as described, but the result did not produce the audience or sales you hoped for.",
            "Engagement dropped after the stated refill window, where the service has no refill coverage.",
            "A social platform removed the account, post or engagement for reasons of its own.",
          ],
        },
        {
          heading: "How to request a refund",
          paragraphs: [
            "Open the affected order and raise a support request, or send a message through the contact form quoting the order reference and the payment or wallet transaction. Include what you expected and what happened.",
          ],
          bullets: [
            "One request per order keeps the review clear.",
            "Screenshots help where the issue is visible on the platform.",
            "Never include passwords, one-time codes or full card numbers.",
          ],
        },
        {
          heading: "How refunds are paid",
          paragraphs: [
            "Approved refunds are normally returned to your AuraBoost wallet balance so the amount can be reused immediately. A refund to the original payment method may be possible where a card payment was used, depending on the payment provider.",
            "Where a refund is partial, the amount is calculated from the undelivered portion of the order.",
          ],
          pending: true,
        },
        {
          heading: "How long a review takes",
          paragraphs: [
            "The review period is still being confirmed. Requests are reviewed in the order they are received, and the support thread keeps the status so you can follow it without sending the same request again.",
          ],
          pending: true,
        },
        {
          heading: "Wallet balances and account closure",
          paragraphs: [
            "An unused wallet balance is not automatically refundable in cash. If you close your account with a remaining balance, the balance is reviewed under this policy before any refund is issued.",
          ],
          pending: true,
        },
      ]}
    />
  );
}
