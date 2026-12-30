import { supabaseAdmin as supabaseAdminTyped } from "@/integrations/supabase/client.server";
import { applyStatusUpdate } from "@/lib/smm.functions";
import { callProviderRaw, loadProvider } from "@/lib/providers/provider.server";

/**
 * Supplier order status sync.
 *
 * Reads the real status from the supplier for open orders and applies it with
 * the shared rules in order-status-sync.ts. It only reads status (never
 * submits, cancels or refunds an order), so running it more than once is safe.
 *
 * The database timer calls this through /api/public/hooks/sync-orders. The
 * server also runs it on a timer and when a customer opens their orders, so
 * status updates do not depend on the database timer alone.
 */

const db = supabaseAdminTyped as any;

export type OpenOrderSyncResult = {
  synced: number;
  failed: number;
  perProvider: Record<string, number>;
};

export type OpenOrderSyncOptions = {
  /** Only sync this customer's orders. */
  userId?: string;
  /** Skip orders synced more recently than this. */
  minAgeMs?: number;
  /** Maximum open orders to inspect in one run. */
  limit?: number;
};

export async function syncOpenOrders(options: OpenOrderSyncOptions = {}): Promise<OpenOrderSyncResult> {
  const { userId, minAgeMs = 60_000, limit = 300 } = options;
  const result: OpenOrderSyncResult = { synced: 0, failed: 0, perProvider: {} };

  let query = db
    .from("orders")
    .select("*")
    .not("provider_order_id", "is", null)
    .in("status", ["pending", "processing"])
    .order("last_synced_at", { ascending: true, nullsFirst: true })
    .limit(limit);
  if (userId) query = query.eq("user_id", userId);

  const { data: rows, error } = await query;
  if (error) throw new Error(`Could not load open orders: ${error.message}`);

  const cutoff = Date.now() - Math.max(0, minAgeMs);
  const due = ((rows ?? []) as any[]).filter((order) => {
    if (minAgeMs <= 0) return true;
    const last = order.last_synced_at ? new Date(order.last_synced_at).getTime() : 0;
    return !Number.isFinite(last) || last <= cutoff;
  });
  if (!due.length) return result;

  const byProvider = new Map<string, any[]>();
  for (const order of due) {
    const code = String(order.provider ?? "n1panel");
    const list = byProvider.get(code) ?? [];
    list.push(order);
    byProvider.set(code, list);
  }

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  for (const [code, orders] of byProvider) {
    let prov;
    try {
      prov = await loadProvider(code);
    } catch (e: any) {
      result.failed += orders.length;
      console.error(`[order-sync] ${code}:`, e?.message ?? e);
      continue;
    }

    let syncedForProvider = 0;
    for (let i = 0; i < orders.length; i += 100) {
      const batch = orders.slice(i, i + 100);
      const ids = batch.map((order) => String(order.provider_order_id)).join(",");
      let json: any;
      try {
        json = await callProviderRaw(prov, { action: "status", orders: ids });
      } catch (e: any) {
        result.failed += batch.length;
        console.error(`[order-sync] ${code}:`, e?.message ?? e);
        break;
      }

      for (const order of batch) {
        const id = String(order.provider_order_id);
        // Multi-order replies are keyed by order id. Some panels return a bare
        // status object when only one order was requested.
        const reply =
          json?.[id] ??
          (batch.length === 1 && json && typeof json === "object" && "status" in json && !("error" in json)
            ? json
            : null);
        if (!reply || typeof reply !== "object") continue;
        try {
          await applyStatusUpdate(db, order, reply);
          syncedForProvider += 1;
          result.synced += 1;
        } catch (e: any) {
          result.failed += 1;
          console.error("[order-sync] could not apply status for order", order.id, e?.message ?? e);
        }
      }
      if (i + 100 < orders.length) await sleep(500);
    }
    result.perProvider[code] = syncedForProvider;
  }

  return result;
}

const ORDER_SYNC_INTERVAL_MS = 5 * 60 * 1000;
const ORDER_SYNC_START_DELAY_MS = 15 * 1000;

let started = false;
let running = false;
let timer: ReturnType<typeof setInterval> | null = null;

async function runBackgroundSync() {
  if (running) return;
  running = true;
  try {
    const result = await syncOpenOrders({ minAgeMs: 60_000 });
    if (result.synced || result.failed) {
      console.log(
        `[order-sync] synced=${result.synced} failed=${result.failed}`,
        JSON.stringify(result.perProvider),
      );
    }
  } catch (e: any) {
    console.error("[order-sync] background run failed:", e?.message ?? e);
  } finally {
    running = false;
  }
}

/** Start the in-process status sync once per server process. */
export function ensureOrderStatusSyncStarted(): void {
  if (started) return;
  started = true;
  const kickoff = setTimeout(() => {
    timer = setInterval(() => void runBackgroundSync(), ORDER_SYNC_INTERVAL_MS);
    const t = timer as unknown as { unref?: () => void };
    if (t && typeof t.unref === "function") t.unref();
    void runBackgroundSync();
  }, ORDER_SYNC_START_DELAY_MS);
  const k = kickoff as unknown as { unref?: () => void };
  if (k && typeof k.unref === "function") k.unref();
}
