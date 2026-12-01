import { FieldValue } from "firebase-admin/firestore";

import { getPlan, serviceForStored } from "@/config/services";
import { priceFor } from "@/lib/pricing";
import { adminDb } from "@/lib/server/firebase-admin";
import { bookingIdFromOrderId, cashfree } from "@/lib/server/cashfree";
import { recordWebsitePayment } from "@/lib/server/sales-entry";

export type PaymentResult = {
  status: "paid" | "pending" | "failed";
  bookingRef?: string;
  amount?: number;
};

/** Human booking reference shown to customers, e.g. NAN-2026-ABC123. */
export function bookingRef(bookingId: string, date?: string) {
  return `NAN-${(date ?? new Date().toISOString()).slice(0, 4)}-${bookingId.slice(0, 6).toUpperCase()}`;
}

/** Recalculate the price from the server's own price list (never trust the browser). */
export function serverPrice(data: FirebaseFirestore.DocumentData) {
  const service = serviceForStored(data.serviceId, data.bookingDetails?.careType, data.planId);
  const plan = getPlan(service, data.planId);
  if (!plan) return null;
  return priceFor(service, plan, data.pricing?.couponCode ?? null);
}

/**
 * Ask Cashfree for the real status of an order and mirror it onto the booking.
 * Safe to call many times (return page, verify API and webhook all use it).
 */
export async function syncOrder(orderId: string, opts: { strictSales?: boolean } = {}): Promise<PaymentResult> {
  const bookingId = bookingIdFromOrderId(orderId);
  if (!bookingId) return { status: "failed" };

  const ref = adminDb().collection("bookings").doc(bookingId);
  const snap = await ref.get();
  if (!snap.exists) return { status: "failed" };
  const data = snap.data()!;
  const reference = bookingRef(bookingId, data.bookingDetails?.date);

  // Add the paid booking to the sales dashboard (once). The webhook passes
  // strictSales so a failure returns 500 and Cashfree retries; elsewhere it's only logged.
  const toSales = async (paymentId: string | null) => {
    try {
      await recordWebsitePayment(adminDb(), bookingId, { bookingRef: reference, orderId: data.payment?.orderId ?? orderId, paymentId });
    } catch (err) {
      console.error(`[payments] sales entry failed for ${bookingId}:`, (err as Error).message);
      if (opts.strictSales) throw err;
    }
  };

  if (data.payment?.status === "paid") {
    if (!data.salesLeadId) await toSales(data.payment?.paymentId ?? null);
    return { status: "paid", bookingRef: reference, amount: data.pricing?.totalAmount };
  }

  const { data: order } = await cashfree().PGFetchOrder(orderId);
  const price = serverPrice(data);
  const amountOk = price !== null && Math.abs((order.order_amount ?? 0) - price.total) < 0.01;

  if (order.order_status === "PAID" && amountOk) {
    let paymentId: string | null = null;
    try {
      const { data: payments } = await cashfree().PGOrderFetchPayments(orderId);
      const success = payments.find((p) => p.payment_status === "SUCCESS");
      paymentId = success?.cf_payment_id != null ? String(success.cf_payment_id) : null;
    } catch {
      /* payment id is nice-to-have */
    }
    await ref.update({
      "payment.status": "paid",
      "payment.orderId": orderId,
      "payment.paymentId": paymentId,
      "payment.paidAt": FieldValue.serverTimestamp(),
      status: "confirmed",
      updatedAt: FieldValue.serverTimestamp(),
    });
    await toSales(paymentId);
    return { status: "paid", bookingRef: reference, amount: price!.total };
  }

  if (order.order_status === "PAID" && !amountOk) {
    // Paid a different amount than the plan price: leave for the ops team to check.
    await ref.update({ "payment.status": "failed", "payment.orderId": orderId, updatedAt: FieldValue.serverTimestamp() });
    console.error(`[payments] amount mismatch on ${orderId}: paid ${order.order_amount}, expected ${price?.total}`);
    return { status: "failed", bookingRef: reference };
  }

  if (order.order_status === "EXPIRED" || order.order_status === "TERMINATED") {
    return { status: "failed", bookingRef: reference };
  }
  return { status: "pending", bookingRef: reference, amount: order.order_amount };
}
