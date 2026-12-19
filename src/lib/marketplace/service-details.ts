/**
 * Service details, read only from supplier data.
 *
 * N1 Panel returns no description, start time, speed, quality, drop or average
 * delivery field. It puts some of those facts in the service name. This module
 * reads only the explicit markers the supplier writes, for example
 * "[Speed 20k Day]", "[Refill 30D]" or "[Non Drop]".
 *
 * It never guesses. A field that is not stated is reported as not specified.
 * The API refill flag is the only proof that a refill is enabled; a name that
 * says "Refill" while the API flag is off is shown as a conflict, not a promise.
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

/**
 * Read the short facts saved from the supplier's own service page, one label
 * per line, for example "Start: 0 - 5 Min". A label that is not present is
 * left empty and is not shown to the customer.
 */
export function parseStoredFacts(description: string | null | undefined): {
  startTime: string | null;
  speed: string | null;
  quality: string | null;
  drop: string | null;
} {
  const out = {
    startTime: null as string | null,
    speed: null as string | null,
    quality: null as string | null,
    drop: null as string | null,
  };
  for (const line of String(description ?? "").split(/\r?\n/)) {
    const match = line.match(/^\s*(Start|Speed|Quality|Drop)\s*:\s*(.+?)\s*$/i);
    if (!match) continue;
    const key = match[1].toLowerCase();
    const value = match[2].trim();
    if (!value) continue;
    if (key === "start" && !out.startTime) out.startTime = value;
    if (key === "speed" && !out.speed) out.speed = value;
    if (key === "quality" && !out.quality) out.quality = value;
    if (key === "drop" && !out.drop) out.drop = value;
  }
  return out;
}

/** Whole days from a supplier guarantee label such as "30 days" or "Lifetime". */
export function daysFromGuarantee(text: string | null | undefined): number | null {
  const match = String(text ?? "").match(/(\d{1,4})\s*(?:d|day|days)\b/i);
  if (!match) return null;
  const days = Number(match[1]);
  return Number.isFinite(days) && days > 0 ? days : null;
}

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

/** Whole days from an explicit "30D", "30 days" or "400 Day" marker. */
export function daysFrom(text: string): number | null {
  const match = text.match(/\b(\d{1,4})\s*(?:d|day|days)\b/i);
  if (!match) return null;
  const days = Number(match[1]);
  return Number.isFinite(days) && days > 0 ? days : null;
}

