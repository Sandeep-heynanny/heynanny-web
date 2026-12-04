/**
 * MSG91 OTP (server only). Used by the HeyNanny mobile app to sign customers in
 * with their phone number. Env vars (set as App Hosting secrets):
 *   MSG91_AUTH_KEY         MSG91 dashboard → Authkey
 *   MSG91_OTP_TEMPLATE_ID  The DLT-approved OTP template ID (MSG91 → OTP → Templates)
 *
 * MSG91 generates, sends and checks the OTP itself; we never see or store it.
 */
const BASE = "https://control.msg91.com/api/v5/otp";
export const OTP_LENGTH = 4;
const OTP_EXPIRY_MINUTES = 10;

type Msg91Response = { type?: "success" | "error"; message?: string; request_id?: string };

function authKey() {
  const key = process.env.MSG91_AUTH_KEY;
  if (!key) throw new Error("MSG91_AUTH_KEY is not set");
  return key;
}

/** "9876543210" → "919876543210" (MSG91 wants the country code, no "+"). */
const msisdn = (phone10: string) => `91${phone10}`;

async function call(url: string, init: RequestInit = {}): Promise<Msg91Response> {
  const res = await fetch(url, {
    ...init,
    headers: { authkey: authKey(), "content-type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as Msg91Response;
  if (!res.ok && !body.type) return { type: "error", message: `HTTP ${res.status}` };
  return body;
}

export async function sendOtp(phone10: string) {
  const template = process.env.MSG91_OTP_TEMPLATE_ID;
  if (!template) throw new Error("MSG91_OTP_TEMPLATE_ID is not set");
  const q = new URLSearchParams({
    template_id: template,
    mobile: msisdn(phone10),
    otp_length: String(OTP_LENGTH),
    otp_expiry: String(OTP_EXPIRY_MINUTES),
  });
  return call(`${BASE}?${q}`, { method: "POST", body: "{}" });
}

/** Resend the same OTP as a text message. */
export async function resendOtp(phone10: string) {
  const q = new URLSearchParams({ mobile: msisdn(phone10), retrytype: "text" });
  return call(`${BASE}/retry?${q}`);
}

export async function verifyOtp(phone10: string, otp: string) {
  const q = new URLSearchParams({ mobile: msisdn(phone10), otp });
  const r = await call(`${BASE}/verify?${q}`);
  return r.type === "success";
}

/**
 * Optional fixed logins for App Store / Play Store review, e.g.
 * APP_TEST_LOGINS="9000000001:246810". These numbers never get a real SMS.
 */
export function testLogin(phone10: string): string | null {
  for (const pair of (process.env.APP_TEST_LOGINS ?? "").split(",")) {
    const [p, code] = pair.trim().split(":");
    if (p === phone10 && code) return code;
  }
  return null;
}

/**
 * Testing before MSG91 is switched on: APP_TEST_OTP="1993" lets ANY number sign
 * in with that code, without an SMS. It works only while MSG91_AUTH_KEY is not
 * set, so it switches itself off the moment real OTPs are configured.
 */
export function testOtp(): string | null {
  if (process.env.MSG91_AUTH_KEY) return null;
  const code = (process.env.APP_TEST_OTP ?? "").trim();
  return /^\d{4,6}$/.test(code) ? code : null;
}
