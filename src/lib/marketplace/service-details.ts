/**
 * Service details, read only from supplier data.
 *
 * N1 Panel returns no description, start time, speed, quality, drop or average
 * delivery field. It puts some of those facts in the service name. This module
 * reads only the explicit markers the supplier writes, for example
 * "[Speed 20k Day]", "[Refill 30D]" or "[Non Drop]".
 */

export type ServiceFacts = {
  quality: string | null;
  startTime: string | null;
  speed: string | null;
  speedPerDay: number | null;
  drop: string | null;
  avgDelivery: string | null;
  guarantee: boolean;
  guaranteePeriod: string | null;
  guaranteeDays: number | null;
  guaranteeClaim: string | null;
  conflict: string | null;
  linkHint: string;
  benefits: string[];
  conditions: string[];
};

function tagsOf(name: string): string[] {
  return [...name.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1].trim()).filter(Boolean);
}

function titleCase(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/\b([a-z])/g, (letter) => letter.toUpperCase())
    .trim();
}

function prettyDuration(text: string): string {
  return text
    .replace(/(\d)\s*[-–]\s*(\d)/g, "$1–$2")
    .replace(/\bhrs?\b/gi, "hours")
    .replace(/(\d)\s*h\b/gi, "$1 hours")
    .replace(/(\d)\s*d\b/gi, "$1 days")
    .replace(/\bh\b/gi, "hours")
    .replace(/\bd\b/gi, "days")
    .replace(/\bmin\b/gi, "minutes")
    .replace(/\bdays?\b/gi, "days")
    .replace(/\bhours?\b/gi, "hours")
    .replace(/\bminutes?\b/gi, "minutes")
    .replace(/\s+/g, " ")
    .trim();
}

export function daysFrom(text: string): number | null {
  const match = text.match(/\b(\d{1,4})\s*(?:d|day|days)\b/i);
  if (!match) return null;
  const days = Number(match[1]);
  return Number.isFinite(days) && days > 0 ? days : null;
}

export function parseSpeed(name: string): { text: string | null; perDay: number | null } {
  const tag = tagsOf(name).find((t) => /^speed\b/i.test(t));
  if (!tag) return { text: null, perDay: null };
  const body = tag.replace(/^speed\s*[:\-]?\s*/i, "").trim();
  if (!body) return { text: null, perDay: null };
  if (/natural/i.test(body)) return { text: "Natural speed", perDay: null };

  const match = body.match(
    /^(\d+(?:\.\d+)?)\s*([km])?(?:\s*[-–]\s*(\d+(?:\.\d+)?)\s*([km])?)?(?:\s*(?:\/|per\s+)?\s*(day|days|d|hour|hours|h))?/i,
  );
  if (!match) return { text: titleCase(body), perDay: null };

  const first = Number(match[1]) * (match[2]?.toLowerCase() === "k" ? 1_000 : match[2]?.toLowerCase() === "m" ? 1_000_000 : 1);
  const second = match[3]
    ? Number(match[3]) * (match[4]?.toLowerCase() === "k" ? 1_000 : match[4]?.toLowerCase() === "m" ? 1_000_000 : 1)
    : null;
  const unit = (match[5] ?? "").toLowerCase();
  const isDay = unit.startsWith("d");
  const isHour = unit.startsWith("h");

  const fmt = (value: number) =>
    value >= 1_000_000
      ? `${Math.round((value / 1_000_000) * 10) / 10}M`
      : value >= 1_000
        ? `${Math.round((value / 1_000) * 10) / 10}K`
        : String(Math.round(value));
  const range = second != null ? `${fmt(first)}–${fmt(second)}` : fmt(first);
  if (isDay) return { text: `${range} per day`, perDay: first };
  if (isHour) return { text: `${range} per hour`, perDay: first * 24 };
  return { text: range, perDay: null };
}

