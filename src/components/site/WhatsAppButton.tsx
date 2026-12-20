import type { BusinessProfile } from "@/config/site";

/**
 * Floating WhatsApp button.
 *
 * ON HOLD: the button stays hidden until a real WhatsApp business number is
 * configured in the business profile. It never overlays content or opens a
 * "not connected" panel while WhatsApp support is not live. Support stays on
 * the contact form and the Tickets area in the account.
 */
export function WhatsAppButton({
  business,
}: {
  business: Pick<BusinessProfile, "whatsapp" | "email" | "hours">;
  hours?: string;
}) {
  void business;
  return null;
}
