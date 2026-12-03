/**
 * AuraBoost — single source of truth for brand + business details.
 *
 * IMPORTANT: every value below is either true of the running platform or an
 * empty placeholder. Nothing here may be invented (no phone numbers, no email
 * addresses, no social handles, no review counts). Empty values are hidden in
 * the UI instead of being rendered as fake contact details.
 *
 * To change any of these without editing code, an admin setting is stored in
 * the `site_settings` table under the key `business_profile`; `useBusinessProfile`
 * merges that over these defaults (see src/lib/site-settings.functions.ts).
 */

export type BusinessProfile = {
  /** Registered / trading name. Empty until supplied. */
  legalName: string;
  /** One or two sentences about the business. Empty until supplied. */
  description: string;
  /** Public support email address. Empty until supplied. */
  email: string;
  /** Customer support phone number. Empty until supplied. */
  phone: string;
  /** WhatsApp number in international format, digits only, e.g. 2348012345678. */
  whatsapp: string;
  /** Canonical public website address. */
  website: string;
  /** Physical business location. Empty until supplied. */
  address: string;
  /** Human readable operating hours, e.g. "Mon–Sat, 9am–6pm (WAT)". */
  hours: string;
};

export type SocialLinks = {
  instagram: string;
  x: string;
  tiktok: string;
  facebook: string;
  youtube: string;
};

export const site = {
  name: "AuraBoost",
  /** Short line used in the header/footer. */
  tagline: "Social media growth, made simple.",
  /** Default meta description. */
  description:
    "AuraBoost is a social media marketing panel for creators, brands and resellers. Choose a platform, pick a service, place an order and track it from your dashboard.",
  /** Support promise we can actually keep. */
  supportNote:
    "Support requests are handled through your AuraBoost account so every conversation stays with your order history.",
} as const;

export const businessDefaults: BusinessProfile = {
  legalName: "",
  description: "",
  email: "",
  phone: "",
  whatsapp: "",
  website: "https://auraboost.onrender.com",
  address: "",
  hours: "",
};

export const socialDefaults: SocialLinks = {
  instagram: "",
  x: "",
  tiktok: "",
  facebook: "",
  youtube: "",
};

/** True when a value is present and is not an obvious placeholder. */
export function isConfigured(value: string | null | undefined): value is string {
  if (!value) return false;
  const v = value.trim();
  if (!v) return false;
  return !/^(todo|tbd|placeholder|change-?me|x+|<.*>|\[.*\])$/i.test(v);
}

/**
 * Build a wa.me link from a configured number. Returns null when no number is
 * configured so callers can show an honest "not connected yet" state instead of
 * opening an invalid chat.
 */
export function whatsappLink(
  number: string | null | undefined,
  message = "Hi AuraBoost, I need help with my account.",
): string | null {
  if (!isConfigured(number)) return null;
  const digits = String(number).replace(/[^\d]/g, "");
  // A usable international number has a country code: at least 8 digits.
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** tel: link for a configured phone number. */
export function telLink(phone: string | null | undefined): string | null {
  if (!isConfigured(phone)) return null;
  const digits = String(phone).replace(/[^\d+]/g, "");
  if (digits.replace(/\D/g, "").length < 7) return null;
  return `tel:${digits}`;
}

export function mailtoLink(email: string | null | undefined): string | null {
  if (!isConfigured(email)) return null;
  return `mailto:${email.trim()}`;
}
