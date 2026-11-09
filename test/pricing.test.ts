import { test } from "node:test";
import assert from "node:assert/strict";
import { computeFee, quote, ratesSnapshot } from "../src/lib/pricing.ts";

test("100.00 GBP costs a 2.40 GBP fee", () => {
  assert.equal(computeFee(10_000, "GBP"), 240);
});

test("the fee comes out of the amount and the payout rounds down", () => {
  const result = quote({ amount: 10_000, source: "GBP", target: "NGN" });
  assert.deepEqual(result, { fxRate: "1950", fee: 240, recipientReceives: 19_032_000 });
});

test("decimal rates are applied exactly", () => {
  // (10,000 - 240) x 16.2 = 158,112 pesewas
  const result = quote({ amount: 10_000, source: "GBP", target: "GHS" });
  assert.equal(result.recipientReceives, 158_112);
});

test("unsupported pairs throw", () => {
  assert.throws(() => quote({ amount: 10_000, source: "GBP", target: "USD" }), RangeError);
});

test("the snapshot lists every pair once", () => {
  const { rates } = ratesSnapshot();
  const pairs = rates.map((r) => `${r.source_currency}/${r.target_currency}`);
  assert.equal(new Set(pairs).size, pairs.length);
  assert.equal(pairs.length, 12);
});
