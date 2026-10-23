import { load } from "@cashfreepayments/cashfree-js";

import { firebaseAuth } from "@/lib/firebase/client";

/**
 * Online payments switch. Turn on with NEXT_PUBLIC_PAYMENTS_ENABLED=true
 * (apphosting.yaml / .env.local) once the Cashfree keys are set.
 * While off, the drawer saves a booking request and the team calls back.
 */
export const PAYMENTS_ENABLED = process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === "true";

export type PayOutcome =
  | { status: "paid"; amount: number; bookingRef?: string }
  | { status: "pending"; bookingRef?: string }
  | { status: "cancelled" | "failed"; message: string };

async function verify(orderId: string) {
  const res = await fetch("/api/payments/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderId }),
  });
  return (await res.json()) as { status: "paid" | "pending" | "failed"; bookingRef?: string; amount?: number };
}

/** Create a Cashfree order for a saved booking, open the Cashfree payment popup and verify the result. */
export async function payWithCashfree(
  bookingId: string,
  hooks: { onCheckoutOpen?: () => void; onCheckoutClose?: () => void } = {},
): Promise<PayOutcome> {
  const token = await firebaseAuth().currentUser?.getIdToken();
  if (!token) return { status: "failed", message: "Please try again." };

  const res = await fetch("/api/payments/create-order", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ bookingId }),
  });
  const order = (await res.json()) as { orderId?: string; paymentSessionId?: string; mode?: "sandbox" | "production"; error?: string };
  if (!res.ok || !order.paymentSessionId || !order.orderId) {
    return { status: "failed", message: order.error ?? "Couldn't start the payment. Please try again." };
  }

  const cf = await load({ mode: order.mode ?? "sandbox" });
  if (!cf) return { status: "failed", message: "Couldn't load the payment window. Please try again." };

  hooks.onCheckoutOpen?.();
  let result: Awaited<ReturnType<typeof cf.checkout>>;
  try {
    result = await cf.checkout({ paymentSessionId: order.paymentSessionId, redirectTarget: "_modal" });
  } finally {
    hooks.onCheckoutClose?.();
  }

  // Always ask our server (which asks Cashfree) what actually happened.
  const v = await verify(order.orderId);
  if (v.status === "paid") return { status: "paid", amount: v.amount ?? 0, bookingRef: v.bookingRef };
  if (result.error) {
    const msg = result.error.message ?? "";
    const cancelled = /cancel|closed|dropped/i.test(msg) || result.error.code === "payment_aborted";
    return cancelled
      ? { status: "cancelled", message: "Payment was cancelled. You can try again." }
      : { status: "failed", message: msg || "Payment failed. Please try again." };
  }
  return { status: "pending", bookingRef: v.bookingRef };
}
