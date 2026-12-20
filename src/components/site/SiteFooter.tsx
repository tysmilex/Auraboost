import { Link } from "@tanstack/react-router";
import { Mail, Phone, MapPin, Clock, Instagram, Twitter, Facebook, Youtube, Music2 } from "lucide-react";
import { BrandLogo } from "./Brand";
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

const PLATFORM_LINKS = [
  { label: "Services", href: "/#services" },
  { label: "How it works", href: "/how-it-works" },
  { label: "Why AuraBoost", href: "/#why" },
  { label: "About", href: "/about" },
  { label: "Create an account", href: "/auth" },
];

const SERVICE_LINKS = [
  { label: "SMM Panel", href: "/smm-panel" },
  { label: "Social Media Marketing Services", href: "/social-media-marketing-services" },
  { label: "Instagram Followers", href: "/buy-instagram-followers" },
  { label: "Instagram Likes", href: "/buy-instagram-likes" },
  { label: "Instagram Views", href: "/buy-instagram-views" },
  { label: "TikTok Followers", href: "/buy-tiktok-followers" },
  { label: "TikTok Likes", href: "/buy-tiktok-likes" },
  { label: "YouTube Views", href: "/buy-youtube-views" },
];

const LEARN_LINKS = [
  { label: "All guides", href: "/learn" },
  { label: "What is an SMM panel?", href: "/learn/what-is-an-smm-panel" },
  { label: "How to choose an SMM panel", href: "/learn/how-to-choose-an-smm-panel" },
  { label: "Instagram followers vs likes", href: "/learn/instagram-followers-vs-instagram-likes" },
  { label: "Help centre", href: "/faq" },
  { label: "Tutorials", href: "/tutorials" },
];

const SUPPORT_LINKS = [
  { label: "Contact us", href: "/contact" },
  { label: "Support", href: "/support" },
  { label: "System status", href: "/status" },
];

const LEGAL_LINKS = [
  { label: "Terms of Service", href: "/terms-of-service" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Refund & Cancellation", href: "/refund-policy" },
  { label: "Acceptable Use", href: "/acceptable-use-policy" },
];

function SocialIcon({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer noopener"
      aria-label={label}
      className="grid h-11 w-11 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/80 transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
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
    <footer className="bg-charcoal text-white">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <BrandLogo variant="light" />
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

          <FooterColumn title="Services" links={SERVICE_LINKS} />
          <FooterColumn title="Learn" links={LEARN_LINKS} />
          <FooterColumn title="Platform" links={[...PLATFORM_LINKS, ...SUPPORT_LINKS]} />

          <div>
            <h4 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">
              Contact
            </h4>
            <ul className="space-y-3 text-sm text-white/65">
              {business.legalName && <li className="text-white/80">{business.legalName}</li>}
              {email && (
                <li className="flex items-start gap-2">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <a href={email} className="inline-flex min-h-11 items-center break-all hover:text-white">
                    {business.email}
                  </a>
                </li>
              )}
              {tel && (
                <li className="flex items-start gap-2">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <a href={tel} className="inline-flex min-h-11 items-center hover:text-white">
                    {business.phone}
                  </a>
                </li>
              )}
              {business.address && (
                <li className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{business.address}</span>
                </li>
              )}
              {business.hours && (
                <li className="flex items-start gap-2">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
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
              <Link key={l.href} to={l.href} className="inline-flex min-h-11 items-center transition-colors hover:text-white">
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { label: string; href: string }[];
}) {
  return (
    <div>
      <h4 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">{title}</h4>
      <ul className="space-y-2.5">
        {links.map((link) => (
          <li key={link.href}>
            <a href={link.href} className="inline-flex min-h-11 items-center text-sm text-white/70 transition-colors hover:text-white">
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
