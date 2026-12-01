import { FieldPath } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { datesBetween, dayCode, GRACE_MIN, istDay, minutesLate, parseStart, type DayRow } from "@/lib/attendance-core";
import { adminDb } from "@/lib/server/firebase-admin";
import { jobFor, markSeen, PartnerError, requireNanny } from "@/lib/server/partner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ms = (v: unknown) => (v as { toMillis?: () => number } | null)?.toMillis?.() ?? null;

/** What she sees for a day. "Away from home" is for ops only (Sandeep, 2026-11-29). */
type NannyCode = "ok" | "late" | "miss" | "family" | "leave" | "off" | "today" | "none";

/**
 * GET /api/partner/attendance?month=YYYY-MM   (Partner app: "My attendance")
 * → { month, today, startDate, days: { [date]: { code, startedAt, checkedInAt,
 *     checkedOutAt, minutesWorked, lateBy } }, summary: { present, workDays,
 *     onTime, minutes, streak } }
 * Her days at her current family, worked out with the same rules as ops.
 */
export async function GET(request: Request) {
  try {
    const { nannyId } = await requireNanny(request);
    const db = adminDb();
    const nanny = await db.collection("nannies").doc(nannyId).get();
    if (!nanny.exists || nanny.get("block")) throw new PartnerError(403, "inactive");
    await markSeen(nanny);
    const job = await jobFor(nanny);
    const today = istDay();
    const param = new URL(request.url).searchParams.get("month") ?? "";
    const month = /^\d{4}-\d{2}$/.test(param) && param <= today.slice(0, 7) ? param : today.slice(0, 7);
    if (!job) return NextResponse.json({ month, today, startDate: null, days: {}, summary: null });

    const [y, m] = month.split("-").map(Number) as [number, number];
    const from = `${month}-01`;
    const to = `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
    const [c, snap] = await Promise.all([
      db.collection("servicing").doc(job.caseId).get(),
      db
        .collection("servicing")
        .doc(job.caseId)
        .collection("days")
        .where(FieldPath.documentId(), ">=", from)
        .where(FieldPath.documentId(), "<=", to)
        .get(),
    ]);
    const startMin = parseStart(c.get("intake.startTime") as string | undefined);
    const o = { today, startDate: job.startDate, startMin };

    const rows = new Map<string, DayRow>();
    for (const d of snap.docs) {
      if (d.get("nannyId") && d.get("nannyId") !== nannyId) continue;
      rows.set(d.id, {
        date: d.id,
        status: (d.get("status") as string | undefined) ?? null,
        family: (d.get("family.status") as string | undefined) ?? null,
        startedAt: ms(d.get("startedAt")),
        checkIn: d.get("checkIn") ? { at: ms(d.get("checkIn.at")), distanceM: null, accuracy: null, inFence: null, selfiePath: null } : null,
        checkOut: d.get("checkOut") ? { at: ms(d.get("checkOut.at")), distanceM: null, accuracy: null, inFence: null, selfiePath: null } : null,
        minutesWorked: (d.get("minutesWorked") as number | undefined) ?? null,
      });
    }

    const days: Record<string, unknown> = {};
    let present = 0,
      workDays = 0,
      onTime = 0,
      minutes = 0,
      streak = 0;
    for (const date of datesBetween(from, to)) {
      const row = rows.get(date);
      // inFence is left out above, so "away" never comes back: on time or late by the clock.
      const code = dayCode(date, row, o) as NannyCode;
      const lateBy = row ? minutesLate(row, startMin) : 0;
      if (code !== "none") days[date] = { code, startedAt: row?.startedAt ?? null, checkedInAt: row?.checkIn?.at ?? null, checkedOutAt: row?.checkOut?.at ?? null, minutesWorked: row?.minutesWorked ?? null, lateBy: lateBy > GRACE_MIN ? lateBy : 0 };
      if (code === "none" || code === "off" || (code === "today" && !row?.checkIn)) continue;
      workDays++;
      if (code === "ok" || code === "late" || code === "family") present++;
      if (code === "ok") {
        onTime++;
        streak++;
      } else if (code !== "leave") streak = 0;
      minutes += row?.minutesWorked ?? 0;
    }
    return NextResponse.json(
      { month, today, startDate: job.startDate, days, summary: { present, workDays, onTime, minutes, streak } },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof PartnerError) return NextResponse.json({ error: err.message, code: err.message }, { status: err.status });
    console.error("[partner/attendance]", (err as Error).message);
    return NextResponse.json({ error: "Couldn't load attendance.", code: "generic" }, { status: 500 });
  }
}
