import { createHmac, timingSafeEqual } from "node:crypto";

/** Meta's `X-Hub-Signature-256` header value: "sha256=" + hex(HMAC-SHA256(rawBody, appSecret)). */
export function computeMetaSignature(rawBody: Buffer | string, appSecret: string): string {
  return `sha256=${createHmac("sha256", appSecret).update(rawBody).digest("hex")}`;
}

/** Constant-time check of the webhook signature against the raw request body. */
export function verifyMetaSignature(rawBody: Buffer | string | undefined, header: string | undefined, appSecret: string): boolean {
  if (!rawBody || !header || !appSecret) return false;
  const expected = Buffer.from(computeMetaSignature(rawBody, appSecret));
  const given = Buffer.from(header.trim().toLowerCase());
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** `appsecret_proof` for Graph API calls: hex(HMAC-SHA256(accessToken, appSecret)). */
export function appSecretProof(accessToken: string, appSecret: string): string {
  return createHmac("sha256", appSecret).update(accessToken).digest("hex");
}

/** Constant-time string comparison (for the webhook verify token). */
export function safeEqual(a: string | undefined, b: string): boolean {
  if (a === undefined) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
