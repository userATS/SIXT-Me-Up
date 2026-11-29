import type { OfferPrice } from "@/types/offer";

/** A signed change between two actual provider totals, not an option quote. */
export function providerPriceDifference(
  before: OfferPrice,
  after: OfferPrice
): { amount: number; currency: string } | null {
  if (before.currency !== after.currency) return null;
  return {
    amount: Math.round((after.amount - before.amount) * 100) / 100,
    currency: after.currency,
  };
}
