/**
 * Customer-facing marketplace taxonomy.
 *
 * Platform -> subcategory -> services. Pure functions, so the same rules run in
 * the browser, in tests and in server functions.
 *
 * A service is filed by its own supplier category first and its name second.
 * A service that matches nothing goes to the platform's "Other ..." bucket, and
 * is never dropped or shown under the wrong platform.
 */

export const ALL = "All Services";
export const OTHER = "Other Services";

export type PlatformDef = {
  key: string;
  icon: string;
  /** Stored platform values that belong here. */
  aliases: string[];
  subcategories: string[];
  other: string;
};

const INSTAGRAM = [
  "Followers",
  "Likes",
  "Comments",
  "Views",
  "Reels Views",
  "Story Views",
  "Shares",
  "Saves",
  "Live Viewers",
  "Story Likes",
  "Auto Likes",
  "Engagement",
  "Other Instagram Services",
];
const TIKTOK = [
  "Followers",
  "Likes",
  "Views",
  "Shares",
  "Comments",
  "Live Viewers",
  "Saves",
  "Engagement",
  "Other TikTok Services",
];
const YOUTUBE = [
  "Subscribers",
  "Views",
  "Likes",
  "Dislikes",
  "Comments",
  "Watch Hours",
  "Live Stream Views",
  "Shorts Views",
  "Shares",
  "Other YouTube Services",
];
const FACEBOOK = [
  "Followers",
  "Page Likes",
  "Post Likes",
  "Reactions",
  "Comments",
  "Shares",
  "Video Views",
  "Story Views",
  "Group Members",
  "Other Facebook Services",
];
const TWITTER = [
  "Followers",
  "Likes",
  "Retweets",
  "Views",
  "Replies",
  "Shares",
  "Impressions",
  "Other Twitter Services",
];
const TELEGRAM = [
  "Channel Members",
  "Group Members",
  "Post Views",
  "Reactions",
  "Comments",
  "Shares",
  "Poll Votes",
  "Premium Members",
  "Other Telegram Services",
];
const SPOTIFY = [
  "Plays",
  "Followers",
  "Monthly Listeners",
  "Saves",
  "Playlist Followers",
  "Playlist Plays",
  "Other Spotify Services",
];
const THREADS = ["Followers", "Likes", "Views", "Reposts", "Replies", "Shares", "Other Threads Services"];
const TWITCH = ["Followers", "Live Viewers", "Views", "Subscribers", "Chat Activity", "Other Twitch Services"];
const VK = ["Followers", "Likes", "Views", "Comments", "Shares", "Other VKontakte Services"];
const OTHER_SUBS = [
  "Followers",
  "Members",
  "Views",
  "Live Viewers",
  "Likes",
  "Comments",
  "Shares",
  "Subscribers",
  "Chat Activity",
  "Other Services",
];

/** Order used for the platform grid. Only platforms with services are shown. */
export const PLATFORMS: PlatformDef[] = [
  {
    key: "Instagram",
    icon: "Instagram",
    aliases: ["instagram"],
    subcategories: INSTAGRAM,
    other: "Other Instagram Services",
  },
  { key: "TikTok", icon: "TikTok", aliases: ["tiktok"], subcategories: TIKTOK, other: "Other TikTok Services" },
  { key: "YouTube", icon: "YouTube", aliases: ["youtube"], subcategories: YOUTUBE, other: "Other YouTube Services" },
  {
    key: "Facebook",
    icon: "Facebook",
    aliases: ["facebook"],
    subcategories: FACEBOOK,
    other: "Other Facebook Services",
  },
  { key: "Twitter / X", icon: "Twitter", aliases: ["twitter", "twitter-x", "x"], subcategories: TWITTER, other: "Other Twitter Services" },
  { key: "Telegram", icon: "Telegram", aliases: ["telegram"], subcategories: TELEGRAM, other: "Other Telegram Services" },
  { key: "Spotify", icon: "Spotify", aliases: ["spotify"], subcategories: SPOTIFY, other: "Other Spotify Services" },
  { key: "Threads", icon: "Threads", aliases: ["threads"], subcategories: THREADS, other: "Other Threads Services" },
  { key: "VKontakte", icon: "VK", aliases: ["vkontakte", "vk"], subcategories: VK, other: "Other VKontakte Services" },
  { key: "Twitch", icon: "Twitch", aliases: ["twitch"], subcategories: TWITCH, other: "Other Twitch Services" },
  { key: OTHER, icon: "All", aliases: [], subcategories: OTHER_SUBS, other: "Other Services" },
];

const PLATFORM_BY_ALIAS = new Map<string, PlatformDef>();
for (const p of PLATFORMS) for (const a of p.aliases) PLATFORM_BY_ALIAS.set(a, p);

/** Map a stored platform value to a customer-facing platform. */
export function displayPlatform(stored: string | null | undefined): string {
  const key = String(stored ?? "").trim().toLowerCase();
  return PLATFORM_BY_ALIAS.get(key)?.key ?? OTHER;
}

type Rule = [string, RegExp];

