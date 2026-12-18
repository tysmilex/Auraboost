import { createFileRoute } from "@tanstack/react-router";
import { PolicyPage } from "@/components/site/PolicyPage";
import { seoHead } from "@/lib/seo";

export const Route = createFileRoute("/privacy-policy")({
  head: () =>
    seoHead({
      title: "Privacy Policy | AuraBoost",
      description: "What data AuraBoost collects, why it is collected, how it is stored and how your account information is protected.",
      path: "/privacy-policy",
    }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <PolicyPage
      eyebrow="Legal"
      title="Privacy Policy"
      intro="This policy describes the information AuraBoost actually collects to run your account, process orders and answer support messages, and nothing beyond that."
      updated="3 December 2026"
      pendingNote="The data controller's registered details and the retention period for closed accounts are still to be confirmed. They are marked below and will be completed once verified."
      sections={[
        {
          heading: "Who is responsible for your data",
          paragraphs: [
            "AuraBoost is responsible for the personal data described in this policy. The registered business name and contact address appear in the footer once verified; the contact form reaches the same team in the meantime.",
          ],
          pending: true,
        },
        {
          heading: "What we collect",
          bullets: [
            "Account data: your email address, display name and the contact details you add to your profile.",
            "Order data: the links you submit, the service ordered, quantity, price and status.",
            "Wallet data: balance and a record of credits and charges.",
            "Support data: messages you send through the contact form or a support request, including any order reference you include.",
            "Technical data needed to operate the site securely, such as the IP address used when submitting a form (used for rate limiting and abuse prevention).",
          ],
        },
        {
          heading: "What we do not collect",
          bullets: [
            "We do not ask for your social media passwords or two-factor codes.",
            "We do not store full card numbers; card payments, when enabled, are handled by the payment provider.",
            "We do not buy personal data from third parties.",
          ],
        },
        {
          heading: "Why we use it",
          bullets: [
            "To create and secure your account and sign you in.",
            "To calculate, place and track orders and to keep a correct wallet balance.",
            "To answer support messages and investigate problems with an order.",
            "To detect abuse, fraud and attempts to circumvent platform limits.",
            "To meet legal and accounting obligations.",
          ],
        },
        {
          heading: "Who processes it",
          paragraphs: [
            "AuraBoost uses service providers for hosting, database and authentication. Those providers process data on our instructions. Where an order is fulfilled through a supplier, only the link and quantity needed to deliver the order are shared, never your account credentials.",
            "The specific providers in use are listed in the project's deployment documentation and can be confirmed on request through the contact form.",
          ],
        },
        {
          heading: "Cookies and local storage",
          paragraphs: [
            "AuraBoost uses the storage needed to keep you signed in and to remember a display preference such as light or dark mode. It does not use advertising cookies.",
          ],
        },
        {
          heading: "How long we keep it",
          paragraphs: [
            "Account and order records are kept while your account is active, and afterwards for as long as needed to meet accounting and legal obligations. Support messages are kept so that a conversation can be followed up.",
            "The exact retention period for closed accounts is still being confirmed.",
          ],
          pending: true,
        },
        {
          heading: "Your choices",
          bullets: [
            "You can update your profile details from your account settings.",
            "You can ask for a copy of the personal data held about you.",
            "You can ask for your account to be closed, subject to records that must be retained by law.",
            "You can object to a particular use of your data by contacting support.",
          ],
        },
        {
          heading: "Security",
          paragraphs: [
            "Access to the database is restricted to the application and to administrators. Passwords are handled by the authentication provider and are never visible to AuraBoost staff. No system is perfectly secure, so if you believe your account has been compromised, change your password and contact support immediately.",
          ],
        },
        {
          heading: "Changes to this policy",
          paragraphs: [
            "This policy is updated when the way AuraBoost handles data changes. The date at the top of the page shows the current version.",
          ],
        },
      ]}
    />
  );
}
