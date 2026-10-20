import { addDoc, collection, serverTimestamp } from "firebase/firestore";

import { getBookableService, getPlan } from "@/config/services";
import type { BookingInput } from "@/lib/booking-schema";
import { firestore } from "@/lib/firebase/client";
import { calculatePrice } from "@/lib/pricing";
import { getLeadSource } from "@/lib/analytics";

/**
 * Save a booking to Firestore as `pending` before payment.
 *
 * Firestore rules only allow a customer to create their OWN booking with
 * payment/status = "pending" and pending notifications. The customer can't
 * mark it paid or confirmed. In Phase 3 the server recalculates the price
 * before creating the Razorpay order, verifies the payment and then updates
 * this document (payment.status = "paid", status = "confirmed") with the
 * Admin SDK, so the client-written pricing here is never trusted.
 */
export async function createPendingBooking(input: BookingInput, userId: string): Promise<string> {
  const service = getBookableService(input.serviceId);
  const plan = getPlan(service, input.planId);
  if (!service || !plan) throw new Error("Unknown service or plan");
  const price = calculatePrice(plan);

  const ref = await addDoc(collection(firestore(), "bookings"), {
    userId,
    customer: { name: input.name, email: input.email, phone: input.phone },
    serviceId: input.serviceId,
    planId: plan.id,
    nannyId: input.preferredNannyId || null,
    // Marketing channel from the ?lead= link the customer arrived with (e.g. "instagram").
    leadSource: getLeadSource(),
    bookingDetails: {
      date: input.date,
      startTime: input.startTime,
      careType: input.careType || null,
      children: input.children,
      address: { line1: input.addressLine1, city: input.city, pincode: input.pincode },
      notes: input.notes ?? null,
    },
    pricing: {
      subtotal: price.serviceFee,
      taxes: price.gst,
      discount: 0,
      totalAmount: price.total,
      currency: "INR",
    },
    payment: { provider: "razorpay", status: "pending" },
    invoice: { emailStatus: "pending", whatsappStatus: "pending" },
    status: "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}
