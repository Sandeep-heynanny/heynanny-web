import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { adminAuth, adminDb } from "@/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/app/choose   Authorization: Bearer <Firebase ID token from the app>
 * Body: { caseId, nannyId }
 *
 * The family chooses a nanny they've met ("Choose Kavya" in the app; no more
 * WhatsApp, Sandeep 2026-11-23). Saved on the case as
 * `customerChoice = { nannyId, nannyName, at, status: "new" }`. Servicing sees it
 * on the case with an alert and confirms it by marking her "Customer approved".
 * Choosing again replaces the earlier choice.
 *
 * The case must belong to the signed-in phone; the nanny must be shared with
 * them, met (interview done or its time passed) and not marked Not selected.
 */
export async function POST(request: Request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    let phone: string;
    try {
      const decoded = await adminAuth().verifyIdToken(token);
      phone = typeof decoded.phone === "string" ? decoded.phone : (decoded.phone_number ?? "");
    } catch {
      return NextResponse.json({ error: "Not signed in" }, { status: 401 });
    }
    if (!/^\+91[6-9]\d{9}$/.test(phone)) return NextResponse.json({ error: "No phone on this account" }, { status: 403 });

    const body = (await request.json().catch(() => null)) as { caseId?: unknown; nannyId?: unknown } | null;
    const caseId = typeof body?.caseId === "string" ? body.caseId : "";
    const nannyId = typeof body?.nannyId === "string" ? body.nannyId : "";
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(caseId) || !/^[A-Za-z0-9_-]{1,64}$/.test(nannyId))
      return NextResponse.json({ error: "Something's missing. Try again." }, { status: 400 });

    const ref = adminDb().collection("servicing").doc(caseId);
    const result = await adminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.get("customer.phone") !== phone) return { status: 404, error: "We couldn't find your booking." };
      if (snap.get("stage") === "cancelled") return { status: 409, error: "This booking was cancelled." };
      if (snap.get("placement")) return { status: 409, error: "Your nanny is already confirmed." };
      const proposals = (Array.isArray(snap.get("proposals")) ? snap.get("proposals") : []) as Record<string, unknown>[];
      const p = proposals.find((x) => x.nannyId === nannyId && x.sharedAt);
      if (!p || p.outcome === "rejected") return { status: 404, error: "This profile isn't available any more." };
      const at = (p.interviewAt as { toMillis?: () => number } | null)?.toMillis?.() ?? null;
      const met = p.interviewStatus === "done" || (!!at && p.interviewStatus !== "cancelled" && at < Date.now());
      if (!met) return { status: 409, error: "You can choose her after your interview." };
      const name = typeof (p.nanny as Record<string, unknown>)?.name === "string" ? ((p.nanny as Record<string, unknown>).name as string) : "";
      tx.update(ref, {
        customerChoice: { nannyId, nannyName: name, at: FieldValue.serverTimestamp(), status: "new", handledBy: null, handledAt: null },
        lastCustomerActionAt: FieldValue.serverTimestamp(),
      });
      return { status: 200, error: null };
    });
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[app/choose]", (err as Error).message);
    return NextResponse.json({ error: "Couldn't send it. Try again." }, { status: 500 });
  }
}
