import { createFileRoute } from "@tanstack/react-router";
import { PolicyPage } from "@/components/site/PolicyPage";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/acceptable-use-policy")({
  head: () =>
    seoHead({
      title: "Acceptable Use Policy | AuraBoost",
      description: "The content, links and behaviour that are not permitted when using AuraBoost services and the SMM panel.",
      path: "/acceptable-use-policy",
    }),
  component: AcceptableUsePage,
});

function AcceptableUsePage() {
  return (
    <PolicyPage
      eyebrow="Legal"
      title="Acceptable Use Policy"
      intro="AuraBoost exists to help people grow accounts they own or are authorised to manage. This policy lists what is not allowed, so accounts are not put at risk and the platform stays usable for everyone."
      updated="3 December 2026"
      sections={[
        {
          heading: "Only submit links you are allowed to promote",
          paragraphs: [
            "You must own the account, page, channel, post or video you submit, or have clear permission from whoever does. Submitting someone else's profile without permission is not allowed.",
          ],
        },
        {
          heading: "Content that is not permitted",
          bullets: [
            "Content that sexualises minors, or any content involving the exploitation of children.",
            "Content that promotes violence, terrorism, or hatred against a group of people.",
            "Content that harasses or targets a specific person.",
            "Content that infringes copyright or trademarks you do not have rights to use.",
            "Content that promotes illegal products or services.",
            "Content designed to deceive people, including impersonation and fraud.",
          ],
        },
        {
          heading: "Behaviour that is not permitted",
          bullets: [
            "Using the platform to attack, overload or probe the service or another customer's account.",
            "Creating multiple accounts to abuse promotions, referrals or support.",
            "Attempting to obtain a refund for a service that was delivered.",
            "Reversing or disputing a payment after the corresponding balance was used.",
            "Sharing an account, or reselling access, outside the reseller features the platform provides.",
            "Scraping the catalog or the site in a way that degrades service for other people.",
          ],
        },
        {
          heading: "Platform rules still apply",
          paragraphs: [
            "Social networks set their own rules about engagement and accounts. AuraBoost cannot override those rules and does not guarantee that a platform will not act on an account. You are responsible for deciding whether a service is appropriate for your account.",
          ],
        },
        {
          heading: "What happens if this policy is broken",
          bullets: [
            "The affected order may be cancelled without refund where the content or link is clearly prohibited.",
            "An account may be restricted or suspended for serious or repeated breaches.",
            "Where required by law, relevant information may be reported to the appropriate authority.",
          ],
          pending: true,
        },
        {
          heading: "Reporting abuse",
          paragraphs: [
            "If you believe an AuraBoost account is being used for something prohibited, send the details through the contact form with the subject “Report a problem”. Reports are reviewed confidentially.",
          ],
        },
      ]}
    />
  );
}
