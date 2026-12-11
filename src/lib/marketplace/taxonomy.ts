/**
 * Customer-facing marketplace taxonomy.
 *
 * Platform -> supplier category -> service.
 *
 * The supplier, not a guess, decides the category. We only clean the label and
 * remove the "NEW" tag, so two services from different supplier categories are
 * never merged and a customer can see the same grouping the supplier uses.
 * Pure functions: the same rules run in the browser, in tests and on the server.
 */

export const ALL_PLATFORMS = "All Services";
export const OTHER = "Other Services";
export const ALL_CATEGORIES = "All categories";

export type PlatformDef = {
  key: string;
  icon: string;
  aliases: string[];
  other: string;
};

export const PLATFORMS: PlatformDef[] = [
  { key: "Instagram", icon: "Instagram", aliases: ["instagram"], other: "Other Instagram services" },
  { key: "TikTok", icon: "TikTok", aliases: ["tiktok"], other: "Other TikTok services" },
  { key: "YouTube", icon: "YouTube", aliases: ["youtube"], other: "Other YouTube services" },
  { key: "Facebook", icon: "Facebook", aliases: ["facebook"], other: "Other Facebook services" },
  { key: "Twitter / X", icon: "Twitter", aliases: ["twitter", "twitter-x", "x"], other: "Other X services" },
  { key: "Telegram", icon: "Telegram", aliases: ["telegram"], other: "Other Telegram services" },
  { key: "Spotify", icon: "Spotify", aliases: ["spotify"], other: "Other Spotify services" },
  { key: "Threads", icon: "Threads", aliases: ["threads"], other: "Other Threads services" },
  { key: "VKontakte", icon: "VK", aliases: ["vkontakte", "vk"], other: "Other VKontakte services" },
  { key: "Twitch", icon: "Twitch", aliases: ["twitch"], other: "Other Twitch services" },
  { key: "Kick", icon: "Kick", aliases: ["kick"], other: "Other Kick services" },
  { key: "WhatsApp", icon: "WhatsApp", aliases: ["whatsapp"], other: "Other WhatsApp services" },
  { key: "LinkedIn", icon: "LinkedIn", aliases: ["linkedin"], other: "Other LinkedIn services" },
  { key: "Website", icon: "Website", aliases: ["website", "traffic"], other: "Other website services" },
  { key: OTHER, icon: "All", aliases: [], other: "Other services" },
];

const PLATFORM_BY_ALIAS = new Map<string, PlatformDef>();
for (const p of PLATFORMS) for (const a of p.aliases) PLATFORM_BY_ALIAS.set(a, p);

const OTHER_DEF = PLATFORMS[PLATFORMS.length - 1];

export function displayPlatform(
  stored: string | null | undefined,
  category?: string | null,
  name?: string | null,
): string {
  const key = String(stored ?? "").trim().toLowerCase();
  const direct = PLATFORM_BY_ALIAS.get(key);
  if (direct) return direct.key;

  const hay = `${category ?? ""} ${name ?? ""}`;
  if (/instagram|\binsta\b|\big\b/i.test(hay)) return "Instagram";
  if (/tiktok|tik\s?tok/i.test(hay)) return "TikTok";
  if (/youtube|\byt\b/i.test(hay)) return "YouTube";
  if (/facebook|\bfb\b/i.test(hay)) return "Facebook";
  if (/twitter|\(x\)|\bx\b/i.test(hay)) return "Twitter / X";
  if (/telegram/i.test(hay)) return "Telegram";
  if (/spotify/i.test(hay)) return "Spotify";
  if (/threads/i.test(hay)) return "Threads";
  if (/twitch/i.test(hay)) return "Twitch";
  if (/website|traffic|\bvisits?\b/i.test(hay)) return "Website";
  if (/\bkick\b/i.test(hay)) return "Kick";
  if (/vkontakte|\bvk\b/i.test(hay)) return "VKontakte";
  if (/whatsapp/i.test(hay)) return "WhatsApp";
  if (/linkedin/i.test(hay)) return "LinkedIn";
  return OTHER;
}

export function isTestRecord(category: string | null | undefined, name: string | null | undefined): boolean {
  const text = `${category ?? ""} ${name ?? ""}`;
  if (/\btest\b|do not order/i.test(text)) return true;
  return !/[\p{L}\p{N}]/u.test(String(name ?? ""));
}

function cleanText(value: string): string {
  return value
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2B00}-\u{2BFF}]/gu, " ")
    .replace(/™/g, "")
    .replace(/\s+NEW\s*$/i, "")
    .replace(/\s+/g, " ")
    .replace(/\s*[-–]\s*(?=\s*$)/, "")
    .trim();
}

export function categoryLabel(
  platformKey: string,
  category: string | null | undefined,
  name?: string | null,
): string {
  const def = PLATFORMS.find((p) => p.key === platformKey) ?? OTHER_DEF;
  const raw = cleanText(String(category ?? ""));
  if (!raw) return def.other;

  const withoutNew = raw
    .replace(/^new services\s*[-–]\s*/i, "New ")
    .replace(/^new services$/i, "New services")
    .replace(/\((?:x|twitter)\)\s*/i, "X ")
    .replace(/\s+/g, " ")
    .trim();

  if (!withoutNew || withoutNew === "New") return def.other;
  const text = withoutNew.length > 80 ? `${withoutNew.slice(0, 77).trim()}...` : withoutNew;
  void name;
  return text;
}

const CATEGORY_ORDER: RegExp[] = [
  /follower|subscriber|member|friend|connection/i,
  /like|reaction|upvote/i,
  /view|play|impression|reach|visit|traffic/i,
  /comment|reply|mention/i,
  /share|repost|retweet|forward/i,
  /save|bookmark/i,
  /live|stream|premiere/i,
  /poll|vote/i,
  /bot|chat/i,
  /watch|hour/i,
  /premium/i,
];

export function compareCategories(a: string, b: string): number {
  const rank = (text: string) => {
    const index = CATEGORY_ORDER.findIndex((rx) => rx.test(text));
    return index < 0 ? CATEGORY_ORDER.length : index;
  };
  return rank(a) - rank(b) || a.localeCompare(b, "en");
}

export function detectSubcategory(
  platformKey: string,
  category: string | null,
  name: string,
): string {
  if (category && category.trim()) return categoryLabel(platformKey, category, name);

  const def = PLATFORMS.find((p) => p.key === platformKey) ?? OTHER_DEF;
  const hay = String(name ?? "").toLowerCase();
  if (/follower|subscriber|\bmember|friend/.test(hay)) return `${def.key} followers`;
  if (/like|reaction/.test(hay)) return `${def.key} likes`;
  if (/view|play|impression|reach|traffic/.test(hay)) return `${def.key} views`;
  if (/comment|repl/.test(hay)) return `${def.key} comments`;
  if (/share|repost|retweet/.test(hay)) return `${def.key} shares`;
  if (/save|bookmark/.test(hay)) return `${def.key} saves`;
  return def.other;
}

export function isValidSubcategory(platformKey: string, sub: string | null | undefined): boolean {
  return Boolean(platformKey && sub && sub.trim().length > 0);
}
