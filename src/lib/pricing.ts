import { GST_RATE } from "@/config/services";
import type { PriceBreakdown } from "@/types/booking";
import type { ServicePlan } from "@/types/service";

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Pure price calculation for a plan. Plan prices EXCLUDE GST; 18% GST is
 * added on top (e.g. Rs. 7,999 + Rs. 1,439.82 = Rs. 9,438.82).
 *
 * Display-only on the client: the server must run the same calculation
 * from its own price list before creating a Razorpay order.
 */
export function calculatePrice(plan: ServicePlan): PriceBreakdown {
  const gst = round2(plan.price * GST_RATE);
  return {
    serviceFee: plan.price,
    gst,
    gstRate: GST_RATE,
    total: round2(plan.price + gst),
    currency: "INR",
  };
}
