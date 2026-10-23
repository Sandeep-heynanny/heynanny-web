import type { BookingInput } from "@/lib/booking-schema";
import { calculatePrice } from "@/lib/pricing";
import { getBookableService, getPlan } from "@/config/services";
import type { Booking } from "@/types/booking";

/**
 * DEMO ONLY — stands in for:
 *   POST /api/payments/create-order → Razorpay Checkout → POST /api/payments/verify
 * Replace with the real flow when Razorpay is integrated. The price is
 * recomputed here (not taken from the UI) to mirror server-side pricing.
 */
export async function completeDemoPayment(input: BookingInput, userId: string, firestoreId?: string): Promise<Booking> {
  await new Promise((resolve) => setTimeout(resolve, 2400));

  const service = getBookableService(input.serviceId);
  const plan = getPlan(service, input.planId);
  if (!service || !plan) throw new Error("Unknown service or plan");

  const price = calculatePrice(plan, input.couponCode);
  const seq = String(Math.floor(Math.random() * 1_000_000)).padStart(6, "0");
  const year = input.date.slice(0, 4);
  const now = new Date().toISOString();

  return {
    // Short human-friendly reference derived from the Firestore document id.
    id: firestoreId ? `NAN-${year}-${firestoreId.slice(0, 6).toUpperCase()}` : `NAN-${year}-${seq}`,
    userId,
    customer: { name: input.name, email: input.email, phone: input.phone },
    serviceId: input.serviceId,
    planId: plan.id,
    nannyId: input.preferredNannyId || undefined,
    bookingDetails: {
      date: input.date,
      startTime: input.startTime,
      careType: input.careType || undefined,
      children: input.children,
      address: { line1: input.addressLine1, city: input.city, pincode: input.pincode },
      notes: input.notes,
    },
    pricing: {
      subtotal: price.serviceFee,
      taxes: price.gst,
      discount: price.discount,
      couponCode: price.couponCode,
      totalAmount: price.total,
      currency: "INR",
    },
    payment: { provider: "razorpay", status: "paid", orderId: `order_demo_${seq}`, paymentId: `pay_demo_${seq}`, paidAt: now },
    invoice: { invoiceNumber: `INV-${year}-${seq}`, emailStatus: "sent", whatsappStatus: "sent" },
    status: "confirmed",
    createdAt: now,
    updatedAt: now,
  };
}
