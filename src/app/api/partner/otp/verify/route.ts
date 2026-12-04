import { NextResponse } from "next/server";

import { adminAuth } from "@/lib/server/firebase-admin";
import { OTP_LENGTH, testLogin, testOtp, verifyOtp } from "@/lib/server/msg91";
import { clearGuard, isLocked, recordFail } from "@/lib/server/otp-guard";
import { findNannyByPhone } from "@/lib/server/partner";

export const runtime = "nodejs";

/**
 * POST /api/partner/otp/verify  { phone, otp } → { token } | { error, code }
 * The Partner app signs in with the custom token. The Firebase user is
 * `nanny_<nannyId>` with claim `nannyId` (no phone number on the user, so it
 * never clashes with a customer account on the same number).
 */
export async function POST(request: Request) {
  try {
    const { phone, otp } = (await request.json()) as { phone?: string; otp?: string };
    const phone10 = String(phone ?? "").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
    const code = String(otp ?? "").replace(/\D/g, "");
    const anyNumber = testOtp();
    // A fixed test login (APP_TEST_LOGINS) can have a 4-6 digit code, e.g. 1993.
    const test = /^[6-9]\d{9}$/.test(phone10) ? (testLogin(phone10) ?? anyNumber) : null;
    // Expected length: the test login's code (e.g. 4 digits) or the SMS code (6).
    const digits = test ? test.length : OTP_LENGTH;
    if (!/^[6-9]\d{9}$/.test(phone10) || code.length !== digits) {
      return NextResponse.json({ error: `Enter the ${digits}-digit code`, code: "invalid" }, { status: 400 });
    }
    if (!test) {
      if (await isLocked(phone10)) return NextResponse.json({ error: "Too many wrong codes. Request a new code later.", code: "locked" }, { status: 429 });
      if (!(await verifyOtp(phone10, code))) {
        await recordFail(phone10);
        return NextResponse.json({ error: "That code is incorrect or has expired", code: "wrong" }, { status: 401 });
      }
      await clearGuard(phone10);
    } else if (code !== test) {
      return NextResponse.json({ error: "That code is incorrect or has expired", code: "wrong" }, { status: 401 });
    }

    const nanny = await findNannyByPhone(phone10);
    if (!nanny) return NextResponse.json({ error: "This number isn't registered with HeyNanny.", code: "not_registered" }, { status: 404 });

    const uid = `nanny_${nanny.id}`;
    const auth = adminAuth();
    const user = await auth.getUser(uid).catch(async (err: { code?: string }) => {
      if (err.code === "auth/user-not-found") return auth.createUser({ uid, displayName: String(nanny.get("name") ?? "") });
      throw err;
    });
    if (user.disabled) return NextResponse.json({ error: "This account is disabled", code: "disabled" }, { status: 403 });
    if (user.customClaims?.nannyId !== nanny.id) await auth.setCustomUserClaims(uid, { nannyId: nanny.id });
    const token = await auth.createCustomToken(uid, { nannyId: nanny.id });
    return NextResponse.json({ token });
  } catch (err) {
    console.error("[partner/otp] verify failed", err);
    return NextResponse.json({ error: "Couldn't verify the code. Please try again.", code: "verify_failed" }, { status: 500 });
  }
}
