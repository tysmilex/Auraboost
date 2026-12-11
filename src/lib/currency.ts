export const SUPPORTED_CURRENCIES = ["NGN", "USD", "EUR", "GBP", "BRL", "CNY", "EGP", "INR"] as const;
export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export const CURRENCY_META: Record<CurrencyCode, { label: string; symbol: string; name: string; decimals: number }> = {
  USD: { label: "USD", symbol: "$", name: "US Dollar", decimals: 2 },
  NGN: { label: "NGN", symbol: "₦", name: "Nigerian Naira", decimals: 2 },
  EUR: { label: "EUR", symbol: "€", name: "Euro", decimals: 2 },
  GBP: { label: "GBP", symbol: "£", name: "British Pound Sterling", decimals: 2 },
  BRL: { label: "BRL", symbol: "R$", name: "Brazilian Real", decimals: 2 },
  CNY: { label: "CNY", symbol: "¥", name: "Chinese Yuan", decimals: 2 },
  EGP: { label: "EGP", symbol: "E£", name: "Egyptian Pound", decimals: 2 },
  INR: { label: "INR", symbol: "₹", name: "Indian Rupee", decimals: 2 },
};

export type RoundingMode = "nearest_cent" | "nearest_whole" | "round_up_cent";
export type RatesPerUsd = Partial<Record<string, number>>;
type FxTable = { base: "USD"; rates: RatesPerUsd };

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === "string" && (SUPPORTED_CURRENCIES as readonly string[]).includes(value);
}

export function availableCurrencies(rates: RatesPerUsd): CurrencyCode[] {
  return SUPPORTED_CURRENCIES.filter((c) => c === "USD" || isValidRate(rates[c]));
}

function isValidRate(rate: number | undefined): rate is number {
  return typeof rate === "number" && Number.isFinite(rate) && rate > 0;
}

export function rateOf(fx: FxTable, currency: string): number | null {
  const code = String(currency).toUpperCase();
  if (code === "USD") return 1;
  const rate = fx.rates[code];
  return isValidRate(rate) ? rate : null;
}

export function convert(amount: number, from: string, to: string, fx: FxTable): number | null {
  if (!Number.isFinite(amount)) return null;
  const fromRate = rateOf(fx, from);
  const toRate = rateOf(fx, to);
  if (fromRate == null || toRate == null) return null;
  if (String(from).toUpperCase() === String(to).toUpperCase()) return amount;
  const usd = amount / fromRate;
  return usd * toRate;
}

export function roundMoney(value: number, mode: RoundingMode = "nearest_cent"): number {
  if (!Number.isFinite(value)) return 0;
  const step = (n: number) => Math.round(n * 100) / 100;
  if (mode === "nearest_whole") return Math.round(value);
  if (mode === "round_up_cent") return Math.ceil(value * 100 - 1e-9) / 100;
  return step(value);
}

export type FormatOptions = {
  rounding?: RoundingMode;
  decimals?: number;
  withCode?: boolean;
};

export function formatAmount(amount: number, currency: string, opts: FormatOptions = {}): string {
  const code = String(currency).toUpperCase();
  const meta = CURRENCY_META[code as CurrencyCode];
  const rounded = roundMoney(amount, opts.rounding ?? "nearest_cent");
  let decimals = opts.decimals ?? meta?.decimals ?? 2;
  let value = rounded;
  // A real but sub-cent price must never read as "0.00". Format the original
  // amount with enough decimals to make it visible, up to six. A true zero
  // still shows "0.00".
  if (opts.decimals == null && rounded === 0 && Number.isFinite(amount) && amount > 0) {
    decimals = Math.min(6, Math.max(decimals + 1, Math.ceil(-Math.log10(amount)) + 1));
    // Below one millionth there is nothing useful to print; say so instead of 0.
    if (decimals >= 6 && Math.round(amount * 1e6) === 0) {
      return `${meta?.symbol ?? `${code} `}<0.000001`;
    }
    value = amount;
  }
  const number = value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const symbol = meta?.symbol ?? `${code} `;
  return opts.withCode ? `${symbol}${number} ${code}` : `${symbol}${number}`;
}

export function formatConverted(amount: number, from: string, to: string, fx: FxTable, opts: FormatOptions = {}): string {
  const converted = convert(amount, from, to, fx);
  if (converted == null) return formatAmount(amount, from, opts);
  return formatAmount(converted, to, opts);
}

export function perThousand(amount: number): number {
  return Math.round(amount * 10000) / 10000;
}
