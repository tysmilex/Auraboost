import { Globe } from "lucide-react";
import { useCurrency } from "./CurrencyProvider";
import { isCurrencyCode } from "@/lib/currency";

/**
 * Currency picker for the site header. Shows only currencies that have a real
 * stored rate, so a customer can never pick a currency we cannot price.
 */
export function CurrencySelect({
  className = "",
  variant = "light",
}: {
  className?: string;
  variant?: "light" | "dark";
}) {
  const { currency, setCurrency, options } = useCurrency();

  if (options.length <= 1) return null;

  const tone =
    variant === "dark"
      ? "border-white/20 bg-white/10 text-white"
      : "border-border bg-white text-charcoal hover:border-primary-soft";

  return (
    <label
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-[13px] font-medium transition-colors ${tone} ${className}`}
    >
      <Globe className="h-4 w-4 opacity-70" aria-hidden="true" />
      <span className="sr-only">Display currency</span>
      <select
        value={currency}
        onChange={(event) => {
          const next = event.target.value;
          if (isCurrencyCode(next)) setCurrency(next);
        }}
        className="cursor-pointer appearance-none bg-transparent pr-1 font-semibold outline-none"
        aria-label="Display currency"
      >
        {options.map((code) => (
          <option key={code} value={code} className="text-charcoal">
            {code}
          </option>
        ))}
      </select>
    </label>
  );
}
