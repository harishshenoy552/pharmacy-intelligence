// Consistent number formatting across every tab. Missing / non-numeric input
// always renders an em dash, never NaN / null / undefined.

const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
});
const compact0 = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 0,
});
const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});
const int = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

const guard =
  (f: (n: number) => string) =>
  (v: string | number | null | undefined): string =>
    v == null || !Number.isFinite(Number(v)) ? "—" : f(Number(v));

export const fmt = {
  /** 12.4K */
  count: guard((n) => compact.format(n)),
  /** 12K (no decimals) */
  count0: guard((n) => compact0.format(n)),
  /** 12,345 */
  int: guard((n) => int.format(n)),
  /** $1.2M */
  currency: guard((n) => money.format(n)),
  /** +$1.2M / -$1.2M with explicit sign */
  signedCurrency: guard((n) => `${n < 0 ? "-" : "+"}${money.format(Math.abs(n))}`),
  /** $12,345.67 — full precision for tables & receipts */
  money2: guard(
    (n) =>
      `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
  ),
  /** $1.20 style unit economics */
  unit: guard(
    (n) =>
      `${n < 0 ? "-" : ""}$${Math.abs(n).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
  ),
  /** input is already a percentage number, e.g. -8.2 -> "-8.2%" */
  pct: guard((n) => `${n.toFixed(1)}%`),
  signedPct: guard((n) => `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`),
  /** input is a 0..1 ratio */
  ratioPct: guard((n) => `${(n * 100).toFixed(1)}%`),
};

export type Money = number;
