/**
 * Content for the public service landing pages.
 *
 * Every service described here exists in the live AuraBoost catalogue
 * (products.is_active = true): Instagram followers, likes and views; TikTok
 * followers and likes; YouTube views. Copy avoids promises the platform does
 * not make (no "instant", no invented reviews or ratings).
 */

export type LandingSection = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
};

export type LandingFaq = {
  question: string;
  answer: string;
};

export type ServiceLanding = {
  slug: string;
  /** Short label used in breadcrumbs, cards and internal links. */
  name: string;
  /** What the page sells, shown in Service structured data. */
  serviceName: string;
  eyebrow: string;
  /** SEO <title>. */
  title: string;
  /** Meta description. */
  description: string;
  /** Visible H1. */
  h1: string;
  /** One or two sentence summary used on cards and at the top of the page. */
  summary: string;
  /** Longer opening paragraph under the H1. */
  intro: string;
  /** Main keyword this page targets (for reporting; not rendered as hidden text). */
  focusKeyword: string;
  /** Supporting searches covered naturally in the copy. */
  secondaryKeywords: string[];
  highlights: { title: string; body: string }[];
  sections: LandingSection[];
  faqs: LandingFaq[];
  /** Slugs of related landing pages. */
  related: string[];
  /** Slugs of related guides in content/guides.ts. */
  guides: string[];
};

