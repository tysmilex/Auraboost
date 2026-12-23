/**
 * Client-safe helpers for showing Paystack wallet funding updates.
 */

export type WalletFundingDetails = {
  amount: number;
  reference: string;
  paidAt: string;
  status: "Successful";
};

/** Read our Paystack reference from the wallet transaction description. */
export function extractPaystackReference(description: unknown): string {
  const match = /\((ab_[A-Za-z0-9._=-]+)\)/.exec(String(description ?? ""));
  return match ? match[1] : "";
}

export function isPaystackFundingDescription(description: unknown): boolean {
  return /Wallet funding via Paystack/i.test(String(description ?? ""));
}

/** Turn a credited wallet transaction into funding details for the UI. */
export function walletFundingFromTransaction(txn: any): WalletFundingDetails | null {
  if (!txn || txn.type !== "credit" || !isPaystackFundingDescription(txn.description)) return null;
  const amount = Number(txn.amount ?? 0);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return {
    amount,
    reference: extractPaystackReference(txn.description) || "—",
    paidAt: String(txn.created_at ?? new Date().toISOString()),
    status: "Successful",
  };
}
