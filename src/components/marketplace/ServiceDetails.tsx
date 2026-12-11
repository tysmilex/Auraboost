import {
  BadgeCheck,
  Clock3,
  Gauge,
  Info,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Timer,
  TrendingDown,
} from "lucide-react";
import type { MarketplaceService } from "@/lib/marketplace/marketplace.functions";
import { useCurrency } from "@/components/CurrencyProvider";

/** Short, plain explanations for the technical labels. */
const HELP: Record<string, string> = {
  Refill:
    "The supplier replaces units that drop off inside the stated period. Conditions apply, such as keeping the account public.",
  "No refill": "The supplier does not replace units that drop off.",
  "Start time": "When processing should begin. It is an estimate, not a promise.",
  Speed: "The supplier's stated delivery rate, such as 20,000 units per day.",
  Drop: "The supplier's note about units that may disappear after delivery.",
  "Average delivery": "The average time to complete an order, based on recent orders.",
  Quality: "The supplier's own label for the accounts or audience.",
  Guarantee: "The guarantee period stated on the supplier's service page.",
};

function InfoTip({ term }: { term: keyof typeof HELP }) {
  return (
    <span className="group/tip relative inline-flex shrink-0">
      <button
        type="button"
        aria-label={`What ${term} means`}
        className="grid h-4 w-4 place-items-center rounded-full text-muted-foreground transition-colors hover:text-primary-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
      >
        <Info className="h-3.5 w-3.5" />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-56 -translate-x-1/2 rounded-lg bg-charcoal px-3 py-2 text-[11px] font-normal leading-relaxed text-white opacity-0 shadow-xl transition-opacity group-hover/tip:opacity-100 group-focus-within/tip:opacity-100"
      >
        {HELP[term]}
      </span>
    </span>
  );
}

function SpecCard({
  icon: Icon,
  label,
  value,
  term,
  accent,
}: {
  icon: typeof Clock3;
  label: string;
  value: string;
  term?: keyof typeof HELP;
  accent?: "good" | "warn";
}) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-background px-3 py-2.5">
      <div className="flex items-center gap-1.5">
        <Icon className={`h-3.5 w-3.5 shrink-0 ${accent === "good" ? "text-emerald-600" : accent === "warn" ? "text-amber-600" : "text-primary"}`} />
        <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{label}</dt>
        {term && <InfoTip term={term} />}
      </div>
      <dd className="mt-1.5 text-[12px] font-semibold leading-snug text-foreground">{value}</dd>
    </div>
  );
}

/**
 * The full description for the selected service. Facts come from the
 * supplier's own service page and limits. A fact the supplier does not state
 * is not shown, so no field ever reads "not specified".
 */
export function ServiceDetails({ service }: { service: MarketplaceService }) {
  const { format } = useCurrency();
  const f = service.facts;
  const guaranteeText = service.guarantee_text || "No";
  const hasGuarantee = guaranteeText.toLowerCase() !== "no";

  return (
    <section className="space-y-3" aria-label="Service description">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Service details</h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Facts from the supplier's service page.</p>
        </div>
        <span className="rounded-full border border-border bg-secondary px-2 py-1 font-mono text-[10px] font-bold text-slate">
          ID {service.supplier_id}
        </span>
      </div>

      {service.description?.trim() ? (
        <div className="space-y-1 rounded-xl border border-border bg-secondary/50 p-3 text-[12px] leading-relaxed text-slate">
          {service.description
            .split(/\r?\n/)
            .filter(Boolean)
            .map((line) => (
              <p key={line}>{line}</p>
            ))}
        </div>
      ) : null}

      <dl className="grid grid-cols-2 gap-2">
        {f.startTime && <SpecCard icon={Clock3} label="Start time" value={f.startTime} term="Start time" />}
        {f.speed && <SpecCard icon={Gauge} label="Speed" value={f.speed} term="Speed" />}
        {f.quality && <SpecCard icon={Sparkles} label="Quality" value={f.quality} term="Quality" />}
        <SpecCard
          icon={hasGuarantee ? ShieldCheck : ShieldAlert}
          label="Guarantee"
          value={guaranteeText}
          term={hasGuarantee ? "Guarantee" : "No refill"}
          accent={hasGuarantee ? "good" : "warn"}
        />
        {f.drop && <SpecCard icon={TrendingDown} label="Drop" value={f.drop} term="Drop" />}
        {f.avgDelivery && <SpecCard icon={Timer} label="Average delivery" value={f.avgDelivery} term="Average delivery" />}
      </dl>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-[11px]">
        <span className="text-muted-foreground">Order range</span>
        <span className="font-semibold tabular-nums">
          {service.min_order.toLocaleString()} – {service.max_order.toLocaleString()}
        </span>
        <span className="text-muted-foreground">·</span>
        <span className="text-muted-foreground">Price per 1,000</span>
        <span className="font-semibold tabular-nums">{format(service.price_per_1k_ngn)}</span>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
          <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-emerald-800 dark:text-emerald-300">
            <BadgeCheck className="h-3.5 w-3.5" /> What you get
          </h4>
          <ul className="mt-2 space-y-1.5">
            {f.benefits.map((item) => (
              <li key={item} className="flex gap-2 text-[11px] leading-relaxed text-emerald-900/90 dark:text-emerald-200/90">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-600" />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900 dark:bg-amber-950/30">
          <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-amber-800 dark:text-amber-300">
            <ShieldAlert className="h-3.5 w-3.5" /> Conditions
          </h4>
          <ul className="mt-2 space-y-1.5">
            {f.conditions.map((item) => (
              <li key={item} className="flex gap-2 text-[11px] leading-relaxed text-amber-900/90 dark:text-amber-200/90">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-600" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
