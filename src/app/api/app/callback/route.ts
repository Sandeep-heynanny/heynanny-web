import { Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { adminAuth, adminDb } from "@/lib/server/firebase-admin";
import { istLabel, notifySafely, notifyStaff } from "@/lib/server/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/app/callback   Authorization: Bearer <Firebase ID token from the app>
 * Body: { at }   (ISO time)
 *
 * The customer moves the callback sales booked on their enquiry (Sandeep,
 * 2026-11-23: it updates the callback directly; only a time sales already booked
 * can be changed). Their latest enquiry must be Contacted with a callback time.
 * Allowed: 30-minute slots, 9 AM to 8 PM IST, from 30 minutes ahead up to 7 days.
 * Saves ops.callbackAt plus ops.callbackBy = "customer" and ops.callbackChangedAt;
 * the dashboard shows "Changed by the customer in the app". No push is sent.
 */
const IST_MS = 330 * 60_000;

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

    const body = (await request.json().catch(() => null)) as { at?: unknown } | null;
    const at = typeof body?.at === "string" ? new Date(body.at) : null;
    if (!at || Number.isNaN(at.getTime())) return NextResponse.json({ error: "Pick a time." }, { status: 400 });

    const now = Date.now();
    const ist = new Date(at.getTime() + IST_MS);
    const mins = ist.getUTCHours() * 60 + ist.getUTCMinutes();
    if (at.getUTCSeconds() || ist.getUTCMinutes() % 30) return NextResponse.json({ error: "Pick one of the times shown." }, { status: 400 });
    if (mins < 9 * 60 || mins > 20 * 60) return NextResponse.json({ error: "Pick a time between 9 AM and 8 PM." }, { status: 400 });
    if (at.getTime() < now + 30 * 60_000) return NextResponse.json({ error: "Pick a time at least 30 minutes from now." }, { status: 400 });
    if (at.getTime() > now + 8 * 86_400_000) return NextResponse.json({ error: "Pick a day in the next week." }, { status: 400 });

    const snap = await adminDb().collection("leads").where("phone", "==", phone.slice(3)).get();
    const lead = snap.docs.sort((a, b) => (b.get("createdAt")?.toMillis?.() ?? 0) - (a.get("createdAt")?.toMillis?.() ?? 0))[0];
    if (!lead || lead.get("status") !== "contacted" || !lead.get("ops.callbackAt"))
      return NextResponse.json({ error: "There's no booked call to change. Message us on WhatsApp." }, { status: 409 });

    await lead.ref.update({
      "ops.callbackAt": Timestamp.fromDate(at),
      // The time before this change, for the "old → new" alert in ops.
      "ops.callbackPrevAt": lead.get("ops.callbackAt") ?? null,
      "ops.callbackBy": "customer",
      "ops.callbackChangedAt": Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    // The assigned salesperson's notification list (ops bell).
    await notifySafely("callback", async () => {
      const prev = lead.get("ops.callbackAt") as Timestamp | null;
      const who = (lead.get("name") as string | undefined) || lead.get("phone") || "The customer";
      await notifyStaff(adminDb(), [lead.get("ops.assignedTo") as string | undefined], {
        kind: "callback",
        title: "Callback time changed",
        body: `${who} moved their call to ${istLabel(at)}${prev?.toDate ? ` (was ${istLabel(prev.toDate())})` : ""}.`,
        link: `/?lead=${lead.id}`,
        eventKey: `callback:${lead.id}:${at.getTime()}`,
      });
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[app/callback]", (err as Error).message);
    return NextResponse.json({ error: "Couldn't change it. Try again." }, { status: 500 });
  }
}
