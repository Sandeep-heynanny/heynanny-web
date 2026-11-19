import { NextResponse } from "next/server";

import { OTP_LENGTH, resendOtp, sendOtp, testLogin, testOtp } from "@/lib/server/msg91";
import { takeSend } from "@/lib/server/otp-guard";

export const runtime = "nodejs";

const INDIAN_MOBILE = /^[6-9]\d{9}$/;

/**
 * POST /api/app/otp/send  { phone: "9876543210", resend?: boolean }
 * → { ok: true, codeLength } | { error }
 * Used by the HeyNanny mobile app's phone sign-in.
 */
export async function POST(request: Request) {
  try {
    const { phone, resend } = (await request.json()) as { phone?: string; resend?: boolean };
    const phone10 = String(phone ?? "").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
    if (!INDIAN_MOBILE.test(phone10)) {
      return NextResponse.json({ error: "Enter a valid 10-digit mobile number" }, { status: 400 });
    }
    // Test codes skip the SMS; codeLength tells the app how many boxes to show.
    const test = testLogin(phone10) ?? testOtp();
    if (test) return NextResponse.json({ ok: true, codeLength: test.length });

    const wait = await takeSend(phone10);
    if (wait !== null) {
      return NextResponse.json(
        { error: `Too many attempts. Try again in ${wait} minute${wait === 1 ? "" : "s"}.` },
        { status: 429 },
      );
    }

    const r = resend ? await resendOtp(phone10) : await sendOtp(phone10);
    if (r.type !== "success") {
      console.error("[otp] MSG91 send failed", r.message);
      return NextResponse.json({ error: "Couldn't send the code. Please try again." }, { status: 502 });
    }
    return NextResponse.json({ ok: true, codeLength: OTP_LENGTH });
  } catch (err) {
    console.error("[otp] send failed", err);
    return NextResponse.json({ error: "Couldn't send the code. Please try again." }, { status: 500 });
  }
}
