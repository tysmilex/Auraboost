import { buildServiceFacts } from "@/lib/marketplace/service-details";

export const N1_DEFAULT_MARKUP = 0.25;
export type N1ServiceRaw = Record<string, unknown>;

export type N1ServiceFields = {
  service_id: string;
  name: string;
  category: string | null;
  platform: string;
  service_type: string | null;
  provider_description: string | null;
  cost_per_1k: number;
  min_order: number;
  max_order: number;
  refill: boolean;
  refill_days: number | null;
  cancellable: boolean;
  dripfeed: boolean;
  start_time: string | null;
  delivery_time: string | null;
  delivery_speed: string | null;
  retention: string | null;
  drop_info: string | null;
};

const NOT_PROVIDED = null;

function str(value: unknown): string | null {
  if (value == null) return null;
  const text = String(value).trim();
  return text ? text : null;
}

function bool(value: unknown): boolean {
  if (value === true) return true;
  if (value === false || value == null) return false;
  const text = String(value).trim().toLowerCase();
  return text === "1" || text === "true" || text === "yes";
}

function num(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function parseDays(value: unknown): number | null {
  if (value == null || typeof value === "boolean") return null;
  const text = String(value).trim();
  if (!text) return null;
  if (/^\d{1,4}$/.test(text)) {
    const only = Number(text);
    return only > 0 ? only : null;
  }
  const withUnit = text.match(/(\d{1,4})\s*(?:day|days|d)\b/i);
  if (!withUnit) return null;
  const days = Number(withUnit[1]);
  return Number.isFinite(days) && days > 0 ? days : null;
}

const PLATFORM_KEYWORDS: Array<[RegExp, string]> = [
  [/instagram|\binsta\b|\big\b/i, "Instagram"],
  [/tiktok|tik\s?tok/i, "TikTok"],
  [/youtube|\byt\b/i, "YouTube"],
  [/twitter|(^|\b)x(\b|$)/i, "Twitter"],
  [/facebook|\bfb\b/i, "Facebook"],
  [/linkedin/i, "LinkedIn"],
  [/telegram/i, "Telegram"],
  [/whatsapp/i, "WhatsApp"],
  [/spotify/i, "Spotify"],
  [/twitch/i, "Twitch"],
  [/threads/i, "Threads"],
  [/kick\.com|\bkick\b/i, "Kick"],
  [/vkontakte|\bvk\b/i, "VKontakte"],
  [/discord/i, "Discord"],
  [/snapchat/i, "Snapchat"],
  [/pinterest/i, "Pinterest"],
  [/reddit/i, "Reddit"],
  [/website|traffic/i, "Website"],
];

export function detectPlatform(category: string | null, name: string): string {
  const hay = `${category ?? ""} ${name}`;
  for (const [regex, label] of PLATFORM_KEYWORDS) if (regex.test(hay)) return label;
  return "Other";
}

export function mapN1Service(raw: N1ServiceRaw): N1ServiceFields | null {
  const serviceId = str(raw.service ?? raw.id);
  if (!serviceId) return null;

  const name = str(raw.name) ?? `Service ${serviceId}`;
  const category = str(raw.category);
  const cost = num(raw.rate, Number.NaN);
  if (!Number.isFinite(cost) || cost < 0) return null;

  const min = Math.max(1, Math.trunc(num(raw.min, 1)));
  const max = Math.max(min, Math.trunc(num(raw.max, 1_000_000)));

  const start = str(raw.start_time) ?? str(raw.start) ?? NOT_PROVIDED;
  const delivery = str(raw.delivery_time) ?? str(raw.delivery) ?? str(raw.avg_time) ?? NOT_PROVIDED;
  const speed = str(raw.speed) ?? str(raw.delivery_speed) ?? NOT_PROVIDED;
  const retention = str(raw.retention) ?? str(raw.guarantee) ?? NOT_PROVIDED;
  const drop = str(raw.drop) ?? str(raw.drop_info) ?? NOT_PROVIDED;
  const refillDays =
    parseDays(raw.refill_days) ??
    parseDays(raw.guarantee) ??
    parseDays(typeof raw.refill === "string" ? raw.refill : null) ??
    parseDays(raw.retention) ??
    parseDays(name);

  const platform = detectPlatform(category, name);
  const facts = buildServiceFacts({
    name,
    category,
    platform,
    refill: bool(raw.refill),
    refillDays,
    avgTime: delivery,
  });

  return {
    service_id: serviceId,
    name,
    category,
    platform,
    service_type: str(raw.type),
    provider_description: str(raw.description) ?? str(raw.desc),
    cost_per_1k: round4(cost),
    min_order: min,
    max_order: max,
    refill: bool(raw.refill),
    refill_days: refillDays,
    cancellable: bool(raw.cancel),
    dripfeed: bool(raw.dripfeed),
    start_time: start ?? facts.startTime,
    delivery_time: delivery,
    delivery_speed: speed ?? facts.speed,
    retention,
    drop_info: drop ?? facts.drop,
  };
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function sellingPriceUsd(costPer1k: number, markup: number = N1_DEFAULT_MARKUP): number {
  const cost = Number(costPer1k);
  if (!Number.isFinite(cost) || cost < 0) return 0;
  const rate = Number.isFinite(markup) && markup >= 0 ? markup : N1_DEFAULT_MARKUP;
  return round4(cost * (1 + rate));
}

export function markupAmountUsd(costPer1k: number, markup: number = N1_DEFAULT_MARKUP): number {
  return round4(sellingPriceUsd(costPer1k, markup) - (Number(costPer1k) || 0));
}

export function priceIsConsistent(costPer1k: number, sellingPer1k: number, markup: number = N1_DEFAULT_MARKUP): boolean {
  const expected = sellingPriceUsd(costPer1k, markup);
  return Math.abs(Number(sellingPer1k) - expected) < 1e-6;
}

export function priceChanged(previous: number | null | undefined, next: number): boolean {
  if (previous == null || !Number.isFinite(Number(previous))) return false;
  return Math.abs(Number(previous) - Number(next)) > 1e-6;
}

export function providerFingerprint(fields: N1ServiceFields): string {
  const parts = [
    fields.name, fields.category ?? "", fields.service_type ?? "", fields.provider_description ?? "",
    String(fields.cost_per_1k), String(fields.min_order), String(fields.max_order), String(fields.refill),
    String(fields.refill_days ?? ""), String(fields.cancellable), String(fields.dripfeed), fields.start_time ?? "", fields.delivery_time ?? "",
    fields.delivery_speed ?? "", fields.retention ?? "", fields.drop_info ?? "",
  ];
  let hash = 0x811c9dc5;
  const text = parts.join("\u0001");
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}
