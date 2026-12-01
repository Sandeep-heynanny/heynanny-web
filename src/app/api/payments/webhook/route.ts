import { NextResponse } from "next/server";

import { cashfree } from "@/lib/server/cashfree";
import { syncOrder } from "@/lib/server/payments";

export const runtime = "nodejs";

/**
 * Cashfree webhook (set in the order's notify_url). Confirms bookings even if
 * the customer closes the browser before returning to the site.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  try {
    cashfree().PGVerifyWebhookSignature(
      request.headers.get("x-webhook-signature") ?? "",
      raw,
      request.headers.get("x-webhook-timestamp") ?? "",
    );
  } catch {
    return NextResponse.json({ error: "Bad signature" }, { status: 401 });
  }

  try {
    const orderId = (JSON.parse(raw) as { data?: { order?: { order_id?: string } } }).data?.order?.order_id;
    if (orderId) await syncOrder(orderId, { strictSales: true });
  } catch (err) {
    console.error("[payments] webhook sync failed", err);
    return NextResponse.json({ ok: false }, { status: 500 }); // Cashfree retries
  }
  return NextResponse.json({ ok: true });
}
