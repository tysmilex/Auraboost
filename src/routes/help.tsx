import { createFileRoute, redirect } from "@tanstack/react-router";

// /help and /faq showed the same help centre. Keep one indexable page.
export const Route = createFileRoute("/help")({
  beforeLoad: () => {
    throw redirect({ to: "/faq", statusCode: 301 });
  },
});
