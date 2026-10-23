import { NextResponse } from "next/server";

import { syncOrder } from "@/lib/server/payments";

export const runtime = "nodejs";

/** POST /api/payments/verify  { orderId } → { status: "paid" | "pending" | "failed", bookingRef, amount } */
export async function POST(request: Request) {
  try {
    const { orderId } = (await request.json()) as { orderId?: string };
    if (!orderId) return NextResponse.json({ status: "failed" }, { status: 400 });
    return NextResponse.json(await syncOrder(orderId));
  } catch (err) {
    console.error("[payments] verify failed", (err as { response?: { data?: unknown } }).response?.data ?? err);
    return NextResponse.json({ status: "pending" });
  }
}
