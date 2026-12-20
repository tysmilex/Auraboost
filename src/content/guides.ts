/**
 * Educational guides for the public Learn section.
 * Each guide is original, practical content about SMM panels and social media
 * engagement. Published and modified dates reflect the first release.
 */

export type GuideSection = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
};

export type Guide = {
  slug: string;
  /** SEO <title>. */
  title: string;
  /** Meta description. */
  description: string;
  /** Visible H1. */
  h1: string;
  /** Short summary for the Learn index and cards. */
  summary: string;
  published: string;
  modified: string;
  readingMinutes: number;
  sections: GuideSection[];
  faqs?: { question: string; answer: string }[];
  /** Slugs of related service landing pages. */
  relatedServices: string[];
  /** Slugs of related guides. */
  relatedGuides: string[];
};

export const GUIDES: Guide[] = [
  {
    slug: "what-is-an-smm-panel",
    title: "What Is an SMM Panel? A Clear Guide for Beginners – AuraBoost",
    description:
      "Learn what an SMM panel is, how a social media marketing panel works, what services it offers and how to use one safely for Instagram, TikTok and YouTube.",
    h1: "What Is an SMM Panel?",
    summary:
      "A plain-language explanation of social media marketing panels, how they work and what to check before using one.",
    published: "2026-12-18",
    modified: "2026-12-18",
    readingMinutes: 5,
    sections: [
      {
        heading: "The short answer",
        paragraphs: [
          "An SMM panel, or social media marketing panel, is a website where you can buy social media services from one account. The services are usually engagement-related: followers, likes, views, comments or shares for platforms such as Instagram, TikTok, YouTube and X.",
          "Instead of contacting several suppliers, you open one dashboard, choose a service, check the price and submit the public link to the profile, post or video you want to support. The panel charges your wallet balance and sends the order for delivery.",
        ],
      },
      {
        heading: "How an SMM panel works",
        paragraphs: [
          "Most panels follow the same steps, even when they look different on the surface:",
        ],
        bullets: [
          "You create an account and keep a wallet balance for orders.",
          "You choose a platform, then a service from a list that shows the price per 1,000 and the quantity limits.",
          "You paste a public link, for example a profile, post or video link, and set the quantity.",
          "The panel charges the wallet and shows the order with a status such as pending, processing or completed.",
          "Delivery is handled by the panel or its suppliers, and the count on the social network changes as the order is processed.",
        ],
      },
      {
        heading: "What services do SMM panels offer?",
        paragraphs: [
          "The exact list changes from panel to panel. On AuraBoost, the live catalogue includes Instagram followers, likes, views, comments, saves and story impressions; TikTok followers, likes, views, shares and comments; and YouTube views, Shorts views, subscribers, likes and watch time. Other networks such as X, Facebook and Telegram are also listed.",
          "Each service can have different delivery speeds, quantity limits and refill terms. Two services for the same platform may be aimed at different goals: a cheaper option might be slower, while a more expensive option might include a refill period if counts drop.",
        ],
      },
      {
        heading: "Why people use an SMM panel",
        paragraphs: [
          "For many creators and small businesses, the first challenge is social proof. A new profile with very few followers or likes can be overlooked, even when the content is good. An SMM panel offers a direct way to add engagement while a real audience grows.",
          "Resellers and agencies also use panels to manage work for several clients from one place. Instead of opening a supplier account for each service, they keep the orders, wallet and order history in one dashboard.",
        ],
      },
      {
        heading: "What to check before you use one",
        bullets: [
          "Clear pricing: the price per 1,000, minimum and maximum quantity should be visible before you order.",
          "Order tracking: every purchase should have a status and history you can check.",
          "Support: there should be a clear way to ask about a specific order.",
          "Safety: a legitimate panel never needs your social media password or two-step codes.",
          "Honest claims: be cautious of any service that promises virality, guaranteed sales or instant permanent growth.",
        ],
      },
      {
        heading: "A realistic view of results",
        paragraphs: [
          "SMM panel services affect counts and engagement on a profile, post or video. They do not make content better and they cannot control how a platform's algorithm treats an account. Treat them as one tool in a wider plan that includes regular posting, clear messaging and genuine audience interaction.",
        ],
      },
    ],
    faqs: [
      {
        question: "Is an SMM panel the same as social media management?",
        answer:
          "No. Social media management covers planning, creating and publishing content on your behalf. An SMM panel is a self-service shop for engagement services such as followers, likes and views. AuraBoost is the second kind.",
      },
      {
        question: "Do I need technical skills to use one?",
        answer:
          "No. If you can copy a public link and fill in a quantity, you can use an SMM panel. You only need an account, a small wallet balance and the public link for what you want to support.",
      },
    ],
    relatedServices: ["smm-panel", "social-media-marketing-services", "buy-instagram-followers"],
    relatedGuides: ["how-to-choose-an-smm-panel", "understanding-social-media-marketing-services", "smm-panel-faq"],
  },
  {
    slug: "how-instagram-followers-services-work",
    title: "How Do Instagram Followers Services Work? – AuraBoost",
    description:
      "Understand how Instagram follower services work, what delivery speed and refill terms mean, and how to order Instagram followers safely from an SMM panel.",
    h1: "How Do Instagram Followers Services Work?",
    summary:
      "How follower orders are delivered, what refill periods mean and how to choose a service that fits your account.",
    published: "2026-12-18",
    modified: "2026-12-18",
    readingMinutes: 5,
    sections: [
      {
        heading: "What an Instagram follower service does",
        paragraphs: [
          "An Instagram follower service adds new accounts to the follower list of an Instagram profile. You give the service a public link to the profile, choose a quantity and place the order. The panel passes the order to the delivery process, and the follower count starts to rise.",
          "The profile needs to be public so the service can see it. You never need to give your password, and you should never share your login details or two-step codes with any panel or website.",
        ],
      },
      {
        heading: "Delivery speed and quantity",
        paragraphs: [
          "Follower services often deliver in stages rather than all at once. A service listed as delivering a few thousand per day might send the first followers within an hour and finish later. Larger orders can take longer than small ones, even on the same service.",
          "Each listing in the AuraBoost catalogue shows a minimum and maximum quantity plus an estimated speed or delivery description where the provider supplies one. Read the description before you order so you know what to expect.",
        ],
      },
      {
        heading: "Refill terms explained",
        paragraphs: [
          "Some follower services include a refill period, for example 15 or 30 days. If followers drop during that time, the service can add replacements. Other services have no refill, and some use accounts that may drop over time.",
          "A service with a refill period often costs more per 1,000 than a no-refill service. That is not automatically a bad deal: if the refill period covers the time you care about, it can be better value than replacing the order yourself.",
        ],
      },
      {
        heading: "Why follower counts can change",
        paragraphs: [
          "Follower counts on Instagram are not fixed. Accounts can be removed, deleted or deactivated, and Instagram may clean up inactive or suspicious accounts over time. Changes also happen naturally when real followers unfollow.",
          "That is why terms such as delivery speed, refill period and drop rate matter more than the headline price alone. Check the order status, wait for it to show completed, then compare the count with the quantity you ordered.",
        ],
      },
      {
        heading: "Steps to order safely",
        bullets: [
          "Use an account you own or have permission to manage.",
          "Choose a service that matches your goal: slower with refill, or faster and cheaper without refill.",
          "Read the link type: most follower services need your public profile link.",
          "Start with a smaller quantity if you are testing a profile or a new service.",
          "Record the order reference so support can help quickly if something looks wrong.",
        ],
      },
      {
        heading: "What followers can and cannot do",
        paragraphs: [
          "More followers can make a profile look more established, which may help a visitor decide to follow. They do not mean those followers will watch every story or buy every product. Real growth still comes from content, consistency and a clear reason to follow.",
        ],
      },
    ],
    faqs: [
      {
        question: "Does a follower order need my Instagram password?",
        answer:
          "No. Follower services use the public link to your profile. Anyone who asks for your password or two-step code is not following the usual SMM panel process.",
      },
      {
        question: "What happens if followers drop after delivery?",
        answer:
          "If the service includes a refill period, open a support request from the completed order within that period and describe the drop. For services without a refill, the listing says so before you buy.",
      },
      {
        question: "Can I choose the country of followers?",
        answer:
          "Some targeted follower services are listed for specific regions. Open the live catalogue and read each listing to see whether a targeted option is available for your platform.",
      },
    ],
    relatedServices: ["buy-instagram-followers", "smm-panel", "buy-tiktok-followers"],
    relatedGuides: ["instagram-followers-vs-instagram-likes", "understanding-instagram-engagement", "how-to-choose-an-smm-panel"],
  },
  {
    slug: "understanding-instagram-engagement",
    title: "Understanding Instagram Engagement: Likes and Views – AuraBoost",
    description:
      "Learn what Instagram engagement means, how likes, comments, saves, shares and views differ, and how to build a balanced engagement mix for your content.",
    h1: "Understanding Instagram Engagement",
    summary:
      "A guide to the engagement signals on Instagram and how to use them together with your content.",
    published: "2026-12-18",
    modified: "2026-12-18",
    readingMinutes: 6,
    sections: [
      {
        heading: "What engagement means on Instagram",
        paragraphs: [
          "Engagement is the set of actions people take on your content: liking a post, watching a Reel, commenting, saving a post for later, sharing it with a friend or visiting your profile. Instagram uses these signals, together with other information, to decide who else might see your content.",
          "For a business or creator, engagement is also social proof. A post with likes, comments and views looks active, which gives new visitors a reason to pay attention.",
        ],
      },
      {
        heading: "The main engagement signals",
        bullets: [
          "Likes: a quick sign that someone enjoyed a photo, carousel or Reel.",
          "Comments: a stronger signal, especially when the comment is written by a real person and gets replies.",
          "Saves: people save posts they want to return to, such as tips, recipes, guides or product ideas.",
          "Shares: sending a post to friends or posting it to a story, which can bring new visitors to your profile.",
          "Views: the number of times a Reel or video was watched, which shows whether the content holds attention.",
          "Profile visits and follows: the step from discovering a post to checking out the account.",
        ],
      },
      {
        heading: "Why no single number tells the whole story",
        paragraphs: [
          "A post can have many likes and few saves, or many views and few likes. Neither is automatically better. A funny Reel might get views and shares, while a step-by-step carousel might get saves. What matters is whether the engagement matches your goal.",
          "Look at a group of posts rather than one at a time. If views are rising but profile visits are flat, your content may be entertaining without showing people why they should follow. If saves are high but follows are low, your profile and bio can be the missing step.",
        ],
      },
      {
        heading: "Building a balanced engagement mix",
        paragraphs: [
          "Start with content that answers a real question or shows something useful. Then use engagement services to support the posts that already perform best. On AuraBoost you can order Instagram likes, views, followers, saves and comments as separate services, so you choose the mix yourself.",
          "For a new post, likes can make it look active early. For a Reel, views and likes together look more complete than one number on its own. For a profile, a steady follower base and likes on recent posts make the account look consistent.",
        ],
      },
      {
        heading: "Mistakes to avoid",
        bullets: [
          "Ordering several services to the same post at the same moment: wait for one order to finish first.",
          "Using a panel on private accounts where the public link cannot be viewed.",
          "Chasing the cheapest listing without checking refill terms and delivery speed.",
          "Buying engagement on accounts you do not own or have permission to promote.",
          "Expecting purchased engagement to replace real content and community interaction.",
        ],
      },
      {
        heading: "Measure what changes",
        paragraphs: [
          "Check Instagram's own insights to see how real followers respond over time: reach, profile visits and follows. Use those numbers to decide what content to keep making, and use engagement services to support the right posts, not as a substitute for learning what your audience likes.",
        ],
      },
    ],
    faqs: [
      {
        question: "Do saves and shares matter more than likes?",
        answer:
          "They are different signals. Saves and shares often show that people found a post useful, while likes are quicker to give. Which matters more depends on your goal and the type of content you post.",
      },
      {
        question: "Can I buy Instagram views without likes?",
        answer:
          "Yes. Views and likes are separate services on AuraBoost. You can order whichever combination fits the post or Reel you want to support.",
      },
    ],
    relatedServices: ["buy-instagram-likes", "buy-instagram-views", "buy-instagram-followers"],
    relatedGuides: ["instagram-followers-vs-instagram-likes", "understanding-social-media-marketing-services", "what-is-an-smm-panel"],
  },
  {
    slug: "how-to-choose-an-smm-panel",
    title: "How to Choose an SMM Panel: 8 Things to Compare – AuraBoost",
    description:
      "A practical checklist for choosing an SMM panel: pricing per 1,000, refill terms, delivery speed, order tracking, support, safety and honest claims.",
    h1: "How to Choose an SMM Panel",
    summary:
      "Eight practical checks to compare SMM panels on value, reliability, safety and honest promises.",
    published: "2026-12-18",
    modified: "2026-12-18",
    readingMinutes: 6,
    sections: [
      {
        heading: "Start with the service list, not the logo",
        paragraphs: [
          "Many SMM panels look similar at first glance. The differences show up in the details of each service. Before you add money to any wallet, open a few listings and read them carefully.",
        ],
      },
      {
        heading: "1. Price per 1,000 and minimum order",
        paragraphs: [
          "Compare prices per 1,000 units rather than the price of one package. Check the minimum order too: a low price per 1,000 is less useful if you must buy a huge package at once. A panel that shows both clearly is easier to judge.",
        ],
      },
      {
        heading: "2. Refill terms",
        paragraphs: [
          "A refill period means the service will replace drops within a set time, such as 30 days. Compare the refill length with the price. A slightly more expensive service with a 30-day refill can be better value for a profile you want to keep stable.",
        ],
      },
      {
        heading: "3. Delivery speed",
        paragraphs: [
          "Every platform has its own pace, and very fast delivery is not always better. Read the estimated speed on each listing and decide whether a steady delivery fits your account better than a sudden jump.",
        ],
      },
      {
        heading: "4. Quantity limits and link type",
        paragraphs: [
          "A useful panel tells you the minimum and maximum quantity and exactly what link the service expects: a profile, a post, a Reel, a video or a channel. Clear instructions prevent failed orders and wasted time.",
        ],
      },
      {
        heading: "5. Order tracking and history",
        paragraphs: [
          "After you pay, you should be able to see the order status: pending, processing, completed or cancelled. A history of past orders and wallet transactions helps you keep records and spot problems quickly.",
        ],
      },
      {
        heading: "6. Support for a specific order",
        paragraphs: [
          "The best support is attached to the order itself. If you can open a request from an order and keep the conversation with its reference, you avoid repeating information. Check how support works before you need it.",
        ],
      },
      {
        heading: "7. Safety and account access",
        paragraphs: [
          "A panel should only need a public link and a quantity. It should never ask for your social media password, two-step code or recovery email. If a site asks for those, leave it.",
        ],
      },
      {
        heading: "8. Honest claims",
        paragraphs: [
          "Be careful with panels that promise viral reach, guaranteed sales or permanently real followers. No provider can guarantee how a platform's algorithm will treat your account. A trustworthy panel explains what a service does and shows clear terms instead of big promises.",
        ],
      },
      {
        heading: "Try small before you scale",
        paragraphs: [
          "Once you shortlist a panel, test it with one small order on a service you understand. Check how fast it starts, whether the status updates, and how the count looks after the order completes. If the small order works well, scale up. On AuraBoost, every order and transaction is recorded in your account so you can compare over time.",
        ],
      },
    ],
    faqs: [
      {
        question: "Is the cheapest SMM panel always the best value?",
        answer:
          "Not always. A cheap service without a refill or with very poor delivery can cost more over time. Compare price per 1,000 with refill terms, speed and tracking.",
      },
      {
        question: "How do I test a new SMM panel safely?",
        answer:
          "Add a small amount to your wallet, place one small order on a service whose listing you understand, and check the delivery and order status before you spend more.",
      },
    ],
    relatedServices: ["smm-panel", "social-media-marketing-services", "buy-instagram-followers"],
    relatedGuides: ["what-is-an-smm-panel", "smm-panel-faq", "how-instagram-followers-services-work"],
  },
  {
    slug: "instagram-followers-vs-instagram-likes",
    title: "Instagram Followers vs Likes: What to Buy First? – AuraBoost",
    description:
      "Compare Instagram followers and Instagram likes: what each one signals, when each is useful and how to combine them for a profile that looks balanced.",
    h1: "Instagram Followers vs Instagram Likes",
    summary:
      "What each metric does, when to prioritise one over the other and how they work together.",
    published: "2026-12-18",
    modified: "2026-12-18",
    readingMinutes: 5,
    sections: [
      {
        heading: "Two different signals",
        paragraphs: [
          "Instagram followers and Instagram likes measure different things. Followers belong to the profile: they show how many accounts chose to follow you. Likes belong to a single post or Reel: they show how many accounts liked that piece of content.",
          "A profile can have many followers and weak likes on recent posts, or a smaller following with strong likes on every post. Visitors notice both, but in different places.",
        ],
      },
      {
        heading: "What Instagram followers are good for",
        bullets: [
          "Making a new or quiet profile look more established.",
          "Supporting a brand page before a launch or campaign.",
          "Showing social proof next to your bio and content.",
          "Giving a creator account a stronger base for partnerships.",
        ],
        paragraphs: [
          "Followers are a long-term number. They stay on the profile unless they unfollow or the accounts are removed. Because of that, check refill terms before ordering a large quantity.",
        ],
      },
      {
        heading: "What Instagram likes are good for",
        bullets: [
          "Making a new post or Reel look active in its first hours.",
          "Supporting a specific product launch or announcement.",
          "Keeping recent posts looking consistent when you publish often.",
          "Combining with views on Reels so videos show several signals.",
        ],
        paragraphs: [
          "Likes are tied to content. They are useful when you want a specific post to stand out or when you want visitors to see activity across your recent grid.",
        ],
      },
      {
        heading: "Which should you buy first?",
        paragraphs: [
          "If your profile is new and has very few followers, start with followers. A visitor who lands on a post often checks the profile, and a small follower base can make the account look more credible.",
          "If you already have a reasonable following but your recent posts look quiet, likes are the better first step. They show activity where people are already looking.",
          "For a new campaign, many creators use both: a modest follower order for the profile and likes on the posts or Reels that matter most for the campaign.",
        ],
      },
      {
        heading: "Keeping the profile balanced",
        paragraphs: [
          "The most convincing accounts look consistent: a steady follower count, likes on recent posts and views on video content. When one number is very high and the others are very low, the profile can look out of balance.",
          "On AuraBoost you can order Instagram followers, likes and views as separate services, so you can match the mix to the profile's current state. Start with a smaller order, check how the profile looks, then adjust.",
        ],
      },
    ],
    faqs: [
      {
        question: "Should I buy followers or likes on a brand new Instagram account?",
        answer:
          "Followers are usually the first step for a new profile because visitors check the follower count. Once posts are published, add likes to the posts you want people to notice.",
      },
      {
        question: "Do likes come from the same accounts as followers?",
        answer:
          "They are separate orders and services. AuraBoost handles Instagram followers and Instagram likes separately, and each has its own listing, limits and delivery details.",
      },
    ],
    relatedServices: ["buy-instagram-followers", "buy-instagram-likes", "buy-instagram-views"],
    relatedGuides: ["how-instagram-followers-services-work", "understanding-instagram-engagement", "how-to-choose-an-smm-panel"],
  },
  {
    slug: "understanding-social-media-marketing-services",
    title: "Understanding Social Media Marketing Services – AuraBoost",
    description:
      "Learn how social media marketing services fit together: content, advertising, community management and engagement services, and where an SMM panel fits.",
    h1: "Understanding Social Media Marketing Services",
    summary:
      "How content, ads, community management and engagement services fit together in a social media plan.",
    published: "2026-12-18",
    modified: "2026-12-18",
    readingMinutes: 6,
    sections: [
      {
        heading: "What the term covers",
        paragraphs: [
          "Social media marketing services is a broad term. It can describe the strategy, content, advertising, community management and engagement work that helps a brand or creator grow on social platforms. Different providers focus on different parts.",
          "AuraBoost provides social media engagement services: followers, likes, views and similar actions for profiles, posts and videos. It is a self-service panel, not an agency that runs your whole marketing plan.",
        ],
      },
      {
        heading: "The four main areas",
        bullets: [
          "Content: planning and publishing posts, Reels, videos and stories that your audience finds useful or entertaining.",
          "Paid advertising: paying a platform to show your content to a chosen audience.",
          "Community management: replying to comments and messages and building real relationships.",
          "Engagement services: adding followers, likes or views through a panel to support the look and social proof of an account.",
        ],
      },
      {
        heading: "Where engagement services fit",
        paragraphs: [
          "Engagement services work best as support for the other areas. If you publish good content, add paid ads or invite real followers, an engagement service can help the account look active while it grows. If the content is weak or the profile is confusing, adding numbers rarely fixes the problem.",
          "Think of it like a shop: the products and service are the reason people buy, and a tidy storefront helps them take the shop seriously. Followers, likes and views are part of the storefront.",
        ],
      },
      {
        heading: "Choosing the right service for a goal",
        bullets: [
          "Launching a new profile? Start with followers and a consistent set of posts.",
          "Promoting a single post or Reel? Use likes and views on that content.",
          "Building a YouTube channel? Combine video views with a strong thumbnail and title.",
          "Running a TikTok account? Match follower orders with likes on the videos that perform best.",
          "Managing client accounts? Use one panel dashboard with clear records for each order.",
        ],
      },
      {
        heading: "What engagement services cannot do",
        paragraphs: [
          "They cannot guarantee that another person will buy from you, follow you back or watch your next video. They cannot change an algorithm or make a weak offer attractive. Any provider that promises those outcomes is overstating what a service can do.",
          "A realistic plan combines content you are proud of, a clear profile and offer, and engagement services used carefully where they add the most value.",
        ],
      },
      {
        heading: "Keeping records",
        paragraphs: [
          "If you use engagement services regularly, keep track of what you ordered and when. AuraBoost records each order and its status, plus every wallet transaction, so you can see your spend and compare results over time.",
        ],
      },
    ],
    faqs: [
      {
        question: "Does AuraBoost run ads or manage my social accounts?",
        answer:
          "No. AuraBoost is a self-service SMM panel for engagement services such as followers, likes and views. You keep control of your accounts and choose each order yourself.",
      },
      {
        question: "Which platforms can AuraBoost help with?",
        answer:
          "The live catalogue includes Instagram, TikTok, YouTube, X, Facebook, Telegram and other platforms. The available services and prices are listed inside your account.",
      },
    ],
    relatedServices: ["social-media-marketing-services", "smm-panel", "buy-tiktok-followers"],
    relatedGuides: ["what-is-an-smm-panel", "how-to-choose-an-smm-panel", "instagram-followers-vs-instagram-likes"],
  },
  {
    slug: "smm-panel-faq",
    title: "SMM Panel FAQ: Common Questions Answered – AuraBoost",
    description:
      "Answers to common questions about SMM panels: safety, passwords, delivery, refills, wallets, refunds, reselling and how AuraBoost orders work.",
    h1: "Frequently Asked Questions About SMM Panels",
    summary:
      "Quick answers on safety, delivery, refills, payments and using an SMM panel responsibly.",
    published: "2026-12-18",
    modified: "2026-12-18",
    readingMinutes: 5,
    sections: [
      {
        heading: "How an SMM panel keeps your account safe",
        paragraphs: [
          "A panel only needs the public link to the profile, post or video you want to support. It does not need your username and password, your two-step verification codes or access to your email. If any website or person asks for those details, do not share them.",
        ],
      },
      {
        heading: "Payments and wallets",
        paragraphs: [
          "Most panels use a wallet. You add funds, orders are charged from the balance, and the transaction appears in your history. On AuraBoost, wallet transactions and order charges are kept in your account so you can check them at any time. Self-serve funding is paused for now; Wallet shows the real balance and points you to support for funding help.",
        ],
      },
      {
        heading: "Why do prices differ between services?",
        paragraphs: [
          "Even on the same platform, services differ by delivery speed, account quality, quantity limits and refill terms. A slower service with no refill can be cheaper than a faster service with a 30-day refill. Compare the details, not just the price per 1,000.",
        ],
      },
      {
        heading: "What the order statuses mean",
        bullets: [
          "Pending: the order was received and has not started yet.",
          "Processing: delivery is underway.",
          "Completed: the order has finished. Check the count against your order.",
          "Cancelled or refunded: the order could not be completed, and any refund is handled under the Refund Policy.",
        ],
      },
      {
        heading: "What if something goes wrong?",
        paragraphs: [
          "Wait until the order shows completed, then compare the delivered quantity with what you ordered. If it is short or does not appear, open a support request from that order. Include the order reference and a short description so support can check it quickly. Do not place a second order for the same link while the first is still running.",
        ],
      },
      {
        heading: "Can I use a panel for client accounts?",
        paragraphs: [
          "Yes, if you own the account or have permission from the account owner to promote it. Never submit someone else's profile or post without permission. Agencies and resellers often use one panel account with separate orders for each client.",
        ],
      },
      {
        heading: "Will an SMM panel guarantee growth?",
        paragraphs: [
          "No. A panel can deliver the engagement service you order, but it cannot control a platform's algorithm, guarantee followers or promise sales. Use these services as a support for good content and a clear offer.",
        ],
      },
    ],
    faqs: [
      {
        question: "Do I need to share my social media password with an SMM panel?",
        answer:
          "No. AuraBoost only uses public links for its services and never asks for your password, recovery codes or two-step verification codes.",
      },
      {
        question: "Can I cancel an order?",
        answer:
          "You can ask for cancellation while an order is still pending. Once processing has started, delivery may already be underway. Refund and cancellation rules are set out in the Refund & Cancellation Policy.",
      },
      {
        question: "Where can I see my past orders and payments?",
        answer:
          "Sign in and open Orders to see every order and its status, or Wallet to see your balance and transaction history. Each order keeps its own reference for support.",
      },
    ],
    relatedServices: ["smm-panel", "social-media-marketing-services", "buy-instagram-followers"],
    relatedGuides: ["what-is-an-smm-panel", "how-to-choose-an-smm-panel", "how-instagram-followers-services-work"],
  },
];

export function getGuide(slug: string): Guide | undefined {
  return GUIDES.find((entry) => entry.slug === slug);
}
