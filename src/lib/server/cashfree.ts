import { Cashfree, CFEnvironment } from "cashfree-pg";

/**
 * Cashfree Payment Gateway client (server only — the secret must never reach
 * the browser). Keys come from env vars:
 *   CASHFREE_CLIENT_ID      App ID from Cashfree dashboard → Developers → API keys
 *   CASHFREE_CLIENT_SECRET  Secret key from the same page
 *   CASHFREE_ENV            "production" or "sandbox" (default sandbox)
 */
export type CashfreeMode = "production" | "sandbox";

export function cashfreeMode(): CashfreeMode {
  return process.env.CASHFREE_ENV === "production" ? "production" : "sandbox";
}

let client: Cashfree | null = null;

export function cashfree(): Cashfree {
  if (client) return client;
  const id = process.env.CASHFREE_CLIENT_ID;
  const secret = process.env.CASHFREE_CLIENT_SECRET;
  if (!id || !secret) throw new Error("Cashfree keys are missing: set CASHFREE_CLIENT_ID and CASHFREE_CLIENT_SECRET");
  client = new Cashfree(
    cashfreeMode() === "production" ? CFEnvironment.PRODUCTION : CFEnvironment.SANDBOX,
    id,
    secret,
  );
  return client;
}

/** Cashfree order ids look like HN-<firestoreBookingId>-<attempt>. */
export function newOrderId(bookingId: string) {
  return `HN-${bookingId}-${Date.now().toString(36)}`;
}

export function bookingIdFromOrderId(orderId: string): string | null {
  const m = /^HN-([A-Za-z0-9]{10,40})-[a-z0-9]+$/.exec(orderId);
  return m ? m[1]! : null;
}

/** Public site origin for return/notify URLs. */
export function siteOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, "");
  const h = request.headers;
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "heynanny.in").split(",")[0]!.trim();
  const proto = (h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")).split(",")[0]!.trim();
  return `${proto}://${host}`;
}
