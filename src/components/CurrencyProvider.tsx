import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getCurrencyConfig } from "@/lib/currency.functions";
import { supabase } from "@/integrations/supabase/client";
import {
  CURRENCY_META,
  availableCurrencies,
  formatAmount,
  formatConverted,
  isCurrencyCode,
  type CurrencyCode,
  type RoundingMode,
} from "@/lib/currency";

const STORAGE_KEY = "auraboost.display-currency";

type CurrencyContextValue = {
  /** Currency the customer is viewing prices in. */
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
  /** Currencies that have a real, stored rate today. */
  options: CurrencyCode[];
  rates: Partial<Record<CurrencyCode, number>>;
  /** Currency the catalogue prices are stored in (settlement currency). */
  settlementCurrency: CurrencyCode;
  ready: boolean;
  /** Convert a stored amount and format it for the customer. */
  format: (amount: number, from?: string) => string;
  /** Format a stored amount without conversion, for "you will be charged" lines. */
  formatNative: (amount: number, from?: string) => string;
  label: (code: CurrencyCode) => string;
};

const CurrencyContext = createContext<CurrencyContextValue | null>(null);

function readStored(): CurrencyCode | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isCurrencyCode(value) ? value : null;
  } catch {
    return null;
  }
}

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const configFn = useServerFn(getCurrencyConfig);
  const { data } = useQuery({
    queryKey: ["currency-config"],
    queryFn: () => configFn({}),
    // Pick up a new Aura Boost rate without reloading the whole page.
    staleTime: 15_000,
    refetchInterval: 30_000,
    refetchIntervalInBackground: true,
  });

  const rates = (data?.rates ?? {}) as Partial<Record<CurrencyCode, number>>;
  const options = useMemo(() => {
    const list = data?.available?.length
      ? (data.available as CurrencyCode[])
      : availableCurrencies(rates);
    return list.length ? list : (["NGN"] as CurrencyCode[]);
  }, [data?.available, rates]);

  const rounding = (data?.rounding ?? "nearest_cent") as RoundingMode;
  const settlementCurrency = (data?.settlementCurrency ?? "NGN") as CurrencyCode;

  const [currency, setCurrencyState] = useState<CurrencyCode>("NGN");

  useEffect(() => {
    // Wait for the real settings. The temporary fallback list only has USD,
    // so acting on it would change the label to USD while balances stay in NGN.
    if (!data) return;
    const stored = readStored();
    if (stored && options.includes(stored)) setCurrencyState(stored);
    else if (!options.includes("NGN") && options[0]) setCurrencyState(options[0]);

    // A signed-in customer keeps their choice on their profile, so it follows
    // them to another browser. A guest keeps it in this browser only.
    let cancelled = false;
    (async () => {
      const { data: session } = await supabase.auth.getSession();
      const userId = session.session?.user.id;
      if (!userId) return;
      const { data } = await supabase
        .from("customer_profiles")
        .select("display_currency")
        .eq("user_id", userId)
        .maybeSingle();
      const saved = (data as { display_currency?: unknown } | null)?.display_currency;
      if (!cancelled && isCurrencyCode(saved) && options.includes(saved)) setCurrencyState(saved);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [data, options]);

  const setCurrency = useCallback((code: CurrencyCode) => {
    setCurrencyState(code);
    try {
      window.localStorage.setItem(STORAGE_KEY, code);
    } catch {
      /* private mode: the choice lasts for this visit only */
    }
    (async () => {
      const { data: session } = await supabase.auth.getSession();
      const userId = session.session?.user.id;
      if (!userId) return;
      const updateRow = { display_currency: code } as unknown as never;
      await supabase.from("customer_profiles").update(updateRow).eq("user_id", userId);
    })().catch(() => {});
  }, []);

  const fx = useMemo(() => ({ base: "USD" as const, rates }), [rates]);

  const value = useMemo<CurrencyContextValue>(() => {
    const format = (amount: number, from: string = settlementCurrency) =>
      formatConverted(amount, from, currency, fx, { rounding });
    return {
      currency,
      setCurrency,
      options,
      rates,
      settlementCurrency,
      ready: Boolean(data),
      format,
      formatNative: (amount: number, from: string = settlementCurrency) =>
        formatAmount(amount, from, { rounding }),
      label: (code: CurrencyCode) => `${code} ${CURRENCY_META[code]?.symbol ?? ""}`.trim(),
    };
  }, [currency, data, options, rates, rounding, setCurrency, settlementCurrency, fx]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

/** Safe outside the provider (e.g. the admin panel): shows Naira, no conversion. */
export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext);
  if (ctx) return ctx;
  return {
    currency: "NGN",
    setCurrency: () => {},
    options: ["NGN"],
    rates: {},
    settlementCurrency: "NGN",
    ready: false,
    format: (amount: number) => formatAmount(amount, "NGN"),
    formatNative: (amount: number) => formatAmount(amount, "NGN"),
    label: (code: CurrencyCode) => `${code} ${CURRENCY_META[code]?.symbol ?? ""}`.trim(),
  };
}
