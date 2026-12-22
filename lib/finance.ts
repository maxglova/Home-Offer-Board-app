import type { Assumptions, Listing } from "./types";

/** Monthly payment per dollar borrowed on a 30-year fixed loan. */
export function paymentFactor(rate: number): number {
  const r = rate / 12;
  return r === 0 ? 1 / 360 : r / (1 - Math.pow(1 + r, -360));
}

type Costs = Pick<Listing, "annualTax" | "hoa">;

export function monthlyPiti(price: number, costs: Costs, a: Assumptions): number {
  const loan = price * (1 - a.downPct);
  return (
    loan * paymentFactor(a.rate) +
    (loan * a.pmiPct) / 12 +
    (price * a.insPct) / 12 +
    (costs.annualTax ?? 0) / 12 +
    costs.hoa
  );
}

/**
 * Highest price whose PITI stays at the cap. Tax scales with price at the listing's effective
 * rate, matching the Sheet's "Max @" column.
 */
export function maxPrice(l: Costs & Pick<Listing, "listPrice">, a: Assumptions): number {
  const room = a.cap - l.hoa;
  const taxRate = l.listPrice ? (l.annualTax ?? 0) / l.listPrice : 0;
  const perDollar = (1 - a.downPct) * (paymentFactor(a.rate) + a.pmiPct / 12) + (a.insPct + taxRate) / 12;
  if (room <= 0) return 0;
  return perDollar > 0 ? room / perDollar : Infinity;
}
