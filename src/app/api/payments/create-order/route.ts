import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";

import { adminAuth, adminDb } from "@/lib/server/firebase-admin";
import { cashfree, cashfreeMode, newOrderId, siteOrigin } from "@/lib/server/cashfree";
import { serviceForStored } from "@/config/services";
import { serverPrice } from "@/lib/server/payments";

export const runtime = "nodejs";

/**
 * POST /api/payments/create-order  { bookingId }
 * Header: Authorization: Bearer <Firebase ID token of the booking's owner>
 *
 * Creates a Cashfree order for a pending booking. The amount is recalculated
 * here from the server's price list, so the browser can't change it.
 */
export async function POST(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    const { uid } = await adminAuth().verifyIdToken(token);

    const { bookingId } = (await request.json()) as { bookingId?: string };
    if (!bookingId || !/^[A-Za-z0-9]{10,40}$/.test(bookingId)) {
      return NextResponse.json({ error: "Invalid booking" }, { status: 400 });
    }

    const ref = adminDb().collection("bookings").doc(bookingId);
    const snap = await ref.get();
    const data = snap.data();
    if (!data || data.userId !== uid) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    if (data.payment?.status === "paid") return NextResponse.json({ error: "Already paid" }, { status: 409 });

    if (serviceForStored(data.serviceId, data.bookingDetails?.careType, data.planId)?.quoteOnly) {
      return NextResponse.json({ error: "This service is confirmed by our team before payment" }, { status: 400 });
    }
    const price = serverPrice(data);
    if (!price) return NextResponse.json({ error: "Unknown plan" }, { status: 400 });

    const orderId = newOrderId(bookingId);
    const origin = siteOrigin(request);
    const phone = String(data.customer?.phone ?? "").replace(/^\+91/, "");

    const { data: order } = await cashfree().PGCreateOrder({
      order_id: orderId,
      order_amount: price.total,
      order_currency: "INR",
      customer_details: {
        customer_id: uid,
        customer_name: data.customer?.name ?? "",
        customer_email: data.customer?.email ?? "",
        customer_phone: phone,
      },
      order_meta: {
        return_url: `${origin}/payment/status?order_id={order_id}`,
        notify_url: `${origin}/api/payments/webhook`,
      },
      order_note: `${data.serviceId} / ${data.planId}${price.couponCode ? ` / ${price.couponCode}` : ""}`,
      order_tags: { bookingId, plan: String(data.planId), coupon: price.couponCode ?? "" },
    });

    // Store the server's price and the latest order on the booking.
    await ref.update({
      "pricing.subtotal": price.serviceFee,
      "pricing.discount": price.discount,
      "pricing.couponCode": price.couponCode,
      "pricing.taxes": price.gst,
      "pricing.totalAmount": price.total,
      "payment.provider": "cashfree",
      "payment.orderId": orderId,
      updatedAt: FieldValue.serverTimestamp(),
    });

    return NextResponse.json({
      orderId,
      paymentSessionId: order.payment_session_id,
      mode: cashfreeMode(),
      amount: price.total,
    });
  } catch (err) {
    const detail = (err as { response?: { data?: unknown } }).response?.data ?? (err as Error).message;
    console.error("[payments] create-order failed", detail);
    // Show Cashfree's own reason (e.g. "authentication Failed") so setup problems are visible.
    const reason = typeof detail === "object" && detail && "message" in detail ? String((detail as { message: unknown }).message) : "";
    return NextResponse.json(
      { error: `Couldn't start the payment${reason ? `: ${reason}` : ""}. Please try again.` },
      { status: 500 },
    );
  }
}
