import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { appPhone, ID_RE } from "@/lib/server/app-caller";
import { adminDb } from "@/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/app/agreement/question   Authorization: Bearer <ID token>   Body: { caseId, note }
 * "I have a question" on the agreement: saved as agreement.question = { note, at }
 * and agreement.status = "question"; servicing gets an alert. They can still accept later.
 */
export async function POST(request: Request) {
  const phone = await appPhone(request);
  if (!phone) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { caseId?: unknown; note?: unknown } | null;
  const caseId = typeof body?.caseId === "string" && ID_RE.test(body.caseId) ? body.caseId : null;
  const note = typeof body?.note === "string" ? body.note.replace(/\s+/g, " ").trim().slice(0, 500) : "";
  if (!caseId) return NextResponse.json({ error: "Something's missing. Try again." }, { status: 400 });
  if (note.length < 3) return NextResponse.json({ error: "Write your question." }, { status: 400 });
  const ref = adminDb().collection("servicing").doc(caseId);
  const snap = await ref.get();
  if (!snap.exists || snap.get("customer.phone") !== phone)
    return NextResponse.json({ error: "We couldn't find your agreement." }, { status: 404 });
  const status = snap.get("agreement.status");
  if (status !== "sent" && status !== "question") return NextResponse.json({ error: "Your agreement isn't open for questions." }, { status: 409 });
  await ref.update({
    "agreement.status": "question",
    "agreement.question": { note, at: FieldValue.serverTimestamp() },
    lastCustomerActionAt: FieldValue.serverTimestamp(),
  });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
