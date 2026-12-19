import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Award, Loader2, RefreshCw, Save, Users } from "lucide-react";
import { toast } from "sonner";
import {
  adminLoyaltyOverview,
  adminRecalculateLoyalty,
  adminUpdateLoyaltyLevels,
} from "@/lib/loyalty/loyalty.functions";
import { badgeDefinition, NGN } from "@/lib/loyalty/levels";

export const Route = createFileRoute("/control-panel/loyalty")({
  head: () => ({ meta: [{ title: "Loyalty | Admin" }, { name: "robots", content: "noindex" }] }),
  component: LoyaltyAdminPage,
});

const formatDate = (value: string | null | undefined) =>
  value
    ? new Date(value).toLocaleString(undefined, {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

function LoyaltyAdminPage() {
  const qc = useQueryClient();
  const overviewFn = useServerFn(adminLoyaltyOverview);
  const updateFn = useServerFn(adminUpdateLoyaltyLevels);
  const recalcFn = useServerFn(adminRecalculateLoyalty);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-loyalty"],
    queryFn: () => overviewFn({}),
  });

  const [draft, setDraft] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!data?.levels) return;
    setDraft(
      Object.fromEntries(
        (data.levels as any[]).map((level) => [level.code, String(level.min_spend_ngn)]),
      ),
    );
  }, [data?.levels]);

  const saveMut = useMutation({
    mutationFn: () =>
      updateFn({
        data: {
          levels: (data?.levels ?? []).map((level: any) => ({
            code: level.code,
            min_spend_ngn: Number(draft[level.code]),
          })),
        },
      }),
    onSuccess: (result: any) => {
      toast.success(`Thresholds saved. ${result.recalculated} customer record(s) recalculated.`);
      qc.invalidateQueries({ queryKey: ["admin-loyalty"] });
    },
    onError: (error: any) => toast.error(error?.message ?? "Could not save thresholds"),
  });

  const recalcMut = useMutation({
    mutationFn: () => recalcFn({}),
    onSuccess: (result: any) => {
      toast.success(`Recalculated ${result.recalculated} customer record(s).`);
      qc.invalidateQueries({ queryKey: ["admin-loyalty"] });
    },
    onError: (error: any) => toast.error(error?.message ?? "Recalculation failed"),
  });

  const levels = data?.levels ?? [];
  const customers = data?.customers ?? [];
  const distribution = data?.distribution ?? {};
  const events = data?.recentEvents ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold">
            <Award className="h-6 w-6 text-primary" /> Loyalty programme
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Recognition-only membership. Eligible spend counts completed AuraBoost orders in NGN
            after refunds; deposits and failed or cancelled orders are excluded. Customers cannot
            edit their own loyalty data.
          </p>
        </div>
        <button
          onClick={() => recalcMut.mutate()}
          disabled={recalcMut.isPending}
          className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-50"
        >
          {recalcMut.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}{" "}
          Recalculate all
        </button>
      </div>

      {isLoading || !data ? (
        <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 p-6 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading loyalty data…
        </div>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-3">
            <Card label="Customers" value={data.totals.customers.toLocaleString()} icon={Users} />
            <Card
              label="Total eligible spending"
              value={NGN(data.totals.totalEligibleSpendNgn)}
              icon={Award}
            />
            <Card
              label="Badges awarded"
              value={data.totals.totalBadges.toLocaleString()}
              icon={Award}
            />
          </section>

          <section className="rounded-lg border border-slate-800 bg-slate-900 p-4">
            <h2 className="text-sm font-semibold text-slate-100">Membership distribution</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-3 xl:grid-cols-6">
              {levels.map((level: any) => (
                <div
                  key={level.code}
                  className="rounded-md border border-slate-800 bg-slate-950/60 px-3 py-2"
                >
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="h-2 w-2 rounded-full" style={{ background: level.color }} />{" "}
                    {level.name}
                  </div>
                  <div className="mt-1 text-xl font-semibold tabular-nums text-slate-100">
                    {distribution[level.code] ?? 0}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-slate-800 bg-slate-900 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">Spending thresholds (NGN)</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Each threshold must rise above the previous level. Starter stays at ₦0. Changes
                  recalculate memberships and are written to the admin audit log.
                </p>
              </div>
              <button
                onClick={() => saveMut.mutate()}
                disabled={saveMut.isPending}
                className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-50"
              >
                {saveMut.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}{" "}
                Save thresholds
              </button>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {levels.map((level: any) => (
                <label key={level.code} className="block space-y-1.5 text-xs text-slate-400">
                  <span className="flex items-center justify-between">
                    <span className="font-medium text-slate-300">{level.name}</span>
                    <span className="font-mono text-[10px] text-slate-500">{level.code}</span>
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={draft[level.code] ?? String(level.min_spend_ngn)}
                    disabled={level.code === "starter"}
                    onChange={(event) =>
                      setDraft((prev) => ({ ...prev, [level.code]: event.target.value }))
                    }
                    className="w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm tabular-nums text-slate-100 disabled:opacity-60"
                  />
                  <span className="block text-[11px] text-slate-500">
                    {NGN(Number(draft[level.code] ?? level.min_spend_ngn))}
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section className="overflow-hidden rounded-lg border border-slate-800 bg-slate-900">
            <div className="border-b border-slate-800 p-4">
              <h2 className="text-sm font-semibold text-slate-100">Customer memberships</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Sorted by eligible spending. Badges are awarded automatically by the backend and
                stay visible once earned.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-950/50 text-xs uppercase text-slate-500">
                  <tr>
                    {[
                      "Customer",
                      "Eligible spend",
                      "Level",
                      "Highest",
                      "Latest upgrade",
                      "Badges",
                      "Joined",
                    ].map((heading) => (
                      <th key={heading} className="whitespace-nowrap px-3 py-2 text-left">
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {customers.map((customer: any) => (
                    <tr key={customer.userId} className="border-t border-slate-800 align-top">
                      <td className="px-3 py-2 text-slate-200">{customer.email}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-emerald-300">
                        {NGN(customer.eligibleSpendNgn)}
                      </td>
                      <td className="px-3 py-2 capitalize text-slate-200">
                        {levels.find((l: any) => l.code === customer.currentLevel)?.name ??
                          customer.currentLevel}
                      </td>
                      <td className="px-3 py-2 capitalize text-slate-400">
                        {levels.find((l: any) => l.code === customer.highestLevel)?.name ??
                          customer.highestLevel}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-400">
                        {formatDate(customer.lastUpgradeAt)}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex max-w-[280px] flex-wrap gap-1">
                          {customer.badges.length ? (
                            customer.badges.map((badge: any) => (
                              <span
                                key={badge.code}
                                title={badgeDefinition(badge.code).description}
                                className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300"
                              >
                                {badgeDefinition(badge.code).name}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-500">—</span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-500">
                        {new Date(customer.memberSince).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                  {customers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-6 text-center text-slate-500">
                        No customers yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-lg border border-slate-800 bg-slate-900 p-4">
            <h2 className="text-sm font-semibold text-slate-100">Recent loyalty activity</h2>
            {events.length ? (
              <ul className="mt-3 space-y-2 text-xs">
                {events.map((event: any) => (
                  <li
                    key={event.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/70 pb-2 last:border-0"
                  >
                    <span className="text-slate-300">
                      <span className="font-semibold text-slate-100">
                        {event.email ?? "Unknown customer"}
                      </span>{" "}
                      {event.event_type === "level_upgrade" &&
                        `upgraded to ${levels.find((l: any) => l.code === event.level_code)?.name ?? event.level_code}`}
                      {event.event_type === "level_adjusted" &&
                        `level adjusted to ${levels.find((l: any) => l.code === event.level_code)?.name ?? event.level_code}`}
                      {event.event_type === "badge_awarded" &&
                        `earned ${badgeDefinition(event.badge_code).name}`}
                      {!["level_upgrade", "level_adjusted", "badge_awarded"].includes(
                        event.event_type,
                      ) && event.event_type.replace(/_/g, " ")}
                    </span>
                    <span className="text-slate-500">{formatDate(event.created_at)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-500">No loyalty events recorded yet.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Card({ label, value, icon: Icon }: { label: string; value: string; icon: any }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900 p-4">
      <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
        {label} <Icon className="h-4 w-4 text-slate-400" />
      </div>
      <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-100">{value}</div>
    </div>
  );
}
