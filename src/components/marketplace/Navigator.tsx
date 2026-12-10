import { BrandIcon } from "@/components/BrandIcon";

export type PlatformItem = { key: string; icon: string; count: number };

/** Selectable platform cards: icon, name, live service count. */
export function PlatformGrid({
  items,
  value,
  onChange,
  totalCount,
}: {
  items: PlatformItem[];
  value: string;
  onChange: (key: string) => void;
  totalCount: number;
}) {
  const all = [{ key: "All Services", icon: "All", count: totalCount }, ...items];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6" role="group" aria-label="Social media platform">
      {all.map((item) => {
        const active = value === item.key;
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.key)}
            className={`group flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all ${
              active
                ? "border-primary bg-primary-light shadow-sm"
                : "border-border bg-card hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md hover:shadow-black/[0.04]"
            }`}
          >
            <span
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border transition-colors ${
                active ? "border-primary/25 bg-card" : "border-border bg-secondary group-hover:bg-card"
              }`}
            >
              <BrandIcon name={item.icon} className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0">
              <span className={`block truncate text-[13px] font-semibold ${active ? "text-primary-dark" : "text-foreground"}`}>
                {item.key}
              </span>
              <span className="block text-[11px] text-muted-foreground">
                {item.count.toLocaleString()} service{item.count === 1 ? "" : "s"}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Subcategory chips for the selected platform, in taxonomy order. */
export function CategoryBar({
  items,
  value,
  onChange,
  platformLabel,
}: {
  items: { key: string; count: number }[];
  value: string;
  onChange: (key: string) => void;
  platformLabel: string;
}) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  const chips = [{ key: "All", count: total }, ...items];
  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-1 scrollbar-hide">
      <div className="flex w-max items-center gap-2" role="tablist" aria-label={`${platformLabel} categories`}>
        {chips.map((chip) => {
          const active = value === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(chip.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-medium transition-colors ${
                active
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-card text-slate hover:border-primary/40 hover:text-foreground"
              }`}
            >
              {chip.key === "All" ? `All ${platformLabel}` : chip.key}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                  active ? "bg-white/20 text-white" : "bg-secondary text-muted-foreground"
                }`}
              >
                {chip.count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
