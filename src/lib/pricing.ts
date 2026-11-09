// Fixed, fictional rates and fees in integer minor units; the web app applies the same formula
export const MINOR_UNIT_DIGITS = 2;

export const LIMITS = Object.freeze({ minAmount: 1_000, maxAmount: 500_000 });

export const FEE: { percentBps: number; fixed: Readonly<Partial<Record<string, number>>> } = {
  percentBps: 150, // 1.5% of the amount sent
  fixed: { GBP: 90, USD: 99, EUR: 99, CAD: 129 },
};

const RATES: Readonly<Record<string, Readonly<Partial<Record<string, string>>>>> = {
  GBP: { NGN: "1950", GHS: "16.2", KES: "172.5" },
  USD: { NGN: "1530", GHS: "12.75", KES: "129.4" },
  EUR: { NGN: "1680", GHS: "13.95", KES: "141.8" },
  CAD: { NGN: "1105", GHS: "9.2", KES: "93.3" },
};

export const SOURCE_CURRENCIES = Object.freeze(Object.keys(RATES));
export const TARGET_CURRENCIES = Object.freeze([
  ...new Set(Object.values(RATES).flatMap((targets) => Object.keys(targets))),
]);

const RATE_SCALE_DIGITS = 6;
const RATE_SCALE = 10n ** BigInt(RATE_SCALE_DIGITS);

// "16.2" -> 16200000n, so rates multiply integers exactly
function toScaledRate(rate: string) {
  const [whole = "0", fraction = ""] = rate.split(".");
  const padded = fraction.padEnd(RATE_SCALE_DIGITS, "0").slice(0, RATE_SCALE_DIGITS);
  return BigInt(whole) * RATE_SCALE + BigInt(padded);
}

export function getRate(source: string, target: string) {
  const rate = RATES[source]?.[target];
  if (!rate) throw new RangeError(`Unsupported currency pair ${source}/${target}`);
  return rate;
}

export function computeFee(amount: number, source: string) {
  const fixed = FEE.fixed[source];
  if (fixed === undefined) throw new RangeError(`Unsupported currency ${source}`);
  return fixed + Math.round((amount * FEE.percentBps) / 10_000);
}

// The fee comes out of the amount sent, and the payout rounds down, never up
export function quote({
  amount,
  source,
  target,
}: {
  amount: number;
  source: string;
  target: string;
}) {
  const rate = getRate(source, target);
  const fee = computeFee(amount, source);
  const converted = BigInt(amount - fee) * toScaledRate(rate);
  return { fxRate: rate, fee, recipientReceives: Number(converted / RATE_SCALE) };
}

export function ratesSnapshot() {
  return {
    minor_unit_digits: MINOR_UNIT_DIGITS,
    limits: { min_amount: LIMITS.minAmount, max_amount: LIMITS.maxAmount },
    fee: { percent_bps: FEE.percentBps, fixed: { ...FEE.fixed } },
    rates: SOURCE_CURRENCIES.flatMap((source) =>
      Object.entries(RATES[source] ?? {}).map(([target, rate]) => ({
        source_currency: source,
        target_currency: target,
        rate,
      })),
    ),
  };
}
