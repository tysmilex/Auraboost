/**
 * Customer feedback shown on the homepage.
 *
 * DEMO / PREVIEW CONTENT — the eight entries below are fictional examples
 * written to demonstrate the WhatsApp, Instagram, X and Facebook layouts.
 * They are labelled as demo content in the UI and must never be presented as
 * genuine customer testimonials. No follower counts, results or engagement
 * numbers are attached to them.
 *
 * To publish real feedback: replace `REVIEWS` with quotes a customer has given
 * permission to use (keeping two per platform keeps the grid balanced), then set
 * `SAMPLE_REVIEWS` to false so the demo notice disappears.
 */

export const SAMPLE_REVIEWS = true;

export type ReviewKind = "whatsapp" | "instagram" | "x" | "facebook";

export type Review = {
  id: string;
  /** Chooses which platform layout renders the review. */
  kind: ReviewKind;
  /** Customer's full name. */
  name: string;
  /** Public username / handle. */
  handle: string;
  country: string;
  /** Country flag emoji, shown next to the country name. */
  flag: string;
  /** Two initials used when no profile photo is supplied. */
  initials: string;
  /** Stable avatar tint (solid colour, no gradients). */
  tint: string;
  /** Optional profile photo URL. Falls back to an initials avatar. */
  avatar?: string;
  time: string;
  text: string;
};

export const REVIEWS: Review[] = [
  {
    id: "wa-chinedu-okafor",
    kind: "whatsapp",
    name: "Chinedu Okafor",
    handle: "@chinedu.okafor",
    country: "Nigeria",
    flag: "🇳🇬",
    initials: "CO",
    tint: "#FF6A00",
    time: "09:14",
    text: "I've been using AuraBoost for my Instagram page and honestly, the experience has been good. Ordering is straightforward and I like how easy it is to navigate the website. No unnecessary stress.",
  },
  {
    id: "wa-ama-mensah",
    kind: "whatsapp",
    name: "Ama Mensah",
    handle: "@ama.mensah",
    country: "Ghana",
    flag: "🇬🇭",
    initials: "AM",
    tint: "#1F7A5C",
    time: "17:26",
    text: "I like how simple the platform is. You can easily find what you're looking for without getting confused. The ordering process is also quite straightforward.",
  },
  {
    id: "ig-esther-okonkwo",
    kind: "instagram",
    name: "Esther Okonkwo",
    handle: "@esther.creates",
    country: "Nigeria",
    flag: "🇳🇬",
    initials: "EO",
    tint: "#C2410C",
    time: "2d",
    text: "Finally, a website where I can easily find different social media services without jumping between multiple platforms. Love the simple layout! ❤️",
  },
  {
    id: "ig-lerato-nkosi",
    kind: "instagram",
    name: "Lerato Nkosi",
    handle: "@lerato.nkosi",
    country: "South Africa",
    flag: "🇿🇦",
    initials: "LN",
    tint: "#7A3E8A",
    time: "5d",
    text: "Clean website, easy ordering process and a good selection of services. Would definitely like to see more features in the future.",
  },
  {
    id: "x-daniel-adebayo",
    kind: "x",
    name: "Daniel Adebayo",
    handle: "@danielbuilds",
    country: "Nigeria",
    flag: "🇳🇬",
    initials: "DA",
    tint: "#111111",
    time: "4 Mar",
    text: "Been checking out AuraBoost. The website is actually easy to use. You can find the services, place your order and monitor things without too much hassle. Pretty straightforward.",
  },
  {
    id: "x-james-richardson",
    kind: "x",
    name: "James Richardson",
    handle: "@jrichardson",
    country: "United Kingdom",
    flag: "🇬🇧",
    initials: "JR",
    tint: "#2F5D8A",
    time: "1 Mar",
    text: "Had a look at AuraBoost recently. The range of social media services is interesting, and the website is relatively easy to navigate.",
  },
  {
    id: "fb-precious-eze",
    kind: "facebook",
    name: "Precious Eze",
    handle: "@precious.eze",
    country: "Nigeria",
    flag: "🇳🇬",
    initials: "PE",
    tint: "#3B4FA8",
    time: "22 Feb",
    text: "My first order wasn't as fast as I expected, but I eventually got assistance. I think the platform has potential. Hopefully, they keep improving the service.",
  },
  {
    id: "fb-michael-carter",
    kind: "facebook",
    name: "Michael Carter",
    handle: "@mikecreates",
    country: "United States",
    flag: "🇺🇸",
    initials: "MC",
    tint: "#0F6B6B",
    time: "19 Feb",
    text: "I like platforms that keep things simple. AuraBoost has a clean layout and makes it easy to browse different social media services.",
  },
];

export const REVIEW_NOTICE =
  "Demo content: these eight entries are fictional examples showing the layout for WhatsApp, Instagram, X and Facebook. They are not real customers, and no review here is a verified testimonial or a promise of results.";
