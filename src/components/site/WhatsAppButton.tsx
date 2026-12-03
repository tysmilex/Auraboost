import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { MessageCircle, X, ArrowRight, Clock } from "lucide-react";
import { site, whatsappLink, type BusinessProfile } from "@/config/site";

/**
 * Floating support button.
 *
 * When a WhatsApp business number is configured the button opens that chat.
 * Until then it opens a small panel explaining how to reach support, so the
 * button is always functional and never opens an invalid contact.
 */
export function WhatsAppButton({
  business,
  hours,
}: {
  business: Pick<BusinessProfile, "whatsapp" | "email" | "hours">;
  hours?: string;
}) {
  const [open, setOpen] = useState(false);
  const link = whatsappLink(business.whatsapp);
  const hoursText = hours ?? business.hours;

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {open && (
        <div className="w-[min(20rem,calc(100vw-2.5rem))] overflow-hidden rounded-2xl border border-border bg-white shadow-2xl shadow-black/10 animate-float-up">
          <div className="flex items-start justify-between gap-3 bg-[#0d0b1a] p-4 text-white">
            <div>
              <div className="text-sm font-bold">{site.name} support</div>
              <div className="mt-0.5 text-xs text-white/60">
                {link ? "Chat with us on WhatsApp" : "We reply to messages in the support inbox"}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close support panel"
              className="rounded-md p-1 hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="space-y-3 p-4">
            {link ? (
              <a
                href={link}
                target="_blank"
                rel="noreferrer noopener"
                className="flex items-center justify-between gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white transition hover:brightness-95"
              >
                <span className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4" /> Open WhatsApp chat
                </span>
                <ArrowRight className="h-4 w-4" />
              </a>
            ) : (
              <p className="rounded-xl bg-primary-light px-3 py-2.5 text-xs leading-5 text-primary-dark">
                WhatsApp support is not connected yet. Send us a message through the contact form and
                it reaches the same support inbox.
              </p>
            )}
            <Link
              to="/contact"
              className="flex items-center justify-between gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold transition hover:border-[#a78bfa]"
            >
              Contact support <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/faq"
              className="flex items-center justify-between gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold transition hover:border-[#a78bfa]"
            >
              Read the help centre <ArrowRight className="h-4 w-4" />
            </Link>
            {hoursText ? (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" /> {hoursText}
              </p>
            ) : (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" /> Operating hours are being confirmed.
              </p>
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close support" : "Open support"}
        aria-expanded={open}
        className="group grid h-14 w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-xl shadow-[#25D366]/35 transition hover:scale-105"
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-7 w-7" />}
      </button>
    </div>
  );
}
