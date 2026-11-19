import { NextResponse } from "next/server";

import { adminAuth } from "@/lib/server/firebase-admin";
import { testLogin, testOtp, verifyOtp, OTP_LENGTH } from "@/lib/server/msg91";
import { clearGuard, isLocked, recordFail } from "@/lib/server/otp-guard";

export const runtime = "nodejs";

/**
 * POST /api/app/otp/verify  { phone: "9876543210", otp: "123456" }
 * → { token } (a Firebase custom token) | { error }
 *
 * On success the app calls signInWithCustomToken(token). The Firebase user is
 * keyed on the phone number, and gets a `phone` custom claim ("+919876543210")
 * that Firestore rules match against bookings.customer.phone, so the customer
 * sees every booking made with that number on the website.
 */
export async function POST(request: Request) {
  try {
    const { phone, otp } = (await request.json()) as { phone?: string; otp?: string };
    const phone10 = String(phone ?? "").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
    const code = String(otp ?? "").replace(/\D/g, "");
    const anyNumber = testOtp();
    if (!/^[6-9]\d{9}$/.test(phone10) || (code.length !== OTP_LENGTH && code !== anyNumber)) {
      return NextResponse.json({ error: "Enter the 6-digit code" }, { status: 400 });
    }

    const test = testLogin(phone10) ?? anyNumber;
    if (!test) {
      if (await isLocked(phone10)) {
        return NextResponse.json({ error: "Too many wrong codes. Request a new code later." }, { status: 429 });
      }
      if (!(await verifyOtp(phone10, code))) {
        await recordFail(phone10);
        return NextResponse.json({ error: "That code is incorrect or has expired" }, { status: 401 });
      }
      await clearGuard(phone10);
    } else if (code !== test) {
      return NextResponse.json({ error: "That code is incorrect or has expired" }, { status: 401 });
    }

    const e164 = `+91${phone10}`;
    const auth = adminAuth();
    const user = await auth.getUserByPhoneNumber(e164).catch(async (err: { code?: string }) => {
      if (err.code === "auth/user-not-found") return auth.createUser({ phoneNumber: e164 });
      throw err;
    });
    if (user.disabled) return NextResponse.json({ error: "This account is disabled" }, { status: 403 });

    const claims = { ...(user.customClaims ?? {}), phone: e164 };
    if (user.customClaims?.phone !== e164) await auth.setCustomUserClaims(user.uid, claims);
    const token = await auth.createCustomToken(user.uid, { phone: e164 });
    return NextResponse.json({ token });
  } catch (err) {
    console.error("[otp] verify failed", err);
    return NextResponse.json({ error: "Couldn't verify the code. Please try again." }, { status: 500 });
  }
}
