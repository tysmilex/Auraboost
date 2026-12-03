import { Link } from "@tanstack/react-router";
import { Mail, Phone, MapPin, Clock, Instagram, Twitter, Facebook, Youtube, Music2 } from "lucide-react";
import { BrandMark } from "./Brand";
import {
  businessDefaults,
  isConfigured,
  mailtoLink,
  site,
  socialDefaults,
  telLink,
  type BusinessProfile,
  type SocialLinks,
} from "@/config/site";

const PRODUCT_LINKS = [
  { label: "Services", href: "/#services" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Why AuraBoost", href: "/#why" },
  { label: "Create an account", href: "/auth" },
];

const SUPPORT_LINKS = [
  { label: "Help centre", href: "/faq" },
  { label: "Contact us", href: "/contact" },
  { label: "System status", href: "/status" },
  { label: "Tutorials", href: "/tutorials" },
];

const LEGAL_LINKS = [
  { label: "Terms of Service", href: "/terms-of-service" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Refund & Cancellation", href: "/refund-policy" },
  { label: "Acceptable Use", href: "/acceptable-use-policy" },
];

function SocialIcon({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={label}
      className="grid h-9 w-9 place-items-center rounded-lg bg-white/5 transition hover:bg-[#7c3aed]"
    >
      {children}
    </a>
  );
}

export function SiteFooter({
  business = businessDefaults,
  social = socialDefaults,
}: {
  business?: BusinessProfile;
  social?: SocialLinks;
}) {
  const email = mailtoLink(business.email);
  const tel = telLink(business.phone);
  const socials = [
    { href: social.instagram, label: "Instagram", icon: <Instagram className="h-4 w-4" /> },
    { href: social.x, label: "X", icon: <Twitter className="h-4 w-4" /> },
    { href: social.tiktok, label: "TikTok", icon: <Music2 className="h-4 w-4" /> },
    { href: social.facebook, label: "Facebook", icon: <Facebook className="h-4 w-4" /> },
    { href: social.youtube, label: "YouTube", icon: <Youtube className="h-4 w-4" /> },
  ].filter((s) => isConfigured(s.href));

  return (
    <footer className="bg-[#0d0b1a] text-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2.5">
              <BrandMark />
              <span className="font-display text-xl font-extrabold tracking-tight">
                Aura<span className="aura-text">Boost</span>
              </span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-6 text-white/65">
              {business.description || site.description}
            </p>
            {socials.length > 0 && (
              <div className="mt-5 flex gap-2">
                {socials.map((s) => (
                  <SocialIcon key={s.label} href={s.href} label={s.label}>
                    {s.icon}
                  </SocialIcon>
                ))}
              </div>
            )}
          </div>

          <FooterColumn title="Platform" links={PRODUCT_LINKS} />
          <FooterColumn title="Support" links={SUPPORT_LINKS} />

          <div>
            <h4 className="mb-4 text-sm font-bold uppercase tracking-wider text-white/90">Contact</h4>
            <ul className="space-y-3 text-sm text-white/65">
              {business.legalName && (
                <li className="text-white/80">{business.legalName}</li>
              )}
              {email && (
                <li className="flex items-start gap-2">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#a78bfa]" />
                  <a href={email} className="hover:text-white">{business.email}</a>
                </li>
              )}
              {tel && (
                <li className="flex items-start gap-2">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#a78bfa]" />
                  <a href={tel} className="hover:text-white">{business.phone}</a>
                </li>
              )}
              {business.address && (
                <li className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#a78bfa]" />
                  <span>{business.address}</span>
                </li>
              )}
              {business.hours && (
                <li className="flex items-start gap-2">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#a78bfa]" />
                  <span>{business.hours}</span>
                </li>
              )}
              {!email && !tel && !business.address && (
                <li className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs leading-5 text-white/60">
                  Direct email, phone and WhatsApp details are being finalised. In the meantime the{" "}
                  <Link to="/contact" className="font-semibold text-white underline">
                    contact form
                  </Link>{" "}
                  reaches the support inbox and every message is answered there.
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-white/55 md:flex-row">
          <div>
            © {new Date().getFullYear()} {site.name}. All rights reserved.
          </div>
          <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
            {LEGAL_LINKS.map((l) => (
              <Link key={l.href} to={l.href} className="transition hover:text-white">
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: { label: string; href: string }[] }) {
  return (
    <div>
      <h4 className="mb-4 text-sm font-bold uppercase tracking-wider text-white/90">{title}</h4>
      <ul className="space-y-2.5">
        {links.map((link) => (
          <li key={link.href}>
            <a href={link.href} className="text-sm text-white/65 transition hover:text-white">
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
