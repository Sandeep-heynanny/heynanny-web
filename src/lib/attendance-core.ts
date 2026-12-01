// Same file in heynanny-ops/src/lib/attendance-core.ts: keep the two in step.
/**
 * Attendance from the HeyNanny Partner app, worked out the same way on the
 * server and in the browser (Sandeep, 2026-11-29). Day records are
 * servicing/{caseId}/days/{YYYY-MM-DD} (written by the website's
 * /api/partner/day, plus the family's own marks).
 */

/** Late if she checks in more than this many minutes after the start time. */
export const GRACE_MIN = 10;

export type DayCode =
  | "ok" // checked in on time, at the home
  | "late"
  | "away" // checked in more than 100 m from the home
  | "miss" // no check-in on a past working day
  | "family" // no check-in, but the family marked her present
  | "leave" // not coming / absent
  | "off" // day off
  | "today" // today, nothing yet
  | "none"; // before she started, or in the future

/** One day as the server sends it (times in ms). */
export type DayRow = {
  date: string;
  status: string | null;
  family: string | null;
  startedAt: number | null;
  checkIn: Check | null;
  checkOut: Check | null;
  minutesWorked: number | null;
};

export type Check = {
  at: number | null;
  distanceM: number | null;
  accuracy: number | null;
  inFence: boolean | null;
  selfiePath: string | null;
};

/** Minutes after midnight in India for a time in ms. */
function istMinutes(ms: number) {
  const d = new Date(ms + 330 * 60_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** "09:00" / "9:00 AM" → minutes after midnight, or null. */
export function parseStart(t: string | null | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/i.exec((t ?? "").trim());
  if (!m) return null;
  let h = Number(m[1]);
  const ap = m[3]?.toLowerCase();
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  return h * 60 + Number(m[2]);
}

/** Minutes late (0 when on time or when there's no start time). */
export function minutesLate(row: DayRow, startMin: number | null) {
  if (!row.checkIn?.at || startMin === null) return 0;
  return Math.max(0, istMinutes(row.checkIn.at) - startMin);
}

/** What to show for a date. */
export function dayCode(
  date: string,
  row: DayRow | undefined,
  o: { today: string; startDate: string | null; startMin: number | null },
): DayCode {
  if (date > o.today || (o.startDate && date < o.startDate)) return "none";
  if (row?.checkIn?.at) {
    if (row.checkIn.inFence === false) return "away";
    return minutesLate(row, o.startMin) > GRACE_MIN ? "late" : "ok";
  }
  if (row?.status === "absent" || row?.family === "absent") return "leave";
  if (row?.status === "off" || row?.family === "off") return "off";
  if (row?.family === "present") return "family";
  return date === o.today ? "today" : "miss";
}

/** YYYY-MM-DD in India, `offset` days from today. */
export function istDay(offset = 0, now = Date.now()) {
  return new Date(now + 330 * 60_000 + offset * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

export type AttendanceSummary = {
  /** Working days so far (not off, not before her start, not today unless done). */
  workDays: number;
  checkedIn: number;
  onTime: number;
  late: number;
  avgLate: number;
  away: number;
  missed: number;
  avgMinutes: number | null;
  /** Consecutive check-in days up to the latest working day. */
  streak: number;
};

/** Numbers for a list of dates (oldest first). */
export function summarise(
  dates: string[],
  rows: Map<string, DayRow>,
  o: { today: string; startDate: string | null; startMin: number | null },
): AttendanceSummary {
  let workDays = 0,
    checkedIn = 0,
    onTime = 0,
    late = 0,
    lateSum = 0,
    away = 0,
    missed = 0,
    minSum = 0,
    minN = 0,
    streak = 0;
  for (const d of dates) {
    const code = dayCode(d, rows.get(d), o);
    const row = rows.get(d);
    if (code === "none" || code === "off" || code === "today") continue;
    workDays++;
    if (code === "ok" || code === "late" || code === "away") {
      checkedIn++;
      streak++;
      if (code === "late") {
        late++;
        lateSum += minutesLate(row!, o.startMin);
      } else onTime++;
      if (code === "away") away++;
    } else {
      streak = code === "leave" ? streak : 0;
      if (code === "miss") missed++;
    }
    if (row?.minutesWorked) {
      minSum += row.minutesWorked;
      minN++;
    }
  }
  return {
    workDays,
    checkedIn,
    onTime,
    late,
    avgLate: late ? Math.round(lateSum / late) : 0,
    away,
    missed,
    avgMinutes: minN ? Math.round(minSum / minN) : null,
    streak,
  };
}

/** Dates from `from` to `to` (YYYY-MM-DD, inclusive). */
export function datesBetween(from: string, to: string) {
  const out: string[] = [];
  for (
    let t = Date.parse(`${from}T00:00:00Z`);
    t <= Date.parse(`${to}T00:00:00Z`);
    t += 86_400_000
  )
    out.push(new Date(t).toISOString().slice(0, 10));
  return out;
}

/** For the Nannies list: last 30 days at a glance. */
export type ListAttendance = {
  /** Checked in on this share of working days, 0–100 (null: no working days yet). */
  pct: number | null;
  /** 30 codes, oldest first. */
  strip: DayCode[];
  /** Away-from-home check-ins in the last 7 days. */
  away7: number;
  /** Days with no check-in in the last 7 days. */
  missed7: number;
};
