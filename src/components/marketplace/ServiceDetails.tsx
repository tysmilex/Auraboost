import { BadgeCheck, Clock3, Gauge, Info, ShieldAlert, ShieldCheck, Sparkles, Timer, TrendingDown } from "lucide-react";
import type { MarketplaceService } from "@/lib/marketplace/marketplace.functions";
import { useCurrency } from "@/components/CurrencyProvider";

const NOT_STATED = "Not specified by supplier";

const HELP: Record<string, string> = {
  Refill: "The supplier may replace units that drop off inside the stated period. Conditions apply, such as keeping the account public.",
  "No refill": "The supplier does not replace units that drop off. No money is returned for a drop after delivery.",
  "Start time": "When the supplier says processing should begin. It is an estimate, not a promise.",
  Speed: "The supplier's stated delivery rate, such as 20,000 units per day.",
  Drop: "The supplier's note about units that may disappear after delivery.",
  "Average delivery": "The average time to complete an order. If the supplier gives no value, we do not guess.",
  Quality: "The supplier's own label for the audience or accounts, such as Real, Mix or Targeted.",
  Guarantee: "A supplier-backed refill or guarantee. The filter only shows services with this enabled.",
};

function InfoTip({ term }: { term: keyof typeof HELP }) {
  return (
    <span className="group/tip relative inline-flex shrink-0">
      <button type="button" aria-label={`What ${term} means`} className="grid h-4 w-4 place-items-center rounded-full text-muted-foreground transition-colors hover:text-primary-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
        <Info className="h-3.5 w-3.5" />
      </button>
      <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-56 -translate-x-1/2 rounded-lg bg-charcoal px-3 py-2 text-[11px] font-normal leading-relaxed text-white opacity-0 shadow-xl transition-opacity group-hover/tip:opacity-100 group-focus-within/tip:opacity-100">
        {HELP[term]}
      </span>
    </span>
  );
}

function SpecCard({ icon: Icon, label, value, term, accent }: { icon: typeof Clock3; label: string; value: string; term?: keyof typeof HELP; accent?: "good" | "warn" }) {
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

export function ServiceDetails({ service }: { service: MarketplaceService }) {
  const { format } = useCurrency();
  const f = service.facts;
  const guaranteeText = service.refill ? f.guaranteePeriod || "Refill available" : "No guarantee";

  return (
    <section className="space-y-3" aria-label="Service description">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">Service details</h3>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Read from the supplier's record and service name. Blank fields are not guessed.</p>
        </div>
        <span className="rounded-full border border-border bg-secondary px-2 py-1 font-mono text-[10px] font-bold text-slate">ID {service.supplier_id}</span>
      </div>

      <p className="rounded-xl border border-border bg-secondary/50 p-3 text-[12px] leading-relaxed text-slate">
        {service.description?.trim() || `${service.display_name}. This is the supplier's category "${service.subcategory.slice(0, 80)}". The supplier gives no separate description for this service, so the facts below come only from its name, limits and API flags.`}
      </p>

      <dl className="grid grid-cols-2 gap-2">
        <SpecCard icon={Clock3} label="Start time" value={f.startTime || NOT_STATED} term="Start time" />
        <SpecCard icon={Gauge} label="Speed" value={f.speed || NOT_STATED} term="Speed" />
        <SpecCard icon={Sparkles} label="Quality" value={f.quality || NOT_STATED} term="Quality" />
        <SpecCard icon={service.refill ? ShieldCheck : ShieldAlert} label="Guarantee" value={guaranteeText} term={service.refill ? "Guarantee" : "No refill"} accent={service.refill ? "good" : "warn"} />
        <SpecCard icon={TrendingDown} label="Drop" value={f.drop || NOT_STATED} term="Drop" />
        <SpecCard icon={Timer} label="Average delivery" value={f.avgDelivery || NOT_STATED} term="Average delivery" />
      </dl>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-[11px]">
        <span className="text-muted-foreground">Order range</span>
        <span className="font-semibold tabular-nums">{service.min_order.toLocaleString()} – {service.max_order.toLocaleString()}</span>
        <span className="text-muted-foreground">·</span>
        <span className="text-muted-foreground">Price per 1,000</span>
        <span className="font-semibold tabular-nums">{format(service.price_per_1k_ngn)}</span>
      </div>

      {f.conflict && (
        <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12px] leading-relaxed text-amber-800 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span><strong className="font-semibold">Supplier conflict:</strong> {f.conflict}</span>
        </p>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900 dark:bg-emerald-950/30">
          <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-emerald-800 dark:text-emerald-300"><BadgeCheck className="h-3.5 w-3.5" /> What you get</h4>
          <ul className="mt-2 space-y-1.5">
            {f.benefits.map((item) => (
              <li key={item} className="flex gap-2 text-[11px] leading-relaxed text-emerald-900/90 dark:text-emerald-200/90"><span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-emerald-600" />{item}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900 dark:bg-amber-950/30">
          <h4 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-amber-800 dark:text-amber-300"><ShieldAlert className="h-3.5 w-3.5" /> Conditions and limits</h4>
          <ul className="mt-2 space-y-1.5">
            {f.conditions.map((item) => (
              <li key={item} className="flex gap-2 text-[11px] leading-relaxed text-amber-900/90 dark:text-amber-200/90"><span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-amber-600" />{item}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
