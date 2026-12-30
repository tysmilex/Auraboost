import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDownRight, ArrowUpRight, CalendarDays, Megaphone, RefreshCw, Sparkles, Tag, Trash2 } from "lucide-react";
import { BrandIcon } from "@/components/BrandIcon";
import {
  UPDATE_KIND_LABELS,
  listCatalogUpdates,
  type CatalogUpdate,
  type CatalogUpdateKind,
} from "@/lib/updates/updates.functions";

export const Route = createFileRoute("/_authenticated/updates")({
  head: () => ({ meta: [{ title: "Updates | AuraBoost" }] }),
  component: UpdatesPage,
});

const KIND_STYLE: Record<CatalogUpdateKind, { badge: string; icon: typeof Sparkles }> = {
  new_service: {
    badge: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
    icon: Sparkles,
  },
  price_change: {
    badge: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
    icon: Tag,
  },
  service_update: {
    badge: "border-primary/30 bg-primary-light text-primary-dark dark:border-primary/40 dark:bg-primary-light dark:text-primary-dark",
    icon: ArrowUpRight,
  },
  removed: {
    badge: "border-red-300 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200",
    icon: Trash2,
  },
};

function formatDate(value: string) {
  return new Date(value).toLocaleString([], {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function UpdatesPage() {
  const listFn = useServerFn(listCatalogUpdates);
  const [platform, setPlatform] = useState("all");
  const [kind, setKind] = useState("all");
  const [days, setDays] = useState(0);

  const updatesQuery = useQuery({
    queryKey: ["catalog-updates", platform, kind, days],
    queryFn: () =>
      listFn({
        data: {
          platform: platform === "all" ? undefined : platform,
          kind: kind === "all" ? undefined : kind,
          days: days || undefined,
        },
      }),
    staleTime: 60_000,
  });

  const updates = updatesQuery.data?.updates ?? [];
  const platforms = updatesQuery.data?.platforms ?? [];
  const grouped = useMemo(() => {
    const map = new Map<string, CatalogUpdate[]>();
    for (const item of updates) {
      const key = new Date(item.created_at).toLocaleDateString([], { day: "2-digit", month: "long", year: "numeric" });
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [updates]);

  return (
    <div className="space-y-5 animate-float-up">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-primary-dark">Live catalogue</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">Updates</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            New services, price changes, detail updates and removals coming from our supplier catalogue sync. An entry
            appears here as soon as a live service changes upstream.
          </p>
        </div>
        <button
          type="button"
          onClick={() => updatesQuery.refetch()}
          className="btn-secondary h-10 shrink-0 self-start px-3.5 text-sm"
        >
          <RefreshCw className={`h-4 w-4 ${updatesQuery.isFetching ? "animate-spin" : ""}`} aria-hidden="true" /> Refresh
        </button>
      </header>

      <section className="grid gap-2 rounded-2xl border border-border bg-card p-3 sm:grid-cols-3 sm:p-4" aria-label="Filter updates">
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">Platform</span>
          <select
            value={platform}
            onChange={(event) => setPlatform(event.target.value)}
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base sm:text-sm"
          >
            <option value="all">All platforms</option>
            {platforms.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">Type</span>
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value)}
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base sm:text-sm"
          >
            <option value="all">All update types</option>
            {(Object.keys(UPDATE_KIND_LABELS) as CatalogUpdateKind[]).map((key) => (
              <option key={key} value={key}>
                {UPDATE_KIND_LABELS[key]}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">Date</span>
          <select
            value={days}
            onChange={(event) => setDays(Number(event.target.value))}
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base sm:text-sm"
          >
            <option value={0}>All dates</option>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </label>
      </section>

      {updatesQuery.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-24 animate-pulse rounded-2xl border border-border bg-card" />
          ))}
        </div>
      ) : updatesQuery.isError ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <p className="font-semibold">The updates feed could not load.</p>
          <p className="mt-1">{updatesQuery.error?.message ?? "Check your connection and try again."}</p>
          <button type="button" onClick={() => updatesQuery.refetch()} className="btn-secondary mt-3 h-10 px-3 text-sm">
            <RefreshCw className="h-4 w-4" aria-hidden="true" /> Retry
          </button>
        </div>
      ) : updates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-14 text-center">
          <Megaphone className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold">No updates match this filter yet.</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            When the supplier catalogue sync adds a service, changes a price or withdraws a service, the update appears
            here automatically. Try clearing a filter or check again later.
          </p>
          {(platform !== "all" || kind !== "all" || days !== 0) && (
            <button
              type="button"
              onClick={() => {
                setPlatform("all");
                setKind("all");
                setDays(0);
              }}
              className="btn-secondary mt-4 h-10 px-3.5 text-sm"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(([date, items]) => (
            <section key={date} aria-label={date}>
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> {date}
              </h2>
              <ul className="mt-2.5 space-y-2.5">
                {items.map((item) => {
                  const style = KIND_STYLE[item.kind] ?? KIND_STYLE.service_update;
                  const Icon = style.icon;
                  return (
                    <li key={item.id} className="rounded-2xl border border-border bg-card p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${style.badge}`}>
                              <Icon className="h-3 w-3" aria-hidden="true" />
                              {UPDATE_KIND_LABELS[item.kind] ?? "Update"}
                            </span>
                            {item.platform && (
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                                <BrandIcon name={item.platform} className="h-3.5 w-3.5" />
                                {item.platform}
                              </span>
                            )}
                            {item.service_id && (
                              <span className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-bold text-foreground">
                                ID {item.service_id}
                              </span>
                            )}
                          </div>
                          <h3 className="mt-2 break-words text-sm font-bold leading-snug text-foreground">
                            {item.service_name}
                          </h3>
                          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.summary}</p>
                          {item.category && (
                            <p className="mt-1 break-words text-[11px] text-muted-foreground">Category: {item.category}</p>
                          )}
                        </div>
                        <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                          {formatDate(item.created_at)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
