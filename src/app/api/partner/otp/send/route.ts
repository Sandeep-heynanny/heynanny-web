import { NextResponse } from "next/server";

import { OTP_LENGTH, resendOtp, sendOtp, testLogin, testOtp } from "@/lib/server/msg91";
import { takeSend } from "@/lib/server/otp-guard";
import { findNannyByPhone } from "@/lib/server/partner";

export const runtime = "nodejs";

/**
 * POST /api/partner/otp/send  { phone: "9876543210", resend?: boolean }
 * → { ok: true, codeLength } | { error }
 * HeyNanny Partner app sign-in: only numbers on a nanny's supply profile.
 */
export async function POST(request: Request) {
  try {
    const { phone, resend } = (await request.json()) as { phone?: string; resend?: boolean };
    const phone10 = String(phone ?? "").replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
    if (!/^[6-9]\d{9}$/.test(phone10)) {
      return NextResponse.json({ error: "Enter a valid 10-digit mobile number", code: "invalid" }, { status: 400 });
    }
    if (!(await findNannyByPhone(phone10))) {
      return NextResponse.json(
        { error: "This number isn't registered with HeyNanny. Call us to update your number.", code: "not_registered" },
        { status: 404 },
      );
    }
    const test = testLogin(phone10) ?? testOtp();
    if (test) return NextResponse.json({ ok: true, codeLength: test.length });

    const wait = await takeSend(phone10);
    if (wait !== null) {
      return NextResponse.json({ error: `Too many attempts. Try again in ${wait} minute${wait === 1 ? "" : "s"}.`, code: "wait" }, { status: 429 });
    }
    const r = resend ? await resendOtp(phone10) : await sendOtp(phone10);
    if (r.type !== "success") {
      console.error("[partner/otp] MSG91 send failed", r.message);
      return NextResponse.json({ error: "Couldn't send the code. Please try again.", code: "send_failed" }, { status: 502 });
    }
    return NextResponse.json({ ok: true, codeLength: OTP_LENGTH });
  } catch (err) {
    console.error("[partner/otp] send failed", err);
    return NextResponse.json({ error: "Couldn't send the code. Please try again.", code: "send_failed" }, { status: 500 });
  }
}
