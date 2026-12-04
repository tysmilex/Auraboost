import { Link } from "@tanstack/react-router";
import { site } from "@/config/site";

/**
 * AuraBoost logo mark from the brand guide: the angled "A" stroke with the
 * rounded counterweight. Drawn as SVG so it stays sharp at every size.
 * Colour comes from `currentColor` — Aura Orange by default, white on dark.
 */
export function BrandMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} role="img" aria-label={`${site.name} logo`}>
      <path
        d="M9.4 31.4 21 6.8"
        fill="none"
        stroke="currentColor"
        strokeWidth="9.2"
        strokeLinecap="round"
      />
      <path d="M25.4 31.4c4.6 0 7.4-3 7.4-7.2s-2.8-7.2-7.4-7.2z" fill="currentColor" />
    </svg>
  );
}

export function BrandLogo({
  className = "",
  onNavigate,
  variant = "dark",
  size = "md",
}: {
  className?: string;
  onNavigate?: () => void;
  /** "light" renders the reverse logo for dark or orange backgrounds. */
  variant?: "dark" | "light";
  size?: "md" | "lg";
}) {
  const light = variant === "light";
  return (
    <Link
      to="/"
      onClick={onNavigate}
      className={`inline-flex shrink-0 items-center gap-2.5 ${className}`}
      aria-label={`${site.name} home`}
    >
      <BrandMark
        className={`${size === "lg" ? "h-10 w-10" : "h-8 w-8"} ${light ? "text-white" : "text-primary"}`}
      />
      <span
        className={`font-display font-semibold tracking-[-0.03em] ${
          size === "lg" ? "text-2xl" : "text-[22px]"
        } ${light ? "text-white" : "text-charcoal"}`}
      >
        AuraBoost
      </span>
    </Link>
  );
}
