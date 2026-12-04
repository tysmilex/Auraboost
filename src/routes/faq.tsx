import { createFileRoute } from "@tanstack/react-router";
import { HelpCentre } from "@/components/site/HelpCentre";

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "Help centre — AuraBoost" },
      {
        name: "description",
        content:
          "Answers about AuraBoost accounts, ordering, payments, wallet funding, refunds and support — organised by topic and searchable.",
      },
      { property: "og:title", content: "AuraBoost help centre" },
      {
        property: "og:description",
        content: "Searchable answers about accounts, orders, payments and refunds on AuraBoost.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HelpCentre,
});
