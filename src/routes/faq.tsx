import { createFileRoute } from "@tanstack/react-router";
import { HelpCentre } from "@/components/site/HelpCentre";
import { FAQ_CATEGORIES } from "@/content/faq";
import { breadcrumbSchema, faqSchema, seoHead } from "@/lib/seo";

// Only confirmed answers are exposed as FAQ structured data.
const CONFIRMED_FAQS = FAQ_CATEGORIES.flatMap((category) => category.items)
  .filter((item) => !item.pending && !item.answer.includes("[Policy detail"))
  .map((item) => ({ question: item.question, answer: item.answer }));

export const Route = createFileRoute("/faq")({
  head: () =>
    seoHead({
      title: "Help Centre & SMM FAQ | AuraBoost",
      description:
        "Answers about AuraBoost accounts, ordering social media services, wallet funding, payments, refunds and support, organised by topic and searchable.",
      path: "/faq",
      graph: [
        breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Help centre", path: "/faq" }]),
        faqSchema(CONFIRMED_FAQS, "/faq"),
      ],
    }),
  component: HelpCentre,
});
