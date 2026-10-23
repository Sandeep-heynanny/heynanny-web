import { getCouponRate, normalizeCoupon } from "@/config/coupons";
import { GST_RATE } from "@/config/services";
import type { PriceBreakdown } from "@/types/booking";
import type { Service, ServicePlan } from "@/types/service";

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Pure price calculation for a plan. Plan prices EXCLUDE GST. A coupon
 * discount comes off the plan price first, then 18% GST is added on the
 * discounted amount (e.g. Rs. 7,999 - 10% = Rs. 7,199.10 + Rs. 1,295.84 GST).
 *
 * Display-only on the client: the server must run the same calculation
 * from its own price list before creating a payment order.
 */
/** Price for a service + plan; coupons don't apply to quote-only services (Flexi Care). */
export function priceFor(service: Service | undefined, plan: ServicePlan, couponCode?: string | null): PriceBreakdown {
  return calculatePrice(plan, service?.quoteOnly ? null : couponCode);
}

export function calculatePrice(plan: ServicePlan, couponCode?: string | null): PriceBreakdown {
  const rate = getCouponRate(couponCode);
  const discount = rate ? round2(plan.price * rate) : 0;
  const taxable = round2(plan.price - discount);
  const gst = round2(taxable * GST_RATE);
  return {
    serviceFee: plan.price,
    discount,
    discountRate: rate ?? 0,
    couponCode: rate ? normalizeCoupon(couponCode) : null,
    gst,
    gstRate: GST_RATE,
    total: round2(taxable + gst),
    currency: "INR",
  };
}
