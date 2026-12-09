/**
 * N1 Panel pricing and catalogue mapping (pure functions, easy to test).
 *
 * The panel speaks the common SMM v2 API: form-encoded POST with a `key` field
 * and an `action` (balance / services / add / status). A service row looks like
 *   { service, name, type, category, rate, min, max, refill, cancel, dripfeed }
 * Some panels add extra keys. We read only keys that are actually present and
 * mark everything else as "not provided". We never invent a value.
 *
 * Pricing rule for N1 Panel:
 *   base selling price (USD) = provider rate x (1 + markup), markup default 0.25
 * The provider rate is stored once. The selling price is always derived from it,
 * so the markup cannot be applied twice.
 */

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

/**
 * Whole days from text such as "30", "30 days" or "120 Day Refill".
 * A bare number is only accepted when the whole value is that number, so a
 * quantity like "1000 Followers" is never mistaken for a refill period.
 */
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
  [/discord/i, "Discord"],
  [/snapchat/i, "Snapchat"],
  [/pinterest/i, "Pinterest"],
  [/reddit/i, "Reddit"],
  [/website|traffic/i, "Website"],
];

/** Platform from the provider's category or name. "Other" when nothing matches. */
export function detectPlatform(category: string | null, name: string): string {
  const hay = `${category ?? ""} ${name}`;
  for (const [regex, label] of PLATFORM_KEYWORDS) if (regex.test(hay)) return label;
  return "Other";
}

/**
 * Map one raw v2 service row to the fields we store.
 * Returns null when the row has no usable service id or price.
 */
export function mapN1Service(raw: N1ServiceRaw): N1ServiceFields | null {
  const serviceId = str(raw.service ?? raw.id);
  if (!serviceId) return null;

  const name = str(raw.name) ?? `Service ${serviceId}`;
  const category = str(raw.category);
  const cost = num(raw.rate, Number.NaN);
  if (!Number.isFinite(cost) || cost < 0) return null;

  const min = Math.max(1, Math.trunc(num(raw.min, 1)));
  const max = Math.max(min, Math.trunc(num(raw.max, 1_000_000)));

  // These keys are common on v2 panels but optional. Read them only when present.
  const start = str(raw.start_time) ?? str(raw.start) ?? null;
  const delivery = str(raw.delivery_time) ?? str(raw.delivery) ?? str(raw.avg_time) ?? null;
  const speed = str(raw.speed) ?? str(raw.delivery_speed) ?? null;
  const retention = str(raw.retention) ?? str(raw.guarantee) ?? null;
  const drop = str(raw.drop) ?? str(raw.drop_info) ?? null;
  // Panels report refill as true/false and put the period in the name or guarantee text.
  const refillDays =
    parseDays(raw.refill_days) ??
    parseDays(raw.guarantee) ??
    parseDays(typeof raw.refill === "string" ? raw.refill : null) ??
    parseDays(raw.retention) ??
    parseDays(name);

  return {
    service_id: serviceId,
    name,
    category,
    platform: detectPlatform(category, name),
    service_type: str(raw.type),
    provider_description: str(raw.description) ?? str(raw.desc),
    cost_per_1k: round4(cost),
    min_order: min,
    max_order: max,
    refill: bool(raw.refill) || (refillDays != null && refillDays > 0),
    refill_days: refillDays,
    cancellable: bool(raw.cancel),
    dripfeed: bool(raw.dripfeed),
    start_time: start,
    delivery_time: delivery,
    delivery_speed: speed,
    retention,
    drop_info: drop,
  };
}

function round4(value: number): number {
  return Math.round(value * 10000) / 10000;
}

/** Base selling price per 1,000 in US dollars. Markup is applied here, once. */
export function sellingPriceUsd(costPer1k: number, markup: number = N1_DEFAULT_MARKUP): number {
  const cost = Number(costPer1k);
  if (!Number.isFinite(cost) || cost < 0) return 0;
  const rate = Number.isFinite(markup) && markup >= 0 ? markup : N1_DEFAULT_MARKUP;
  return round4(cost * (1 + rate));
}

/** The markup amount in dollars, for the admin view. */
export function markupAmountUsd(costPer1k: number, markup: number = N1_DEFAULT_MARKUP): number {
  return round4(sellingPriceUsd(costPer1k, markup) - (Number(costPer1k) || 0));
}

/**
 * Guard against a double markup. A stored selling price must equal
 * cost x (1 + markup); anything else is treated as wrong and recomputed.
 */
export function priceIsConsistent(
  costPer1k: number,
  sellingPer1k: number,
  markup: number = N1_DEFAULT_MARKUP,
): boolean {
  const expected = sellingPriceUsd(costPer1k, markup);
  return Math.abs(Number(sellingPer1k) - expected) < 1e-6;
}

/** True when two provider prices differ enough to tell an administrator. */
export function priceChanged(previous: number | null | undefined, next: number): boolean {
  if (previous == null || !Number.isFinite(Number(previous))) return false;
  return Math.abs(Number(previous) - Number(next)) > 1e-6;
}

/** A stable fingerprint of the provider-owned part of a service, for change detection. */
export function providerFingerprint(fields: N1ServiceFields): string {
  const parts = [
    fields.name,
    fields.category ?? "",
    fields.service_type ?? "",
    fields.provider_description ?? "",
    String(fields.cost_per_1k),
    String(fields.min_order),
    String(fields.max_order),
    String(fields.refill),
    String(fields.refill_days ?? ""),
    String(fields.cancellable),
    fields.start_time ?? "",
    fields.delivery_time ?? "",
    fields.delivery_speed ?? "",
    fields.retention ?? "",
    fields.drop_info ?? "",
  ];
  // Small, dependency-free hash (FNV-1a 32 bit) is enough to spot a change.
  let hash = 0x811c9dc5;
  const text = parts.join("\u0001");
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}
