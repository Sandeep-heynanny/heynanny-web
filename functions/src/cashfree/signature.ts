import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Cashfree webhook signature (PG webhooks, version 2023-08-01 and later):
 *
 *   x-webhook-signature = base64( HMAC-SHA256( x-webhook-timestamp + rawBody, clientSecret ) )
 *
 * The raw body must be used exactly as received: parsing and re-serialising
 * JSON changes numbers like 170.00 to 170 and breaks the signature.
 * Docs: https://www.cashfree.com/docs/api-reference/payments/latest/webhooks/signature-verification
 */
export function computeCashfreeSignature(rawBody: Buffer | string, timestamp: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(timestamp)
    .update(typeof rawBody === "string" ? Buffer.from(rawBody, "utf8") : rawBody)
    .digest("base64");
}

export type SignatureInput = {
  rawBody: Buffer | string | undefined;
  timestamp: string | undefined;
  signature: string | undefined;
  /** One or more client secrets (e.g. production and sandbox). */
  secrets: readonly (string | undefined)[];
};

/**
 * Returns which secret matched (its index in `secrets`), or -1 if none did.
 * Comparison is constant-time.
 */
export function matchCashfreeSignature({ rawBody, timestamp, signature, secrets }: SignatureInput): number {
  if (rawBody === undefined || !timestamp || !signature) return -1;
  const given = Buffer.from(signature.trim(), "utf8");
  for (let i = 0; i < secrets.length; i++) {
    const secret = secrets[i];
    if (!secret) continue;
    const expected = Buffer.from(computeCashfreeSignature(rawBody, timestamp, secret), "utf8");
    if (expected.length === given.length && timingSafeEqual(expected, given)) return i;
  }
  return -1;
}
