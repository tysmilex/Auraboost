import { supabase } from "@/integrations/supabase/client";

/**
 * Shared customer wallet read.
 *
 * The browser may only read the signed-in customer's own wallet (RLS). Every
 * screen uses this same query key and shape so the header, dashboard, wallet
 * page and order forms always agree and never fall back to a fake ₦0.00 before
 * the real row has arrived.
 */
export type MyWallet = {
  balance: number;
  currency: string;
  exists: boolean;
};

export function walletQueryKey(userId: string) {
  return ["wallet", userId] as const;
}

export async function fetchMyWallet(userId: string): Promise<MyWallet> {
  const { data, error } = await supabase
    .from("wallets")
    .select("balance,currency")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message || "Could not load your wallet balance.");
  if (!data) return { balance: 0, currency: "NGN", exists: false };
  const balance = Number((data as any).balance);
  return {
    balance: Number.isFinite(balance) ? balance : 0,
    currency: String((data as any).currency ?? "NGN"),
    exists: true,
  };
}
