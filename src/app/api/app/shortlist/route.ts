import { NextResponse } from "next/server";

import { adminAuth, adminDb } from "@/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/app/shortlist   Authorization: Bearer <Firebase ID token from the app>
 * Body: { caseId, nannyId, shortlisted }
 *
 * The family shortlists (or un-shortlists) a nanny the team shared with them.
 * Sets `shortlisted` on that proposal of their servicing case: the same tick
 * the servicing team sees ("Shortlisted") in step 2 of the case. A nanny with
 * an interview booked or an outcome stays shortlisted.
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

    const body = (await request.json().catch(() => null)) as { caseId?: unknown; nannyId?: unknown; shortlisted?: unknown } | null;
    const caseId = typeof body?.caseId === "string" ? body.caseId : "";
    const nannyId = typeof body?.nannyId === "string" ? body.nannyId : "";
    const shortlisted = body?.shortlisted === true;
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(caseId) || !/^[A-Za-z0-9_-]{1,64}$/.test(nannyId) || typeof body?.shortlisted !== "boolean")
      return NextResponse.json({ error: "Something's missing. Try again." }, { status: 400 });

    const ref = adminDb().collection("servicing").doc(caseId);
    const result = await adminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.get("customer.phone") !== phone) return { status: 404, error: "We couldn't find your booking." };
      if (snap.get("stage") === "cancelled") return { status: 409, error: "This booking was cancelled." };
      const proposals = (Array.isArray(snap.get("proposals")) ? snap.get("proposals") : []) as Record<string, unknown>[];
      const i = proposals.findIndex((x) => x.nannyId === nannyId && x.sharedAt);
      if (i < 0) return { status: 404, error: "This profile isn't available any more." };
      const p = proposals[i]!;
      if (!shortlisted && (p.interviewAt || p.outcome)) return { status: 409, error: "Her interview is already being arranged." };
      if (p.shortlisted === shortlisted) return { status: 200, error: null };
      const next = proposals.map((x, j) => (j === i ? { ...x, shortlisted } : x));
      tx.update(ref, { proposals: next, lastCustomerActionAt: new Date() });
      return { status: 200, error: null };
    });
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.status });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[app/shortlist]", (err as Error).message);
    return NextResponse.json({ error: "Couldn't save it. Try again." }, { status: 500 });
  }
}
