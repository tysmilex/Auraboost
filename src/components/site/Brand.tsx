import { Link } from "@tanstack/react-router";
import { site } from "@/config/site";

/**
 * AuraBoost mark: a soft "aura" ring with an upward boost arrow.
 * Pure SVG so it stays crisp everywhere and needs no image asset.
 */
export function BrandMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label={`${site.name} logo`}>
      <defs>
        <linearGradient id="aura-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7c3aed" />
          <stop offset="55%" stopColor="#4f46e5" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill="url(#aura-grad)" />
      <circle cx="24" cy="24" r="13" fill="none" stroke="white" strokeOpacity="0.35" strokeWidth="2" />
      <path
        d="M16 29.5c4.2-1.2 6.1-4.4 8-8.3 1.9 3.9 3.8 7.1 8 8.3"
        fill="none"
        stroke="white"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="18.5" r="2.6" fill="white" />
    </svg>
  );
}

export function BrandLogo({
  className = "",
  onNavigate,
}: {
  className?: string;
  onNavigate?: () => void;
}) {
  return (
    <Link
      to="/"
      onClick={onNavigate}
      className={`flex items-center gap-2.5 shrink-0 ${className}`}
      aria-label={`${site.name} home`}
    >
      <BrandMark />
      <span className="font-display text-xl font-extrabold tracking-tight">
        Aura<span className="aura-text">Boost</span>
      </span>
    </Link>
  );
}
