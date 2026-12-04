import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/site/HomePage";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AuraBoost — Social media growth, made simple" },
      {
        name: "description",
        content:
          "AuraBoost is a social media marketing panel for creators, brands and resellers. Choose a platform, see the price, place an order and track it from your dashboard.",
      },
      { property: "og:title", content: "AuraBoost — Social media growth, made simple" },
      {
        property: "og:description",
        content:
          "Followers, likes, views and engagement for Instagram, TikTok, YouTube, X, Facebook and more — ordered and tracked from one dashboard.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});
