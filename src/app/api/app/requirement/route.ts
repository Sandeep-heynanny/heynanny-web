import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { appPhone } from "@/lib/server/app-caller";
import { adminDb } from "@/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/app/requirement   Authorization: Bearer <ID token>
 * Body: { action: "confirm" } or { action: "change", note }
 *
 * Part B (Sandeep, 2026-11-23): the customer confirms the Servicing form sales
 * filled for them, or says something's not right (with a note). Works on the
 * signed-in phone's latest enquiry with a form waiting (ops.formReview "sent" or
 * "changes"). Sales then submit it to servicing, or fix it and send it again.
 */
export async function POST(request: Request) {
  try {
    const phone = await appPhone(request);
    if (!phone) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    const body = (await request.json().catch(() => null)) as { action?: unknown; note?: unknown } | null;
    const action = body?.action === "confirm" || body?.action === "change" ? body.action : null;
    const note = typeof body?.note === "string" ? body.note.replace(/\s+/g, " ").trim().slice(0, 500) : "";
    if (!action) return NextResponse.json({ error: "Something's missing. Try again." }, { status: 400 });
    if (action === "change" && note.length < 3) return NextResponse.json({ error: "Tell us what needs changing." }, { status: 400 });

    const snap = await adminDb().collection("leads").where("phone", "==", phone.slice(3)).get();
    const lead = snap.docs
      .filter((d) => d.get("ops.formReview.form") && !d.get("ops.servicingFormAt"))
      .sort((a, b) => (b.get("createdAt")?.toMillis?.() ?? 0) - (a.get("createdAt")?.toMillis?.() ?? 0))[0];
    if (!lead) return NextResponse.json({ error: "There's nothing to confirm right now." }, { status: 404 });
    const status = lead.get("ops.formReview.status");
    if (status === "confirmed") return NextResponse.json({ ok: true, already: true });

    await lead.ref.update(
      action === "confirm"
        ? {
            "ops.formReview.status": "confirmed",
            "ops.formReview.confirmedAt": FieldValue.serverTimestamp(),
            "ops.formReview.confirmedVia": "app",
            "ops.formReview.confirmedBy": null,
          }
        : {
            "ops.formReview.status": "changes",
            "ops.formReview.note": note,
            "ops.formReview.noteAt": FieldValue.serverTimestamp(),
          },
    );
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[app/requirement]", (err as Error).message);
    return NextResponse.json({ error: "Couldn't send it. Try again." }, { status: 500 });
  }
}
