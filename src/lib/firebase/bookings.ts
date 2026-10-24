import { addDoc, collection, serverTimestamp } from "firebase/firestore";

import { getBookableService, getPlan, storedServiceId } from "@/config/services";
import type { BookingInput } from "@/lib/booking-schema";
import { firestore } from "@/lib/firebase/client";
import { priceFor } from "@/lib/pricing";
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
  const price = priceFor(service, plan, input.couponCode);

  const ref = await addDoc(collection(firestore(), "bookings"), {
    userId,
    customer: { name: input.name, email: input.email, phone: input.phone },
    // Day / Live-In Nanny are saved as "baby-care" + careType, as before.
    serviceId: storedServiceId(service),
    planId: plan.id,
    nannyId: input.preferredNannyId || null,
    // Marketing channel from the ?lead= link the customer arrived with (e.g. "instagram").
    leadSource: getLeadSource(),
    bookingDetails: {
      date: input.date,
      startTime: input.startTime,
      careType: (service.fixedCareType ?? (service.planIsCareType ? plan.id : input.careType)) || null,
      children: input.children,
      address: { line1: input.addressLine1, city: input.city, pincode: input.pincode },
      // Only present if the customer allowed location access.
      location: input.location ?? null,
      notes: input.notes ?? null,
    },
    pricing: {
      subtotal: price.serviceFee,
      taxes: price.gst,
      discount: price.discount,
      couponCode: price.couponCode,
      totalAmount: price.total,
      currency: "INR",
    },
    payment: { provider: "cashfree", status: "pending" },
    invoice: { emailStatus: "pending", whatsappStatus: "pending" },
    status: "pending",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}
