import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { appPhone, ID_RE } from "@/lib/server/app-caller";
import { adminDb } from "@/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REASONS = [
  "Not caring well for my child",
  "Punctuality or attendance",
  "Behaviour or attitude",
  "Language or communication",
  "Our needs have changed",
  "Other",
];

/**
 * POST /api/app/replacement   Authorization: Bearer <ID token>
 * Body: { caseId, reason, note?, urgency: "continue" | "asap" }
 *
 * The family asks for a replacement nanny (Sandeep, 2026-11-23; Profile tab).
 * Saved on their case as `replacementRequest` (status "new"); servicing gets an
 * alert and a "Replacement requests" tab. One open request at a time; earlier
 * ones move to `replacementHistory`.
 */
export async function POST(request: Request) {
  try {
    const phone = await appPhone(request);
    if (!phone) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const caseId = typeof body?.caseId === "string" && ID_RE.test(body.caseId) ? body.caseId : null;
    const reason = typeof body?.reason === "string" && REASONS.includes(body.reason) ? body.reason : null;
    const note = typeof body?.note === "string" ? body.note.replace(/\s+/g, " ").trim().slice(0, 500) : "";
    const urgency = body?.urgency === "asap" ? "asap" : "continue";
    if (!caseId || !reason) return NextResponse.json({ error: "Pick a reason." }, { status: 400 });
    if (reason === "Other" && note.length < 3) return NextResponse.json({ error: "Tell us a little about what's wrong." }, { status: 400 });

    const ref = adminDb().collection("servicing").doc(caseId);
    const result = await adminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.get("customer.phone") !== phone) return { status: 404, error: "We couldn't find your booking." };
      if (snap.get("stage") === "cancelled") return { status: 409, error: "This booking was cancelled." };
      const placement = snap.get("placement") as Record<string, unknown> | null;
      if (!placement) return { status: 409, error: "There's no nanny placed with you yet." };
      const open = snap.get("replacementRequest") as Record<string, unknown> | null;
      if (open && (open.status === "new" || open.status === "in_progress"))
        return { status: 409, error: "You've already asked for a replacement. Our team will call you." };
      tx.update(ref, {
        ...(open ? { replacementHistory: FieldValue.arrayUnion(open) } : {}),
        replacementRequest: {
          reason,
          note: note || null,
          urgency,
          at: FieldValue.serverTimestamp(),
          status: "new",
          nannyId: typeof placement.nannyId === "string" ? placement.nannyId : null,
          nannyName: typeof (placement.nanny as Record<string, unknown>)?.name === "string" ? (placement.nanny as Record<string, unknown>).name : null,
          resolvedNote: null,
          handledBy: null,
          handledAt: null,
        },
        lastCustomerActionAt: FieldValue.serverTimestamp(),
      });
      return { status: 200, error: null };
    });
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[app/replacement]", (err as Error).message);
    return NextResponse.json({ error: "Couldn't send it. Try again." }, { status: 500 });
  }
}
