import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listProducts } from "@/lib/catalog/catalog.functions";
import { Loader2, Search } from "lucide-react";
import { useCurrency } from "@/components/CurrencyProvider";

export const Route = createFileRoute("/_authenticated/services-catalog")({
  head: () => ({ meta: [{ title: "Services | AuraBoost" }] }),
  component: ServicesCatalog,
});

function ServicesCatalog() {
  const { format } = useCurrency();
  const listFn = useServerFn(listProducts);
  const { data, isLoading } = useQuery({
    queryKey: ["products"],
    queryFn: () => listFn({ data: {} }),
  });
  const products = (data?.products ?? []) as any[];
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return products;
    return products.filter((p) =>
      [p.display_name, p.platform, p.category]
        .filter(Boolean)
        .some((v: string) => String(v).toLowerCase().includes(s))
    );
  }, [products, q]);

  return (
    <div className="space-y-5 sm:space-y-6 animate-float-up">
      <div>
        <h1 className="text-xl font-black sm:text-3xl">Services</h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">Browse the full price list. Head to New Order to place an order.</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search services…"
          className="w-full rounded-xl border border-input bg-background py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6A00] sm:rounded-2xl sm:py-3"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card sm:rounded-3xl">
        {isLoading ? (
          <div className="p-10 text-center text-muted-foreground"><Loader2 className="inline h-5 w-5 animate-spin" /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-xs sm:text-sm">
              <thead className="bg-muted/40 text-[10px] uppercase tracking-wider text-muted-foreground sm:text-xs">
                <tr>
                  <th className="px-3 py-2.5 text-left sm:px-4 sm:py-3">Platform</th>
                  <th className="px-3 py-2.5 text-left sm:px-4 sm:py-3">Service</th>
                  <th className="px-3 py-2.5 text-right sm:px-4 sm:py-3">Rate / 1000</th>
                  <th className="px-3 py-2.5 text-right sm:px-4 sm:py-3">Min</th>
                  <th className="px-3 py-2.5 text-right sm:px-4 sm:py-3">Max</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/30">
                    <td className="px-3 py-2.5 sm:px-4 sm:py-3">{p.platform}</td>
                    <td className="px-3 py-2.5 sm:px-4 sm:py-3">{p.display_name}</td>
                    <td className="px-3 py-2.5 text-right font-semibold sm:px-4 sm:py-3">{format(Number(p.selling_per_1k) || 0)}</td>
                    <td className="px-3 py-2.5 text-right sm:px-4 sm:py-3">{p.min_order?.toLocaleString() ?? "—"}</td>
                    <td className="px-3 py-2.5 text-right sm:px-4 sm:py-3">{p.max_order?.toLocaleString() ?? "—"}</td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-muted-foreground">No services match your search.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