export function buildServiceFacts(args: {
  name: string;
  category?: string | null;
  platform: string;
  refill: boolean;
  refillDays?: number | null;
  avgTime?: string | null;
}): ServiceFacts {
  const { name, category, platform, refill, refillDays, avgTime } = args;
  const tags = tagsOf(name);
  const hay = `${category ?? ""} ${name}`;

  const qualityKeys: Array<[RegExp, string]> = [
    [/\bmix(?:ed)?\b/i, "Mix"],
    [/\breal\b|\bactive\b|\borganic\b/i, "Real"],
    [/\btarget(?:ed)?\b/i, "Targeted"],
    [/\bpremium\b/i, "Premium"],
    [/\bhq\b|high quality/i, "HQ"],
    [/\bmq\b|medium quality/i, "MQ"],
    [/\blq\b|low quality/i, "LQ"],
  ];
  const quality = qualityKeys.filter(([rx]) => rx.test(hay)).map(([, label]) => label);
  const qualityText = quality.length ? [...new Set(quality)].join(" · ") : null;

  const startTag = tags.find((t) => /^start(?:\s*time)?\b/i.test(t) && !/activity/i.test(t));
  const startTime = startTag
    ? prettyDuration(startTag.replace(/^start(?:\s*time)?\s*[:\-]?\s*/i, "")) || null
    : null;

  const speed = parseSpeed(name);

  const dropTag = tags.find((t) => /\bdrop\b/i.test(t));
  let drop: string | null = null;
  if (dropTag) {
    if (/non\s*-?\s*drop|no\s*drop/i.test(dropTag)) drop = "No drop stated";
    else if (/very low/i.test(dropTag)) drop = "Very low drop";
    else if (/low/i.test(dropTag)) drop = "Low drop";
    else drop = titleCase(dropTag);
  }

  const claimTags = tags.filter((t) => /refill|guarantee/i.test(t) && !/no\s*refill/i.test(t));
  const guaranteeClaim = claimTags.length ? claimTags.join(" · ") : null;
  const claimDays = claimTags.map(daysFrom).find((d): d is number => d != null) ?? null;
  const lifetime = claimTags.some((t) => /lifetime/i.test(t));
  const guarantee = Boolean(refill);
  const days = guarantee ? (refillDays ?? claimDays) : null;
  const guaranteePeriod = guarantee
    ? lifetime
      ? "Lifetime"
      : days
        ? `${days} days`
        : claimTags.length
          ? "Period not stated"
          : "Refill available"
    : null;

  let conflict: string | null = null;
  if (!refill && claimTags.length && !/no\s*refill/i.test(tags.join(" "))) {
    conflict = `The service name says "${guaranteeClaim}", but the supplier's API does not enable refill for this service. We treat it as no guarantee.`;
  }

  const speedText = speed.text;
  const benefits: string[] = [`Delivered to the ${platform} link or username you submit.`];
  if (qualityText) benefits.push(`Quality: ${qualityText}.`);
  if (speedText) benefits.push(`Supplier states a speed of ${speedText}.`);
  if (drop === "No drop stated") benefits.push("The supplier lists this service as non-drop.");
  if (guarantee) benefits.push(`Refill is enabled${guaranteePeriod && guaranteePeriod !== "Refill available" ? ` for ${guaranteePeriod}` : ""}.`);
  if (benefits.length === 1) benefits.push("The supplier did not state a quality, speed or guarantee for this service.");

  const conditions: string[] = [
    "Keep the target account public while the order runs. Private accounts are not refunded by the supplier.",
    "Use the exact link or username. An order cannot be changed after it is sent.",
    "Do not run another panel on the same page at the same time.",
  ];
  if (guarantee) {
    conditions.push(
      days
        ? `A refill can be requested within ${days} days, subject to the supplier's rules. Keep the username unchanged.`
        : "A refill may be requested under the supplier's rules. The refill period is not stated.",
    );
  } else {
    conditions.push("No refill: delivered units that drop off are not replaced.");
  }
  if (conflict) conditions.push(conflict);
  if (drop && drop !== "No drop stated") conditions.push(`Supplier drop note: ${drop}.`);
  conditions.push("Delivery time is an estimate, not a guarantee. Processing orders are not refunded for taking longer.");

  let linkHint = `Paste the exact ${platform} link or username`;
  const cat = (category ?? name).toLowerCase();
  if (/comment|mention|repl/.test(cat)) linkHint = `Paste the ${platform} post link`;
  else if (/follower|subscriber|member|friend|connection/.test(cat)) linkHint = `Paste the ${platform} profile, channel or group link`;
  else if (/view|play|watch|impression|reach|traffic|visit/.test(cat)) linkHint = `Paste the ${platform} post, video or page link`;

  return {
    quality: qualityText,
    startTime,
    speed: speedText,
    speedPerDay: speed.perDay,
    drop,
    avgDelivery: avgTime?.trim() || null,
    guarantee,
    guaranteePeriod,
    guaranteeDays: days,
    guaranteeClaim,
    conflict,
    linkHint,
    benefits,
    conditions,
  };
}

export function cleanServiceName(name: string): string {
  return name
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2B00}-\u{2BFF}]/gu, " ")
    .replace(/™/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