export const SERVICE_LANDINGS: ServiceLanding[] = [
  {
    slug: "buy-instagram-followers",
    name: "Instagram Followers",
    serviceName: "Instagram Followers",
    eyebrow: "Instagram Followers",
    title: "Buy Instagram Followers | Affordable Instagram Followers – AuraBoost",
    description:
      "Buy Instagram followers on AuraBoost, an SMM panel with clear prices per 1,000, multiple follower packages and order tracking in one dashboard.",
    h1: "Buy Instagram Followers with Clear Prices and Order Tracking",
    summary:
      "Compare Instagram follower packages, check the refill terms and order from a wallet with a full order history.",
    intro:
      "AuraBoost is a social media marketing (SMM) panel where you can buy Instagram followers for a profile, a brand page or a creator account. Every follower service in the live catalogue shows its price per 1,000, its minimum and maximum quantity and its refill terms before you confirm anything.",
    focusKeyword: "buy Instagram followers",
    secondaryKeywords: [
      "best website to buy Instagram followers",
      "affordable Instagram followers",
      "Instagram followers panel",
      "real Instagram followers",
    ],
    highlights: [
      {
        title: "Several follower packages",
        body: "Choose from follower services with different delivery speeds, quantity limits and refill periods where the provider offers them.",
      },
      {
        title: "No Instagram password",
        body: "Orders only need your public profile link. AuraBoost never asks for your Instagram login or two-step codes.",
      },
      {
        title: "Wallet and order history",
        body: "Pay from one wallet balance and follow each order from pending to processing to completed in your dashboard.",
      },
      {
        title: "Built for creators and brands",
        body: "Use one account for Instagram, TikTok, YouTube and other platforms instead of opening separate panels.",
      },
    ],
    sections: [
      {
        heading: "Why buy Instagram followers from an SMM panel?",
        paragraphs: [
          "For many creators and small businesses, the follower count is the first thing a visitor notices. A profile with a stronger base can look more established, which may help turn a casual visitor into a follower, a customer or a brand partner. Buying followers is a way to add to that base without running a large advertising campaign.",
          "An SMM panel makes that practical. Instead of negotiating with several suppliers, you compare follower services in one list, see the price per 1,000 and the quantity range, then order in a few clicks. AuraBoost is built around that simple process.",
        ],
      },
      {
        heading: "What to check before you buy Instagram followers",
        paragraphs: [
          "Not every follower service is the same. Before you order, read the details on each listing:",
        ],
        bullets: [
          "Price per 1,000 and the minimum order size. Larger packages usually cost less per follower.",
          "Maximum quantity and delivery speed. A slower start gives you time to watch how an order behaves on your account.",
          "Refill terms. Some services offer a refill period, for example 30 days, if followers drop during that time.",
          "The link type the service needs. Most follower services ask for the public link to the Instagram profile.",
        ],
      },
      {
        heading: "How to order Instagram followers on AuraBoost",
        bullets: [
          "Create an AuraBoost account with your email address, or sign in if you already have one.",
          "Open New Order, choose Instagram and search the follower services in the live catalogue.",
          "Read the description, refill terms, minimum and maximum, then paste the public link to your profile.",
          "Enter the quantity, check the total charged from your wallet and confirm the order.",
          "Open Orders at any time to follow the status and see the quantity delivered.",
        ],
      },
      {
        heading: "Who is AuraBoost for?",
        paragraphs: [
          "AuraBoost serves creators, small businesses and resellers. If you manage one Instagram profile, you can order directly from your account. If you manage several client profiles, you can keep every order under one login and use the mass order form to submit several links at once.",
          "Follower counts are only one part of an Instagram strategy. Pair followers with likes, views and consistent content, and treat any purchased service as a supplement to the content you publish, not a replacement for it.",
        ],
      },
    ],
    faqs: [
      {
        question: "Is AuraBoost a good website to buy Instagram followers?",
        answer:
          "AuraBoost is an SMM panel that lists Instagram follower services from its live catalogue with the price per 1,000, minimum and maximum quantity and refill terms shown before you order. You pay from a wallet and can follow every order in your dashboard. Compare the listings and the terms to choose what fits your goal.",
      },
      {
        question: "Do I need to share my Instagram password?",
        answer:
          "No. Instagram follower services on AuraBoost use the public link to the profile you want to grow. Never share your Instagram password or two-step verification code with anyone.",
      },
      {
        question: "How quickly are Instagram followers delivered?",
        answer:
          "Delivery speed depends on the follower service you choose. Each listing describes its expected speed and limits. Larger quantities can take longer, and the order status in your dashboard shows progress from pending to processing to completed.",
      },
      {
        question: "Can I order affordable Instagram followers in small quantities?",
        answer:
          "Yes, each service has its own minimum and maximum quantity. Sort through the live catalogue to compare prices per 1,000 and start with the order size that fits your budget.",
      },
    ],
    related: ["buy-instagram-likes", "buy-instagram-views", "buy-tiktok-followers", "smm-panel"],
    guides: ["how-instagram-followers-services-work", "instagram-followers-vs-instagram-likes", "how-to-choose-an-smm-panel"],
  },
  {
    slug: "buy-instagram-likes",
    name: "Instagram Likes",
    serviceName: "Instagram Likes",
    eyebrow: "Instagram Likes",
    title: "Buy Instagram Likes | Likes with Refill Options – AuraBoost",
    description:
      "Buy Instagram likes on AuraBoost for posts, Reels and photos. Compare per-1,000 prices, auto likes and refill terms, then track every order in one dashboard.",
    h1: "Buy Instagram Likes for Posts, Reels and Photos",
    summary:
      "Add likes to new posts or set up auto likes, with clear prices per 1,000 and order tracking.",
    intro:
      "On Instagram, likes are one of the first signals people see on a post. AuraBoost lets you buy Instagram likes for photos, carousels, Reels and more, with several service types and clear rules shown on every listing so you know what you are ordering.",
    focusKeyword: "buy Instagram likes",
    secondaryKeywords: [
      "Instagram likes panel",
      "auto Instagram likes",
      "real Instagram likes",
      "cheap Instagram likes",
    ],
    highlights: [
      {
        title: "Likes for posts and Reels",
        body: "Pick a service that matches the post link you want to support and the quantity you need.",
      },
      {
        title: "Auto likes options",
        body: "Some services add likes automatically to the next posts you publish, so you can keep engagement steady.",
      },
      {
        title: "Refill terms shown up front",
        body: "Where a service includes a refill period, it appears in the listing before you place the order.",
      },
      {
        title: "Simple wallet checkout",
        body: "The total is calculated before you confirm and recorded in your transaction history.",
      },
    ],
    sections: [
      {
        heading: "Why likes matter on Instagram",
        paragraphs: [
          "Likes are a public sign that people enjoyed a post. They can make a new post look active and give visitors a reason to stop, read or watch. Many brands also look at likes when they judge how a creator's audience responds to sponsored content.",
          "Buying likes on a new post can help it look more established in its first hours. It works best when the post itself is useful or interesting, so the engagement you buy supports real attention instead of standing alone.",
        ],
      },
      {
        heading: "Types of Instagram likes you can order",
        bullets: [
          "Standard post likes for photos and carousels, with different speeds and refill terms.",
          "Auto likes that are delivered to the next posts you publish, useful for a consistent posting schedule.",
          "Targeted auto likes aimed at specific regions or account types, where those services are available.",
          "Reel and video likes, which can be paired with Instagram views for a fuller engagement mix.",
        ],
      },
      {
        heading: "How to buy Instagram likes on AuraBoost",
        bullets: [
          "Sign in or create your AuraBoost account.",
          "Open New Order, select Instagram and search for likes or auto likes.",
          "Read the listing to confirm whether it needs a post link or a profile link, the quantity range and any refill terms.",
          "Paste the public link, set the quantity and review the total.",
          "Confirm the order and follow its status under Orders.",
        ],
      },
      {
        heading: "Getting the best value from likes",
        paragraphs: [
          "Compare the price per 1,000 against the delivery speed and refill terms rather than price alone. A service with a refill option can be better value than the cheapest listing without one. If you are promoting a specific campaign, spread your orders across the posts that matter instead of putting everything on a single image.",
          "Combine likes with followers, views and comments to make the whole profile look active, and keep publishing content your audience cares about. Purchased engagement does not change how good a post is, but it can give good posts a better start.",
        ],
      },
    ],
    faqs: [
      {
        question: "Can I buy Instagram likes for a single post?",
        answer:
          "Yes. Most Instagram like services ask for the public link to the post, photo or Reel you want to support. Paste the link and choose the quantity before you confirm the order.",
      },
      {
        question: "What are Instagram auto likes?",
        answer:
          "Auto like services add likes automatically to the next posts you publish. They usually ask for your profile link instead of a single post link. Each listing explains the quantity limits and refill terms that apply.",
      },
      {
        question: "Will buying likes work with Reels?",
        answer:
          "AuraBoost lists Instagram Like services for posts and Reels, plus separate Instagram Views services for Reels and videos. Check the description of each service to confirm the link type it needs.",
      },
      {
        question: "Do Instagram likes help my reach?",
        answer:
          "Likes are a sign of engagement, and more engagement can make a post look more attractive to visitors. No service can guarantee that Instagram will recommend your content. Use likes as one part of a plan that includes good content and consistent posting.",
      },
    ],
    related: ["buy-instagram-followers", "buy-instagram-views", "buy-tiktok-likes", "social-media-marketing-services"],
    guides: ["instagram-followers-vs-instagram-likes", "understanding-instagram-engagement", "how-to-choose-an-smm-panel"],
  },
  {
    slug: "buy-instagram-views",
    name: "Instagram Views",
    serviceName: "Instagram Views",
    eyebrow: "Instagram Views",
    title: "Buy Instagram Views | Reels, Video and IGTV Views – AuraBoost",
    description:
      "Buy Instagram views on AuraBoost for Reels, videos and IGTV. Compare video and Reel view services, see prices per 1,000 and track orders in your dashboard.",
    h1: "Buy Instagram Views for Reels, Videos and IGTV",
    summary:
      "Give your Reels and videos a stronger start with view services that list speed, quantity limits and prices upfront.",
    intro:
      "Video is one of the main ways people discover accounts on Instagram. AuraBoost offers Instagram view services for Reels, videos and IGTV, so you can support a new post or a whole campaign from the same account you use for followers and likes.",
    focusKeyword: "buy Instagram views",
    secondaryKeywords: [
      "Instagram Reels views",
      "Instagram video views",
      "IGTV views",
      "Instagram views panel",
    ],
    highlights: [
      {
        title: "Reels and video views",
        body: "Choose from view services built for Reels, regular videos and IGTV listings.",
      },
      {
        title: "Clear quantity limits",
        body: "Every listing shows its minimum and maximum quantity so you can start with a small test order and scale up later.",
      },
      {
        title: "Combine views with likes",
        body: "Pair view services with Instagram likes so each video shows activity in several ways.",
      },
      {
        title: "Order history you can check",
        body: "Each order carries its own status and reference, making it easy to follow progress or ask support.",
      },
    ],
    sections: [
      {
        heading: "Why buy Instagram views?",
        paragraphs: [
          "Views tell visitors that a Reel or video has been watched. When a viewer sees a video has attention, they are more likely to watch it themselves. For creators and businesses, view services can help a new upload look more active while it finds its audience.",
          "Instagram view counts also appear on the profile's video tab. A steady mix of views can make the profile look more current, especially when you publish videos regularly.",
        ],
      },
      {
        heading: "Choose the right Instagram view service",
        bullets: [
          "Reels views: built for the Reels tab and short vertical videos.",
          "Video views: for regular feed videos and longer clips.",
          "IGTV views: for long-form vertical videos where the listing supports them.",
          "Auto views: services that add views to new posts automatically, where available.",
        ],
      },
      {
        heading: "How to order Instagram views",
        bullets: [
          "Create or open your AuraBoost account.",
          "Open New Order, choose Instagram and search for views.",
          "Confirm whether the service takes a Reel link, a post link or a profile link.",
          "Enter the number of views, check the price per 1,000 and the total, then confirm.",
          "Watch the order status under Orders until it shows completed.",
        ],
      },
      {
        heading: "Pairing views with the rest of your Instagram strategy",
        paragraphs: [
          "Views work best when they support content people actually want to watch. Keep Reels short, use a clear first frame and add a reason to watch to the end. When a video starts to get real attention, view services can help it look even stronger.",
          "You can also combine views with likes and followers. A post that has views, likes and a growing profile looks consistent, which is often more convincing than one number on its own.",
        ],
      },
    ],
    faqs: [
      {
        question: "Can I buy Instagram Reels views separately?",
        answer:
          "Yes. AuraBoost lists view services for Reels, regular videos and IGTV. Read each listing to confirm the link type it expects, for example a Reel link or a post link.",
      },
      {
        question: "Do purchased views count for my video?",
        answer:
          "The service delivers views to the video link you submit, and the count shows on that video. Delivery speed and any refill terms depend on the specific service you choose.",
      },
      {
        question: "What link should I paste for an Instagram video?",
        answer:
          "Most video services ask for the public link to the specific Reel or post you want views on. Paste the full link from Instagram's share menu. The listing description tells you if a profile link is needed instead.",
      },
      {
        question: "Should I order views and likes together?",
        answer:
          "Many customers do. Views and likes are separate services on AuraBoost, so you can order whichever mix fits your goal. Both appear in your order history for easy tracking.",
      },
    ],
    related: ["buy-instagram-likes", "buy-instagram-followers", "buy-youtube-views", "smm-panel"],
    guides: ["understanding-instagram-engagement", "how-to-choose-an-smm-panel", "what-is-an-smm-panel"],
  },
  {
    slug: "buy-tiktok-followers",
    name: "TikTok Followers",
    serviceName: "TikTok Followers",
    eyebrow: "TikTok Followers",
    title: "Buy TikTok Followers | TikTok Followers and Engagement – AuraBoost",
    description:
      "Buy TikTok followers on AuraBoost. Compare follower services, prices per 1,000 and quantity limits, and track every order from one social media panel.",
    h1: "Buy TikTok Followers and Build Your TikTok Audience",
    summary:
      "Compare TikTok follower services with different sizes and speeds, all from the same wallet and dashboard.",
    intro:
      "TikTok helps new creators get discovered quickly, and a stronger follower base can make that first impression better. AuraBoost lists TikTok follower services with different quantities and delivery options, so you can choose the package that matches your account.",
    focusKeyword: "buy TikTok followers",
    secondaryKeywords: [
      "TikTok engagement services",
      "TikTok followers panel",
      "TikTok followers cheap",
      "social media marketing panel",
    ],
    highlights: [
      {
        title: "TikTok follower packages",
        body: "Pick a follower service by quantity, price per 1,000 and the refill terms shown on its listing.",
      },
      {
        title: "Public profile link only",
        body: "No TikTok password is needed. Submit the public link to your TikTok profile.",
      },
      {
        title: "Other TikTok services too",
        body: "Add likes, views, shares and comments from the same account when you want a fuller engagement mix.",
      },
      {
        title: "One wallet for every platform",
        body: "Use the same balance for Instagram, YouTube and other networks in the catalogue.",
      },
    ],
    sections: [
      {
        heading: "Why buy TikTok followers?",
        paragraphs: [
          "TikTok shows new content to small test audiences first. A profile with more followers can look more established when those viewers visit it. For brands, a credible follower count can also make a partnership discussion easier.",
          "Buying followers does not replace making videos people enjoy. It works as a support under consistent content, helping your profile look active while you build a real audience.",
        ],
      },
      {
        heading: "What to review on each TikTok follower listing",
        bullets: [
          "Price per 1,000 and minimum order size.",
          "Maximum quantity and expected delivery speed.",
          "Whether the service offers a refill period or no refill at all.",
          "The link format: a TikTok profile link such as https://www.tiktok.com/@yourname.",
        ],
      },
      {
        heading: "How to order TikTok followers on AuraBoost",
        bullets: [
          "Create an account or sign in.",
          "Open New Order, select TikTok and search for follower services.",
          "Read the listing details, then paste your public TikTok profile link.",
          "Choose the quantity and review the total taken from your wallet.",
          "Confirm and follow the order under Orders.",
        ],
      },
      {
        heading: "Build a balanced TikTok presence",
        paragraphs: [
          "Followers are only one metric. TikTok also shows likes, comments, shares and video views. If you want a profile that looks consistent, combine a follower order with likes or views on the videos that matter most.",
          "Post on a regular schedule, reply to comments and keep your bio clear about what you offer. Bought followers help the look of your account; real content earns the engagement that keeps it growing.",
        ],
      },
    ],
    faqs: [
      {
        question: "Can I buy TikTok followers without my password?",
        answer:
          "Yes. TikTok follower services use the public link to your profile. Never give your TikTok password or verification code to any service.",
      },
      {
        question: "Are TikTok engagement services on AuraBoost only followers?",
        answer:
          "No. The live catalogue also includes TikTok likes, views, shares and comments where those services are available. You can order each one separately from the same account.",
      },
      {
        question: "How many TikTok followers can I order at once?",
        answer:
          "Each follower service has its own minimum and maximum quantity. Open the service listing in New Order to see the exact limits and price per 1,000 before you confirm.",
      },
      {
        question: "Do TikTok follower services offer refills?",
        answer:
          "Some do and some do not. The refill period is shown on each listing, so compare services before ordering. If a problem appears after delivery, open a support request from the order.",
      },
    ],
    related: ["buy-tiktok-likes", "buy-instagram-followers", "buy-youtube-views", "social-media-marketing-services"],
    guides: ["how-to-choose-an-smm-panel", "what-is-an-smm-panel", "understanding-social-media-marketing-services"],
  },
  {
    slug: "buy-tiktok-likes",
    name: "TikTok Likes",
    serviceName: "TikTok Likes",
    eyebrow: "TikTok Likes",
    title: "Buy TikTok Likes | TikTok Likes and Engagement Services – AuraBoost",
    description:
      "Buy TikTok likes on AuraBoost for your videos. Compare TikTok like services, prices per 1,000 and speed options, and follow every order in one dashboard.",
    h1: "Buy TikTok Likes to Support Your Videos",
    summary:
      "Add likes to individual TikTok videos with clear pricing, fast-ordering forms and order tracking.",
    intro:
      "Likes are a quick signal that a TikTok video is worth watching. AuraBoost offers TikTok like services for individual videos, with prices per 1,000 and quantity limits shown up front so you can support your best clips.",
    focusKeyword: "buy TikTok likes",
    secondaryKeywords: [
      "TikTok likes panel",
      "TikTok engagement services",
      "cheap TikTok likes",
      "TikTok likes for videos",
    ],
    highlights: [
      {
        title: "Likes for specific videos",
        body: "Send likes to the TikTok videos you choose by pasting the public video link.",
      },
      {
        title: "Different speed options",
        body: "Compare like services by delivery speed, quantity range and price per 1,000.",
      },
      {
        title: "Easy to combine",
        body: "Pair TikTok likes with followers or views to make a new video look active from the start.",
      },
      {
        title: "Clear order status",
        body: "Every order shows pending, processing or completed so you always know where it stands.",
      },
    ],
    sections: [
      {
        heading: "Why buy TikTok likes?",
        paragraphs: [
          "A new TikTok video starts with a small test audience. Likes from early viewers help it look worth watching to the next people who see it. Adding likes to a video you are also promoting can make the engagement look stronger and give viewers a reason to watch to the end.",
          "TikTok likes also show on the video itself and in your profile's video grid. A steady pattern of likes across recent uploads can make your account look more active.",
        ],
      },
      {
        heading: "Choosing a TikTok like service",
        bullets: [
          "Check the price per 1,000 and minimum order quantity.",
          "Look at the maximum quantity and expected delivery speed.",
          "Confirm the link type: most TikTok like services need the public link to the video.",
          "Compare services with a refill option, where available, against services without one.",
        ],
      },
      {
        heading: "How to buy TikTok likes on AuraBoost",
        bullets: [
          "Sign in to your AuraBoost account.",
          "Open New Order, choose TikTok and search for likes.",
          "Open the video in TikTok, copy its link from the share menu and paste it into the order form.",
          "Enter the quantity and review the total before confirming.",
          "Track delivery in Orders.",
        ],
      },
      {
        heading: "Making the most of TikTok likes",
        paragraphs: [
          "Likes work best on videos that have a clear hook and a reason to watch the whole clip. Keep your caption short, add relevant hashtags and reply to comments. Use likes to support the videos that already show the best retention, and test different styles over time.",
          "If you want a fuller engagement mix, combine likes with TikTok followers or video views. You can submit several video links with the mass order form when you want to support a whole batch.",
        ],
      },
    ],
    faqs: [
      {
        question: "What link do I need for TikTok likes?",
        answer:
          "Most TikTok like services ask for the public link to the specific video. Open the video, choose Share and copy the link, then paste it into the order form.",
      },
      {
        question: "Can I add TikTok likes to more than one video?",
        answer:
          "Yes. You can place separate orders for each video, or use the mass order form to submit several links together. Each order is tracked separately in your account.",
      },
      {
        question: "Do TikTok likes replace views or followers?",
        answer:
          "No. Likes are a separate service from followers and views. Many customers use a mix of likes and views on important videos, plus followers when they want the profile to look more established.",
      },
      {
        question: "Why does TikTok show a different like count?",
        answer:
          "TikTok may adjust counts as it updates. If an order is marked completed and the number looks lower than expected, open a support request from the order with the reference and a screenshot.",
      },
    ],
    related: ["buy-tiktok-followers", "buy-instagram-likes", "buy-youtube-views", "social-media-marketing-services"],
    guides: ["understanding-social-media-marketing-services", "how-to-choose-an-smm-panel", "what-is-an-smm-panel"],
  },
  {
    slug: "buy-youtube-views",
    name: "YouTube Views",
    serviceName: "YouTube Views",
    eyebrow: "YouTube Views",
    title: "Buy YouTube Views | YouTube and Shorts Views – AuraBoost",
    description:
      "Buy YouTube views on AuraBoost for videos, Shorts and live streams. Compare view services, prices per 1,000 and limits, then track every order in one dashboard.",
    h1: "Buy YouTube Views for Videos, Shorts and Live Streams",
    summary:
      "Compare YouTube view services for long-form videos, Shorts and live streams with transparent pricing.",
    intro:
      "On YouTube, a new video needs views to prove it is worth recommending. AuraBoost lists YouTube view services for standard videos, Shorts, live streams and watch time, giving you several ways to support your channel from one social media panel.",
    focusKeyword: "buy YouTube views",
    secondaryKeywords: [
      "YouTube Shorts views",
      "YouTube views panel",
      "YouTube watch time",
      "YouTube video views",
    ],
    highlights: [
      {
        title: "Views for different formats",
        body: "Choose view services for long-form videos, Shorts, live streams and premieres where listed.",
      },
      {
        title: "Watch time options",
        body: "Some listings offer watch time services for channels that need hours watched on their videos.",
      },
      {
        title: "Public link only",
        body: "No YouTube login is needed. Submit the public video or Shorts link.",
      },
      {
        title: "Track each order",
        body: "Follow progress under Orders and keep a record of every purchase in your wallet history.",
      },
    ],
    sections: [
      {
        heading: "Why buy YouTube views?",
        paragraphs: [
          "YouTube pays attention to how viewers respond to a video in its first days. A higher view count can make a video look more established and can encourage real viewers to click. For creators, more views can also make a channel look more serious to sponsors and collaborators.",
          "AuraBoost gives you access to several YouTube view services so you can match the service to the format: standard videos, Shorts and live streams each have different listings and limits.",
        ],
      },
      {
        heading: "Types of YouTube view services",
        bullets: [
          "Standard video views for long-form and regular uploads.",
          "YouTube Shorts views for short vertical clips.",
          "Live stream and premiere views for broadcasts and scheduled events.",
          "Watch time services where available, for channels building watch hours.",
        ],
      },
      {
        heading: "How to order YouTube views on AuraBoost",
        bullets: [
          "Create your AuraBoost account or sign in.",
          "Open New Order, select YouTube and search for views or Shorts views.",
          "Read the listing for the link type, delivery estimate and quantity limits.",
          "Paste the public video link, set the quantity and review the total.",
          "Confirm the order and follow its status under Orders.",
        ],
      },
      {
        heading: "Using views as part of a YouTube growth plan",
        paragraphs: [
          "Views alone do not make a channel succeed. Pair them with a strong thumbnail, a clear title and content that answers a real search. If a video gets real watch time from viewers, view services can help it look stronger while it grows.",
          "You can combine view orders with subscribers, likes and watch time where those services are listed. Keep track of each order and avoid sending several orders to the same link at the same time.",
        ],
      },
    ],
    faqs: [
      {
        question: "Can I buy YouTube Shorts views separately?",
        answer:
          "Yes. AuraBoost lists separate services for Shorts views and standard video views. Check the listing to confirm the link type and quantity limits.",
      },
      {
        question: "Do I need to give access to my YouTube channel?",
        answer:
          "No. YouTube view services work from the public link to the video or Shorts clip. Never share your Google account password or recovery codes with any service.",
      },
      {
        question: "What is YouTube watch time on AuraBoost?",
        answer:
          "Some listings offer watch time services that aim to add hours watched to your videos. Availability, limits and delivery details are shown on each listing in the live catalogue.",
      },
      {
        question: "How long do YouTube views take to arrive?",
        answer:
          "Delivery time depends on the service and the number of views you order. Each listing describes its expected speed, and the order status in your dashboard shows progress.",
      },
    ],
    related: ["buy-instagram-views", "buy-tiktok-followers", "buy-instagram-likes", "smm-panel"],
    guides: ["how-to-choose-an-smm-panel", "what-is-an-smm-panel", "understanding-social-media-marketing-services"],
  },
  {
    slug: "smm-panel",
    name: "SMM Panel",
    serviceName: "AuraBoost SMM Panel",
    eyebrow: "SMM Panel",
    title: "AuraBoost SMM Panel | Social Media Marketing Panel",
    description:
      "AuraBoost is a social media marketing (SMM) panel to buy Instagram followers and likes, TikTok engagement and YouTube views with clear prices per 1,000 and order tracking.",
    h1: "AuraBoost Is a Social Media Marketing Panel for Every Platform",
    summary:
      "One dashboard to compare social media services, pay from a wallet and track every order.",
    intro:
      "An SMM panel is a website where you can buy social media services such as followers, likes, views and engagement from one place. AuraBoost is that panel for creators, brands and resellers: pick a service, see the price per 1,000, paste a public link and follow the order to completion.",
    focusKeyword: "SMM panel",
    secondaryKeywords: [
      "best SMM panel",
      "affordable SMM panel",
      "cheapest SMM panel",
      "social media marketing panel",
      "reliable SMM services",
    ],
    highlights: [
      {
        title: "One catalogue, many platforms",
        body: "Instagram, TikTok, YouTube, X, Facebook and more are available in the same account.",
      },
      {
        title: "Prices shown before you order",
        body: "Every listing shows its price per 1,000, minimum and maximum quantity and link requirements.",
      },
      {
        title: "Wallet with full history",
        body: "Add funds to your wallet, pay for orders instantly and review every transaction.",
      },
      {
        title: "Built for resellers too",
        body: "Manage several links with mass order and keep all client work under one login.",
      },
    ],
    sections: [
      {
        heading: "What is a social media marketing panel?",
        paragraphs: [
          "A social media marketing (SMM) panel is an online service where you can order engagement for social networks. Instead of hiring separate providers for followers, likes or views, you open one account and choose from a list of services for each platform.",
          "Most panels work on a wallet system. You add funds to your account, each order is charged from the balance, and the order is sent for delivery. A good panel shows the price, quantity limits and delivery details clearly before you confirm.",
        ],
      },
      {
        heading: "What AuraBoost offers",
        bullets: [
          "Instagram followers, likes, views, comments, saves and story views.",
          "TikTok followers, likes, views, shares and comments.",
          "YouTube views, Shorts views, subscribers, likes, watch time and live stream views.",
          "X, Facebook, Telegram and other services listed in the live catalogue.",
          "Mass ordering for several links at once and an order history with a status for each purchase.",
        ],
      },
      {
        heading: "How to choose an affordable SMM panel",
        paragraphs: [
          "Price matters, but it is not the only thing to compare. Look at the full picture before you commit:",
        ],
        bullets: [
          "The price per 1,000 and whether the minimum order fits your budget.",
          "Refill terms, because a service that refills drops can cost less over time than a cheaper one without a refill.",
          "Delivery speed, because a slower start gives you more time to check an order before it finishes.",
          "Clear order tracking and a way to contact support about a specific order.",
          "A public list of services with real descriptions, not vague promises.",
        ],
      },
      {
        heading: "Who uses AuraBoost?",
        paragraphs: [
          "Creators use AuraBoost to support new posts and videos. Small businesses use it to make new profiles look active while they grow. Resellers and agencies manage orders for several clients from one account and check every order in the same dashboard.",
          "AuraBoost does not ask for your social media passwords, and it does not promise virality or guaranteed sales. It gives you clear tools and pricing so you can decide what fits your goals.",
        ],
      },
    ],
    faqs: [
      {
        question: "Is AuraBoost an SMM panel?",
        answer:
          "Yes. AuraBoost is a social media marketing (SMM) panel. You create one account, add funds to a wallet and order social media services such as followers, likes and views for the platforms listed in the live catalogue.",
      },
      {
        question: "How do I find an affordable SMM panel?",
        answer:
          "Compare the price per 1,000 alongside refill terms, minimum order size, delivery speed and order tracking. AuraBoost shows all of these on each service listing so you can compare before you order.",
      },
      {
        question: "Are AuraBoost services reliable?",
        answer:
          "Every order has a status you can follow from pending to processing to completed. If something goes wrong with an order, you can open a support request directly from that order so the reference and history stay attached. Delivery speed and results still depend on the specific service you choose.",
      },
      {
        question: "Can I resell AuraBoost services to clients?",
        answer:
          "Yes, many customers manage several client links from one account. The catalogue, wallet and mass order form are available in the same dashboard. Check the Terms of Service and Acceptable Use Policy for the rules that apply.",
      },
    ],
    related: ["social-media-marketing-services", "buy-instagram-followers", "buy-tiktok-followers", "buy-youtube-views"],
    guides: ["what-is-an-smm-panel", "how-to-choose-an-smm-panel", "smm-panel-faq"],
  },
  {
    slug: "social-media-marketing-services",
    name: "Social Media Marketing Services",
    serviceName: "Social Media Marketing Services",
    eyebrow: "Social Media Marketing Services",
    title: "Social Media Marketing Services | Social Media Engagement – AuraBoost",
    description:
      "AuraBoost provides social media marketing services for creators, brands and agencies: Instagram followers and likes, TikTok engagement, YouTube views and more.",
    h1: "Social Media Marketing Services for Creators, Brands and Agencies",
    summary:
      "Social media engagement services across the networks you use, ordered and tracked in one panel.",
    intro:
      "AuraBoost provides social media marketing services that help creators, brands and agencies support their presence on Instagram, TikTok, YouTube and other networks. Order followers, likes, views and engagement services in one place, with clear prices and a record of every order.",
    focusKeyword: "social media marketing services",
    secondaryKeywords: [
      "social media engagement services",
      "social media marketing panel",
      "social media growth services",
      "SMM services",
    ],
    highlights: [
      {
        title: "Followers, likes and views",
        body: "Choose from the engagement services that match each platform and each goal.",
      },
      {
        title: "For creators and brands",
        body: "Support a personal profile, a business page or several client accounts from one login.",
      },
      {
        title: "Transparent pricing",
        body: "Every service shows its price per 1,000 and quantity range before you confirm.",
      },
      {
        title: "Order tracking included",
        body: "Follow each order from pending to completed and keep the history in your account.",
      },
    ],
    sections: [
      {
        heading: "What are social media marketing services?",
        paragraphs: [
          "Social media marketing services cover the work that helps an account grow and look active. That can include content planning, paid ads and community management, as well as engagement services that add followers, likes and views to specific profiles, posts or videos.",
          "AuraBoost focuses on the engagement side: the services that affect counts and social proof on your social profiles. It is a self-service panel, so you choose what you need and order it directly from your dashboard.",
        ],
      },
      {
        heading: "Which platforms are covered?",
        bullets: [
          "Instagram: followers, likes, views, comments, saves and story views.",
          "TikTok: followers, likes, views, shares and comments.",
          "YouTube: views, Shorts views, subscribers, likes and watch time.",
          "Other networks such as X, Facebook and Telegram, as listed in the live catalogue.",
        ],
      },
      {
        heading: "How social media engagement services help",
        paragraphs: [
          "When a visitor lands on a new profile or post, they look for signs that other people are interested. Followers, likes and views can make an account look established and give real visitors a reason to follow, like or watch.",
          "For businesses, a more active-looking profile can make a better first impression during a launch or campaign. For creators, it can help a new post get past the first quiet hours. These services support your content and marketing; they do not replace a clear offer or good content.",
        ],
      },
      {
        heading: "How AuraBoost works",
        bullets: [
          "Create an account with your email address and password.",
          "Choose a platform and service from the live catalogue.",
          "Paste the public link for the profile, post or video, set the quantity and confirm.",
          "Pay from your wallet balance and follow the order under Orders.",
          "Contact support from the order itself if you need help with a specific purchase.",
        ],
      },
    ],
    faqs: [
      {
        question: "What social media marketing services does AuraBoost provide?",
        answer:
          "AuraBoost provides social media engagement services such as Instagram followers, likes and views, TikTok followers, likes and views, YouTube views and related services for other platforms listed in the live catalogue. It does not run paid ad campaigns or manage your content.",
      },
      {
        question: "Who are AuraBoost's services intended for?",
        answer:
          "Creators, small businesses, brands, agencies and resellers who want to support the social proof and engagement of accounts they own or are authorised to manage.",
      },
      {
        question: "Do I need a separate account for each platform?",
        answer:
          "No. One AuraBoost account covers every platform in the catalogue. Your wallet, order history and support requests stay in one place.",
      },
      {
        question: "Can AuraBoost guarantee specific growth results?",
        answer:
          "No. AuraBoost delivers the engagement service you order, but it cannot guarantee followers, sales or viral reach. Social media algorithms and audiences decide what happens next. Use these services as part of a wider content and marketing plan.",
      },
    ],
    related: ["smm-panel", "buy-instagram-followers", "buy-tiktok-followers", "buy-youtube-views"],
    guides: ["understanding-social-media-marketing-services", "what-is-an-smm-panel", "how-to-choose-an-smm-panel"],
  },
];

export function getServiceLanding(slug: string): ServiceLanding | undefined {
  return SERVICE_LANDINGS.find((entry) => entry.slug === slug);
}
