/**
 * Hard-coded launch coupons: code → discount on the plan price (before GST).
 * TODO: move to Firestore / the server once real checkout is live, so codes
 * can be added or switched off without a deploy.
 */
export const COUPONS: Readonly<Record<string, number>> = {
  WELCOME10: 0.1,
  WELCOME15: 0.15,
};

export function normalizeCoupon(code: string | undefined | null): string {
  return (code ?? "").trim().toUpperCase();
}

/** Discount rate for a code (0.1 = 10%), or null if the code isn't valid. */
export function getCouponRate(code: string | undefined | null): number | null {
  const key = normalizeCoupon(code);
  return key && key in COUPONS ? COUPONS[key]! : null;
}
