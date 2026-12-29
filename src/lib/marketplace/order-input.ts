const HOSTS: Record<string, string[]> = {
  Instagram: ["instagram.com", "instagr.am"],
  TikTok: ["tiktok.com", "vm.tiktok.com"],
  YouTube: ["youtube.com", "youtu.be", "m.youtube.com"],
  Facebook: ["facebook.com", "fb.com", "fb.watch"],
  "Twitter / X": ["x.com", "twitter.com", "t.co"],
  Telegram: ["t.me", "telegram.me", "telegram.org"],
  Spotify: ["spotify.com", "open.spotify.com"],
  Threads: ["threads.net", "threads.com"],
  VKontakte: ["vk.com", "vkontakte.ru"],
  Twitch: ["twitch.tv"],
  Kick: ["kick.com"],
  WhatsApp: ["wa.me", "whatsapp.com", "chat.whatsapp.com"],
  LinkedIn: ["linkedin.com"],
};

export type LinkCheck = { ok: true; value: string } | { ok: false; error: string };

function isHostOrSubdomain(host: string, allowed: string): boolean {
  return host === allowed || host.endsWith(`.${allowed}`);
}

export function validateOrderLink(link: string, platform: string): LinkCheck {
  const value = String(link ?? "").trim();
  if (value.length < 5) return { ok: false, error: "Paste the link or username to continue." };
  if (value.length > 500) return { ok: false, error: "That link is too long. Use 500 characters or fewer." };
  if (/^\s*(javascript|data|vbscript|file):/i.test(value)) {
    return { ok: false, error: "That link is not allowed." };
  }

  const username = value.replace(/^@/, "");
  if (!value.includes("/") && !value.includes(".") && /^[a-zA-Z0-9_.-]{2,64}$/.test(username)) {
    return { ok: true, value: username };
  }

  let url: URL;
  try {
    url = new URL(value.startsWith("http://") || value.startsWith("https://") ? value : `https://${value}`);
  } catch {
    return { ok: false, error: "That does not look like a valid link or username." };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, error: "Use an http or https link." };
  }

  const allowed = HOSTS[platform];
  if (allowed && platform !== "Website") {
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (!allowed.some((item) => isHostOrSubdomain(host, item))) {
      return { ok: false, error: `That link does not match ${platform}. Use a ${platform} link or a username.` };
    }
  }
  return { ok: true, value };
}

export type QuantityCheck = { ok: true; value: number } | { ok: false; error: string };

export function validateQuantity(quantity: number, min: number, max: number): QuantityCheck {
  const value = Number(quantity);
  if (!Number.isInteger(value) || value <= 0) return { ok: false, error: "Enter a whole quantity above zero." };
  if (value < min || value > max) {
    return { ok: false, error: `Quantity must be between ${min.toLocaleString()} and ${max.toLocaleString()}.` };
  }
  return { ok: true, value };
}

export function orderChargeNgn(pricePer1kNgn: number, quantity: number): number {
  // Match Postgres ROUND(numeric, 2): half away from zero. A tiny epsilon stops
  // binary floating point turning an exact .xx5 into .xx499999 and losing a kobo.
  const cents = (Number(pricePer1kNgn) * Number(quantity)) / 10;
  return Math.round(cents + 1e-9) / 100;
}
