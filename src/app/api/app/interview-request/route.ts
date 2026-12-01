import { FieldPath, FieldValue, Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { adminAuth, adminDb } from "@/lib/server/firebase-admin";
import { caseTeam, istLabel, notifySafely, notifyStaff } from "@/lib/server/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/app/interview-request   Authorization: Bearer <Firebase ID token from the app>
 * Body: { caseId, nannyId, at }   (`at`: ISO time the family suggests)
 *
 * The family suggests a time to meet one of the nannies shared with them. It's
 * saved on their servicing case under `interviewRequests.<nannyId>`, where the
 * servicing team sees it on the dashboard and confirms it with the nanny.
 * Sending again for the same nanny replaces the earlier suggestion.
 *
 * The case must belong to the signed-in phone, the nanny must be one the team
 * has shared, and the time must be 1 hour to 30 days ahead, 7 AM–9 PM IST.
 */

const IST_OFFSET_MIN = 330;

function istHour(d: Date) {
  const ist = new Date(d.getTime() + IST_OFFSET_MIN * 60_000);
  return ist.getUTCHours() + ist.getUTCMinutes() / 60;
}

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

    const body = (await request.json().catch(() => null)) as { caseId?: unknown; nannyId?: unknown; at?: unknown; reschedule?: unknown } | null;
    // The family asks to move an interview that's already booked (Reschedule in the app).
    const reschedule = body?.reschedule === true;
    const caseId = typeof body?.caseId === "string" ? body.caseId : "";
    const nannyId = typeof body?.nannyId === "string" ? body.nannyId : "";
    const at = typeof body?.at === "string" ? new Date(body.at) : null;
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(caseId) || !/^[A-Za-z0-9_-]{1,64}$/.test(nannyId) || !at || Number.isNaN(at.getTime()))
      return NextResponse.json({ error: "Something's missing. Try again." }, { status: 400 });

    const now = Date.now();
    if (at.getTime() < now + 60 * 60_000)
      return NextResponse.json({ error: "Pick a time at least an hour from now." }, { status: 400 });
    if (at.getTime() > now + 30 * 24 * 60 * 60_000)
      return NextResponse.json({ error: "Pick a day in the next 30 days." }, { status: 400 });
    const h = istHour(at);
    if (h < 7 || h > 21) return NextResponse.json({ error: "Pick a time between 7 AM and 9 PM." }, { status: 400 });

    const ref = adminDb().collection("servicing").doc(caseId);
    const result = await adminDb().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.get("customer.phone") !== phone) return { status: 404, error: "We couldn't find your booking." };
      if (snap.get("stage") === "cancelled") return { status: 409, error: "This booking was cancelled." };
      const proposals = (Array.isArray(snap.get("proposals")) ? snap.get("proposals") : []) as Record<string, unknown>[];
      const p = proposals.find((x) => x.nannyId === nannyId && x.sharedAt);
      if (!p) return { status: 404, error: "This profile isn't available any more." };
      const name = typeof (p.nanny as Record<string, unknown>)?.name === "string" ? ((p.nanny as Record<string, unknown>).name as string) : "";
      tx.update(
        ref,
        new FieldPath("interviewRequests", nannyId),
        {
          at: Timestamp.fromDate(at),
          sentAt: FieldValue.serverTimestamp(),
          status: "new",
          nannyName: name,
          handledBy: null,
          handledAt: null,
          reschedule,
        },
        "lastCustomerActionAt",
        FieldValue.serverTimestamp(),
      );
      return { status: 200, error: null };
    });
    if (result.error) return NextResponse.json({ error: result.error }, { status: result.status });
    // Whoever handles the case (or all servicing) sees it in the ops bell.
    await notifySafely("interview", async () => {
      const c = (await ref.get()).data() ?? {};
      const nannyName = (c.interviewRequests?.[nannyId]?.nannyName as string | undefined) || "a nanny";
      const who = (c.customer?.name as string | undefined) || "The customer";
      await notifyStaff(adminDb(), await caseTeam(adminDb(), c.assignedTo), {
        kind: "interview",
        title: reschedule ? "Interview time moved" : "Interview time asked",
        body: `${who} suggested ${istLabel(at)} to meet ${nannyName}.`,
        link: `/servicing?case=${caseId}`,
        eventKey: `interview:${caseId}:${nannyId}:${at.getTime()}`,
      });
    });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[app/interview-request]", (err as Error).message);
    return NextResponse.json({ error: "Couldn't send it. Try again." }, { status: 500 });
  }
}
