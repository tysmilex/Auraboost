import { createFileRoute } from "@tanstack/react-router";
import { PolicyPage } from "@/components/site/PolicyPage";
import { seoHead } from "@/lib/seo";
import { TERMS_DRAFT_NOTE, TERMS_INTRO, TERMS_SECTIONS, TERMS_UPDATED } from "@/content/terms";

export const Route = createFileRoute("/terms-of-service")({
  head: () =>
    seoHead({
      title: "Terms & Conditions | AuraBoost",
      description:
        "The terms that apply when you create an AuraBoost account, place an order and use the wallet, including order accuracy, delivery estimates and the refund review rules.",
      path: "/terms-of-service",
    }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <PolicyPage
      eyebrow="Legal"
      title="Terms & Conditions"
      intro={TERMS_INTRO}
      updated={TERMS_UPDATED}
      pendingNote={TERMS_DRAFT_NOTE}
      sections={TERMS_SECTIONS}
    />
  );
}
