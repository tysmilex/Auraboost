import { test } from "node:test";
import assert from "node:assert/strict";
import {
  availableCurrencies,
  convert,
  formatAmount,
  formatConverted,
  roundMoney,
} from "../src/lib/currency.ts";

// Two stored rates, in the same shape the database keeps them (USD based).
const FX = { base: "USD" as const, rates: { NGN: 1500, EUR: 0.9 } };

test("USD converts through the stored rates", () => {
  assert.equal(convert(10, "USD", "NGN", FX), 15000);
  assert.equal(convert(10, "USD", "EUR", FX), 9);
  assert.equal(convert(10, "USD", "USD", FX), 10);
});

test("Naira converts to euro through the dollar pivot", () => {
  // 1500 NGN = 1 USD = 0.9 EUR
  assert.equal(convert(1500, "NGN", "EUR", FX), 0.9);
  assert.equal(convert(3000, "NGN", "NGN", FX), 3000);
});

test("a missing rate returns null instead of zero", () => {
  const noEuro = { base: "USD" as const, rates: { NGN: 1500 } };
  assert.equal(convert(10, "USD", "EUR", noEuro), null);
  assert.equal(convert(10, "GBP", "USD", noEuro), null);
});

test("only currencies with a real rate are offered, with NGN first for the settlement currency", () => {
  assert.deepEqual(availableCurrencies({ NGN: 1500, EUR: 0.9 }), ["NGN", "USD", "EUR"]);
  assert.deepEqual(availableCurrencies({ NGN: 1500 }), ["NGN", "USD"]);
  assert.deepEqual(availableCurrencies({ EUR: 0 }), ["USD"]);
});

test("the markup-then-convert formula gives the price the customer sees", () => {
  // N1 Panel charges 10 USD. AuraBoost sells at 25% markup = 12.50 USD.
  const base = 10 * 1.25;
  assert.equal(convert(base, "USD", "USD", FX), 12.5);
  assert.equal(convert(base, "USD", "NGN", FX), 18750);
  assert.equal(convert(base, "USD", "EUR", FX), 11.25);
});

test("rounding rules are explicit", () => {
  assert.equal(roundMoney(12.345), 12.35);
  assert.equal(roundMoney(12.345, "nearest_whole"), 12);
  assert.equal(roundMoney(12.341, "round_up_cent"), 12.35);
});

test("formatting keeps the currency symbol and the right decimals", () => {
  assert.equal(formatAmount(1234.5, "USD"), "$1,234.50");
  assert.equal(formatAmount(1234.5, "NGN"), "₦1,234.50");
  assert.equal(formatAmount(9, "EUR"), "€9.00");
  assert.equal(formatAmount(9, "EUR", { withCode: true }), "€9.00 EUR");
});

test("a price is never shown as zero because a rate is missing", () => {
  const noEuro = { base: "USD" as const, rates: { NGN: 1500 } };
  // Asked for EUR, but EUR has no rate: the Naira value is shown instead.
  assert.equal(formatConverted(1500, "NGN", "EUR", noEuro), "₦1,500.00");
});
