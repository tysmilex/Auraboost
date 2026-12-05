/**
 * Customer feedback shown on the homepage.
 *
 * IMPORTANT — these entries are SAMPLE CONTENT written to show the three social
 * formats (WhatsApp, X, Instagram) while real feedback is being collected.
 * They are labelled as illustrative in the UI and must never be presented as
 * verified customer endorsements.
 *
 * To publish real reviews: replace the array below with feedback a customer has
 * given permission to quote, keep `kind` to choose the presentation, and set
 * `SAMPLE_REVIEWS` to false so the illustrative notice disappears.
 */

export const SAMPLE_REVIEWS = true;

export type ReviewKind = "whatsapp" | "x" | "instagram";

export type WhatsAppMessage = {
  from: "customer" | "team";
  text: string;
  time?: string;
};

type BaseReview = {
  id: string;
  kind: ReviewKind;
  /** Country the customer writes from — shown as a small indicator. */
  country: string;
  name: string;
  /** Two initials used for the avatar. */
  initials: string;
  /** Stable avatar tint (solid colour, no gradients). */
  tint: string;
  handle?: string;
  time?: string;
};

export type WhatsAppReview = BaseReview & {
  kind: "whatsapp";
  messages: WhatsAppMessage[];
};

export type PostReview = BaseReview & {
  kind: "x" | "instagram";
  text: string;
};

export type Review = WhatsAppReview | PostReview;

export const REVIEWS: Review[] = [
  {
    id: "ng-chinedu",
    kind: "whatsapp",
    country: "Nigeria",
    name: "Chinedu O.",
    initials: "CO",
    tint: "#FF6A00",
    time: "14:02",
    messages: [
      { from: "customer", text: "Guy I just placed my first order on AuraBoost", time: "14:01" },
      { from: "customer", text: "The price showed before I paid, that's what made me try am", time: "14:02" },
      { from: "customer", text: "Let me see how the delivery goes, I'll come and report 😅", time: "14:02" },
    ],
  },
  {
    id: "ng-blessing",
    kind: "whatsapp",
    country: "Nigeria",
    name: "Blessing E.",
    initials: "BE",
    tint: "#B34700",
    time: "19:44",
    messages: [
      { from: "customer", text: "My order took longer than the time wey dem write o", time: "19:40" },
      { from: "customer", text: "But I opened a ticket and they replied same day", time: "19:42" },
      { from: "customer", text: "E don finish now, so no wahala", time: "19:44" },
    ],
  },
  {
    id: "gh-kwame",
    kind: "whatsapp",
    country: "Ghana",
    name: "Kwame A.",
    initials: "KA",
    tint: "#1F7A5C",
    time: "09:18",
    messages: [
      { from: "customer", text: "The wallet top up worked first try, which is honestly rare for me 😂", time: "09:16" },
      { from: "customer", text: "Order started small so I can see how it goes", time: "09:18" },
    ],
  },
  {
    id: "uk-daniel",
    kind: "whatsapp",
    country: "United Kingdom",
    name: "Daniel R.",
    initials: "DR",
    tint: "#2F5D8A",
    time: "21:07",
    messages: [
      { from: "customer", text: "Ordered from London, paid in naira, everything tracked in the dashboard", time: "21:05" },
      { from: "customer", text: "Took a bit longer than the estimate, but support kept me posted", time: "21:07" },
    ],
  },
  {
    id: "ng-tolu",
    kind: "x",
    country: "Nigeria",
    name: "Tolu A.",
    handle: "toluade_",
    initials: "TA",
    tint: "#111111",
    time: "2 Mar",
    text: "ordered tiktok views around 1am and it was already on processing before i slept. the dashboard actually shows what's happening instead of guessing",
  },
  {
    id: "ng-seyi",
    kind: "x",
    country: "Nigeria",
    name: "Seyi",
    handle: "seyi_dev",
    initials: "S",
    tint: "#333333",
    time: "18 Feb",
    text: "clean ui, ordering flow is straightforward. delivery on my weekend order was slower than the estimate shown but it did complete. would use again",
  },
  {
    id: "za-lerato",
    kind: "x",
    country: "South Africa",
    name: "Lerato M.",
    handle: "lerato_sa",
    initials: "LM",
    tint: "#7A3E8A",
    time: "5 Mar",
    text: "what i appreciate is seeing the price per 1k before checkout. no surprise charge at the end",
  },
  {
    id: "ca-marcus",
    kind: "x",
    country: "Canada",
    name: "Marcus D.",
    handle: "marcus_to",
    initials: "MD",
    tint: "#8A3B3B",
    time: "27 Feb",
    text: "support answered my ticket within a day when an order stalled. got it completed, no back and forth",
  },
  {
    id: "ng-amaka",
    kind: "instagram",
    country: "Nigeria",
    name: "amaka.builds",
    initials: "AB",
    tint: "#C2410C",
    time: "3d",
    text: "the mass order form is a lifesaver. dropped 6 links in one go. only thing i'd change is letting me save favourite services",
  },
  {
    id: "cm-mike",
    kind: "instagram",
    country: "Cameroon",
    name: "yaounde.mike",
    initials: "YM",
    tint: "#0F6B6B",
    time: "5d",
    text: "even on a small phone the dashboard is easy to use. ordered twice this month, both went through fine",
  },
  {
    id: "us-jae",
    kind: "instagram",
    country: "United States",
    name: "jae.streams",
    initials: "JS",
    tint: "#3B4FA8",
    time: "1w",
    text: "the order page is nicer than most panels i've used. would love a dark mode toggle on mobile though",
  },
];

export const REVIEW_NOTICE =
  "These are illustrative sample reviews showing the layout. They are not real customer endorsements — verified feedback replaces them as customers share it.";
