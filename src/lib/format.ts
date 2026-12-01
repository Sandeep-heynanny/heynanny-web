const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatINR(amount: number): string {
  return inr.format(amount);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-09-26" → "26 Sep 2026" (no timezone shifting, locale-stable). */
export function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d || m > 12) return isoDate;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "+919876543210" → "+91 98765 43210" */
export function formatPhone(e164: string): string {
  const m = /^\+91(\d{5})(\d{5})$/.exec(e164);
  return m ? `+91 ${m[1]} ${m[2]}` : e164;
}

/** "14:30" → "2:30 PM" */
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  if (h === undefined || m === undefined || Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${hour12} ${period}` : `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

/** Adds hours to "HH:mm"; wraps past midnight and flags it. */
export function addHours(hhmm: string, hours: number): { time: string; nextDay: boolean } {
  const [h, m] = hhmm.split(":").map(Number);
  const total = (h ?? 0) * 60 + (m ?? 0) + hours * 60;
  const wrapped = total % (24 * 60);
  return {
    time: `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`,
    nextDay: total >= 24 * 60,
  };
}

export function formatTimeRange(start: string, hours: number): string {
  const end = addHours(start, hours);
  return `${formatTime(start)} – ${formatTime(end.time)}${end.nextDay ? " (next day)" : ""}`;
}

/** Local calendar date as YYYY-MM-DD. */
export function todayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(y!, m! - 1, d! + days));
  return date.toISOString().slice(0, 10);
}

const rs = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rs0 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** Brand price style: "Rs. 35,000.00" (or "Rs. 35,000" with decimals=false). */
/** "₹44,879" (whole rupees), as the salary figures are written. */
export function formatInr(amount: number): string {
  return `₹${rs0.format(Math.round(amount))}`;
}

/** The one-time plan fee with 18% GST, in whole rupees (Rs. 15,999 → 18,879). */
export const withGst = (fee: number) => Math.round(fee * 1.18);

export function formatRs(amount: number, decimals = true): string {
  return `Rs. ${(decimals ? rs : rs0).format(amount)}`;
}
