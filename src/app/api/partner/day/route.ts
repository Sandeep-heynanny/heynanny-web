import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { adminBucket, adminDb } from "@/lib/server/firebase-admin";
import { caseTeam, notifySafely, notifyStaff } from "@/lib/server/notifications";
import { currentDay, dayOut, distanceM, FENCE_M, istDay, jobFor, markSeen, PartnerError, requireNanny } from "@/lib/server/partner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = { action?: unknown; lat?: unknown; lng?: unknown; accuracy?: unknown; photo?: unknown };

const MAX_PHOTO = 1_500_000; // bytes, after decoding

/**
 * POST /api/partner/day   (Partner app; Sandeep, 2026-11-29, stage 2)
 *   { action: "start", lat, lng }                 Day Nanny leaves home: "On the way"
 *   { action: "location", lat, lng }              her position while on the way (every ~30 s)
 *   { action: "checkIn", lat, lng, accuracy, photo }   photo: base64 JPEG selfie
 *   { action: "checkOut", lat, lng, accuracy, photo }  Day Nanny only
 * → { today }
 * Writes servicing/{caseId}/days/{date} in the shape the customer app already
 * reads (status, startedAt, start, location, etaMinutes, checkedInAt,
 * checkedOutAt) plus checkIn / checkOut details for ops. Outside 100 m of the
 * family's home she can still check in; it's flagged and servicing is told.
 */
export async function POST(request: Request) {
  try {
    const { nannyId } = await requireNanny(request);
    const body = ((await request.json().catch(() => null)) ?? {}) as Body;
    const action = body.action;
    const lat = Number(body.lat);
    const lng = Number(body.lng);
    const here = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
    const accuracy = Number.isFinite(Number(body.accuracy)) ? Math.round(Number(body.accuracy)) : null;

    const db = adminDb();
    const nanny = await db.collection("nannies").doc(nannyId).get();
    if (!nanny.exists || nanny.get("block")) throw new PartnerError(403, "inactive");
    await markSeen(nanny);
    const job = await jobFor(nanny);
    if (!job) throw new PartnerError(409, "no_job");
    if (job.startDate && job.startDate > istDay()) throw new PartnerError(409, "not_started");

    const day = await currentDay(job.caseId);
    const ref = day.ref;
    const status = day.get("status") as string | undefined;
    const now = Timestamp.now();

    if (action === "start") {
      if (job.mode !== "visit") throw new PartnerError(409, "wrong_mode");
      if (status && status !== "on_the_way") throw new PartnerError(409, "already");
      if (!here) throw new PartnerError(400, "no_location");
      await ref.set(
        {
          status: "on_the_way",
          nanny: "regular",
          nannyId,
          startedAt: day.get("startedAt") ?? now,
          start: day.get("start") ?? here,
          location: { ...here, at: now },
          etaMinutes: job.geo ? etaMinutes(distanceM(here, job.geo)) : null,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
    } else if (action === "location") {
      if (status !== "on_the_way" || !here) return NextResponse.json({ today: dayOut(day) });
      await ref.update({
        location: { ...here, at: now },
        etaMinutes: job.geo ? etaMinutes(distanceM(here, job.geo)) : null,
        updatedAt: FieldValue.serverTimestamp(),
      });
    } else if (action === "checkIn" || action === "checkOut") {
      const kind = action === "checkIn" ? "in" : "out";
      if (kind === "in" && status && status !== "on_the_way") throw new PartnerError(409, "already");
      if (kind === "out" && (job.mode !== "visit" || status !== "checked_in")) throw new PartnerError(409, "not_checked_in");
      if (!here) throw new PartnerError(400, "no_location");
      const photo = typeof body.photo === "string" ? Buffer.from(body.photo.replace(/^data:image\/\w+;base64,/, ""), "base64") : null;
      if (!photo || photo.length < 1000 || photo.length > MAX_PHOTO || photo[0] !== 0xff || photo[1] !== 0xd8) throw new PartnerError(400, "bad_photo");

      const selfiePath = `checkins/${job.caseId}/${ref.id}-${kind}-${Date.now()}.jpg`;
      await adminBucket().file(selfiePath).save(photo, { contentType: "image/jpeg", resumable: false });

      const dist = job.geo ? distanceM(here, job.geo) : null;
      // A GPS fix can be off by its accuracy (capped at 50 m) before it counts as outside.
      const inFence = dist === null ? null : dist - Math.min(accuracy ?? 0, 50) <= FENCE_M;
      const record = { at: now, lat, lng, accuracy, distanceM: dist, inFence, selfiePath, face: null, flagged: inFence === false };
      if (kind === "in") {
        await ref.set(
          {
            status: "checked_in",
            nanny: "regular",
            nannyId,
            checkedInAt: now,
            checkIn: record,
            location: FieldValue.delete(),
            etaMinutes: FieldValue.delete(),
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
      } else {
        const inAt = day.get("checkedInAt") as Timestamp | undefined;
        await ref.update({
          status: "checked_out",
          checkedOutAt: now,
          checkOut: record,
          minutesWorked: inAt ? Math.round((now.toMillis() - inAt.toMillis()) / 60_000) : null,
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
      if (inFence === false)
        await notifySafely("attendance", async () =>
          notifyStaff(db, await caseTeam(db, job.assignedTo), {
            kind: "attendance",
            title: kind === "in" ? "Checked in away from the home" : "Checked out away from the home",
            body: `${String(nanny.get("name") ?? "The nanny")} was about ${dist} m from ${job.customerName}'s home.`,
            link: `/nannies?nanny=${nannyId}`,
            eventKey: `attendance:${job.caseId}:${ref.id}:${kind}`,
          }),
        );
    } else {
      return NextResponse.json({ error: "Unknown action", code: "invalid" }, { status: 400 });
    }
    return NextResponse.json({ today: dayOut(await ref.get()) }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof PartnerError) return NextResponse.json({ error: err.message, code: err.message }, { status: err.status });
    console.error("[partner/day]", (err as Error).message);
    return NextResponse.json({ error: "Couldn't save. Try again.", code: "generic" }, { status: 500 });
  }
}

/** Rough minutes to arrive in city traffic (about 18 km/h), at least 1. */
function etaMinutes(metres: number) {
  return Math.max(1, Math.round(metres / 300));
}