const RULES: Record<string, Rule[]> = {
  Instagram: [
    ["Reels Views", /reel/],
    ["Story Likes", /story[^a-z]*(like|reaction)|like[^a-z]*story/],
    ["Story Views", /story/],
    ["Live Viewers", /live/],
    ["Auto Likes", /auto[^a-z]*like/],
    ["Followers", /follower|subscriber|\bmember/],
    ["Comments", /comment/],
    ["Shares", /share|send/],
    ["Saves", /save|bookmark/],
    ["Likes", /like/],
    ["Engagement", /engagement|package|combo|\bmix\b/],
    ["Views", /view|impression|reach|play|profile visit|igtv/],
  ],
  TikTok: [
    ["Live Viewers", /live|stream/],
    ["Shares", /share/],
    ["Saves", /save|favorite|bookmark/],
    ["Comments", /comment/],
    ["Followers", /follower|subscriber|\bmember/],
    ["Likes", /like/],
    ["Engagement", /engagement|package|combo|\bmix\b/],
    ["Views", /view|impression|reach|play/],
  ],
  YouTube: [
    ["Watch Hours", /watch[^a-z]*hour|hour[^a-z]*watch/],
    ["Shorts Views", /short/],
    ["Live Stream Views", /live|premiere|stream/],
    ["Subscribers", /subscriber|\bsub\b|\bmember/],
    ["Dislikes", /dislike/],
    ["Comments", /comment/],
    ["Shares", /share/],
    ["Likes", /like/],
    ["Views", /view|play|impression/],
  ],
  Facebook: [
    ["Live Stream Views", /live|stream/],
    ["Story Views", /story/],
    ["Group Members", /group|\bmember/],
    ["Page Likes", /page[^a-z]*like|like[^a-z]*page/],
    ["Post Likes", /post[^a-z]*like|like[^a-z]*post/],
    ["Reactions", /reaction|love|wow|haha/],
    ["Comments", /comment/],
    ["Shares", /share/],
    ["Followers", /follower|friend/],
    ["Video Views", /video|reel|view|play/],
    ["Likes", /like/],
  ],
  "Twitter / X": [
    ["Retweets", /retweet|repost|\brt\b/],
    ["Replies", /repl|comment/],
    ["Impressions", /impression|reach/],
    ["Followers", /follower|subscriber/],
    ["Shares", /share|bookmark/],
    ["Likes", /like|favorite|favourite/],
    ["Views", /view|click|play|space|listener/],
  ],
  Telegram: [
    ["Premium Members", /premium/],
    ["Group Members", /group|targeted|chat/],
    ["Poll Votes", /poll|vote/],
    ["Post Views", /view|auto[^a-z]*view/],
    ["Reactions", /reaction/],
    ["Comments", /comment/],
    ["Shares", /share|forward/],
    ["Channel Members", /member|subscriber|join/],
  ],
  Spotify: [
    ["Playlist Followers", /playlist[^a-z]*follower/],
    ["Playlist Plays", /playlist[^a-z]*play/],
    ["Monthly Listeners", /monthly|listener/],
    ["Followers", /follower/],
    ["Saves", /save|like|heart|library/],
    ["Plays", /play|stream/],
  ],
  Threads: [
    ["Reposts", /repost|retweet|share/],
    ["Replies", /repl|comment/],
    ["Followers", /follower/],
    ["Likes", /like/],
    ["Views", /view|impression/],
  ],
  VKontakte: [
    ["Followers", /follower|friend|member|subscriber/],
    ["Comments", /comment/],
    ["Shares", /share|repost/],
    ["Likes", /like/],
    ["Views", /view|play/],
  ],
  Twitch: [
    ["Subscribers", /subscriber|\bsub\b/],
    ["Live Viewers", /live|viewer|stream/],
    ["Chat Activity", /chat|message/],
    ["Followers", /follower/],
    ["Views", /view|play/],
  ],
  [OTHER]: [
    ["Live Viewers", /live|stream/],
    ["Chat Activity", /chat|message|bot/],
    ["Followers", /follower|friend/],
    ["Members", /\bmember|join/],
    ["Subscribers", /subscriber/],
    ["Comments", /comment/],
    ["Shares", /share/],
    ["Likes", /like|reaction/],
    ["Views", /view|visit|traffic|click|play|impression/],
  ],
};

const cache = new Map<string, string>();

/**
 * Subcategory for one service. The supplier category is read first because it is
 * the cleanest signal; the service name breaks ties and catches mixed categories.
 */
export function detectSubcategory(platformKey: string, category: string | null, name: string): string {
  const def = PLATFORMS.find((p) => p.key === platformKey) ?? PLATFORMS[PLATFORMS.length - 1];
  const hay = `${category ?? ""} ${name}`.toLowerCase();
  const hit = cache.get(`${def.key}|${hay}`);
  if (hit) return hit;

  // "Followers / Likes" style mixed categories still belong where the first,
  // strongest signal points; the ordered rules give that signal priority.
  let result = def.other;
  for (const [sub, rx] of RULES[def.key] ?? []) {
    if (rx.test(hay)) {
      result = sub;
      break;
    }
  }
  if (!def.subcategories.includes(result)) result = def.other;
  cache.set(`${def.key}|${hay}`, result);
  return result;
}

/** True when a stored subcategory can be shown without change. */
export function isValidSubcategory(platformKey: string, sub: string | null | undefined): boolean {
  const def = PLATFORMS.find((p) => p.key === platformKey);
  return Boolean(def && sub && def.subcategories.includes(sub));
}

/** The subcategories a platform has, in the order customers should see them. */
export function subcategoriesFor(platformKey: string): string[] {
  return PLATFORMS.find((p) => p.key === platformKey)?.subcategories ?? [];
}