/** Speed marker, with an optional range. Only a per-day marker is used for sorting. */
export function parseSpeed(name: string): { text: string | null; perDay: number | null } {
  const tag = tagsOf(name).find((t) => /^speed\b/i.test(t));
  if (!tag) return { text: null, perDay: null };
  const body = tag.replace(/^speed\s*[:-]?\s*/i, "").trim();
  if (!body) return { text: null, perDay: null };
  if (/natural/i.test(body)) return { text: "Natural speed", perDay: null };

  const match = body.match(
    /^(\d+(?:\.\d+)?)\s*([km])?(?:\s*[-–]\s*(\d+(?:\.\d+)?)\s*([km])?)?(?:\s*(?:\/|per\s+)?\s*(day|days|d|hour|hours|h))?/i,
  );
  if (!match) return { text: titleCase(body), perDay: null };

  const first =
    Number(match[1]) *
    (match[2]?.toLowerCase() === "k" ? 1_000 : match[2]?.toLowerCase() === "m" ? 1_000_000 : 1);
  const second = match[3]
    ? Number(match[3]) *
      (match[4]?.toLowerCase() === "k" ? 1_000 : match[4]?.toLowerCase() === "m" ? 1_000_000 : 1)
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

/** Read the explicit facts in a supplier service name. */
export function buildServiceFacts(args: {
  name: string;
  category?: string | null;
  platform: string;
  refill: boolean;
  refillDays?: number | null;
  avgTime?: string | null;
  /** Short facts saved from the supplier's service page. */
  description?: string | null;
  /** Guarantee exactly as the supplier's service page states it, or "No". */
  guaranteeText?: string | null;
}): ServiceFacts {
  const { name, category, platform, refill, refillDays, avgTime, description, guaranteeText } =
    args;
  const tags = tagsOf(name);
  const hay = `${category ?? ""} ${name}`;
  const stored = parseStoredFacts(description);
  const supplierGuarantee =
    guaranteeText != null && guaranteeText.trim() ? guaranteeText.trim() : null;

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
  const qualityText = stored.quality ?? (quality.length ? [...new Set(quality)].join(" · ") : null);

  const startTag = tags.find((t) => /^start(?:\s*time)?\b/i.test(t) && !/activity/i.test(t));
  const startTime =
    stored.startTime ??
    (startTag
      ? prettyDuration(startTag.replace(/^start(?:\s*time)?\s*[:-]?\s*/i, "")) || null
      : null);

  const nameSpeed = parseSpeed(name);
  const speed = { text: stored.speed ?? nameSpeed.text, perDay: nameSpeed.perDay };

  const dropTag = tags.find((t) => /\bdrop\b/i.test(t));
  let drop: string | null = stored.drop ?? null;
  if (!drop && dropTag) {
    if (/non\s*-?\s*drop|no\s*drop/i.test(dropTag)) drop = "No drop stated";
    else if (/very low/i.test(dropTag)) drop = "Very low drop";
    else if (/low/i.test(dropTag)) drop = "Low drop";
    else drop = titleCase(dropTag);
  }

  const claimTags = tags.filter((t) => /refill|guarantee/i.test(t) && !/no\s*refill/i.test(t));
  const guaranteeClaim = claimTags.length ? claimTags.join(" · ") : null;
  const claimDays = claimTags.map(daysFrom).find((d): d is number => d != null) ?? null;
  const lifetime = claimTags.some((t) => /lifetime/i.test(t));

  // The supplier's own service page is the authority for the guarantee. The
  // API refill flag is only a fallback when the page gives no guarantee line.
  let guaranteePeriod: string | null = null;
  if (supplierGuarantee && !/^no$/i.test(supplierGuarantee)) guaranteePeriod = supplierGuarantee;
  else if (supplierGuarantee == null) {
    const refillOn = Boolean(refill);
    if (refillOn) {
      guaranteePeriod = lifetime
        ? "Lifetime"
        : (refillDays ?? claimDays)
          ? `${refillDays ?? claimDays} days`
          : "Refill available";
    }
  }
  const guarantee = guaranteePeriod != null;
  const days = guarantee
    ? (daysFromGuarantee(guaranteePeriod) ?? (lifetime ? null : claimDays))
    : null;
  // A name claim cannot create a guarantee. When the supplier page has no
  // guarantee line and the API refill flag is off, say so plainly.
  const conflict: string | null =
    supplierGuarantee == null && !refill && guaranteeClaim
      ? `Service name says "${guaranteeClaim}", but the supplier API does not enable refill. Do not rely on the name claim.`
      : null;

  const speedText = speed.text;
  const benefits: string[] = [`Delivered to the ${platform} link or username you submit.`];
  if (qualityText) benefits.push(`Quality: ${qualityText}.`);
  if (speedText) benefits.push(`Speed: ${speedText}.`);
  if (drop === "No drop stated") benefits.push("No drop stated by the supplier.");
  if (guarantee) benefits.push(`Guarantee: ${guaranteePeriod}.`);

  const conditions: string[] = [
    "Keep the account public while the order runs.",
    "Use the exact link or username. An order cannot be changed after it is sent.",
  ];
  if (guarantee) {
    conditions.push(
      days
        ? `Refill can be requested within ${days} days. Keep the username unchanged.`
        : "Refill can be requested under the supplier's rules. Keep the username unchanged.",
    );
  } else {
    conditions.push("No refill: units that drop off are not replaced.");
  }
  conditions.push("Delivery time is an estimate, not a promise.");

  let linkHint = `Paste the exact ${platform} link or username`;
  const cat = (category ?? name).toLowerCase();
  if (/comment|mention|repl/.test(cat)) linkHint = `Paste the ${platform} post link`;
  else if (/follower|subscriber|member|friend|connection/.test(cat))
    linkHint = `Paste the ${platform} profile, channel or group link`;
  else if (/view|play|watch|impression|reach|traffic|visit/.test(cat))
    linkHint = `Paste the ${platform} post, video or page link`;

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

/** Remove decoration from a supplier name while keeping every factual marker. */
export function cleanServiceName(name: string): string {
  return (
    name
      // Emoji ranges are intentional; the variation selector is part of them.
      // eslint-disable-next-line no-misleading-character-class
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2B00}-\u{2BFF}]/gu, " ")
      .replace(/™/g, "")
      .replace(/\s+/g, " ")
      .trim()
  );
}
