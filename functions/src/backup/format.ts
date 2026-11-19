/** Small, dependency-free helpers that turn Firestore values into sheet cells. */

export type Cell = string | number;
export type Doc = { id: string } & Record<string, unknown>;

/** Google Sheets refuses cells over 50,000 characters. */
const MAX_CELL = 49_000;

export function text(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v.length > MAX_CELL ? `${v.slice(0, MAX_CELL)}…` : v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return text(JSON.stringify(v));
}

export function num(v: unknown): Cell {
  return typeof v === "number" && Number.isFinite(v) ? v : "";
}

export function yesNo(v: unknown): string {
  return v === true ? "Yes" : v === false ? "No" : "";
}

export function list(v: unknown, sep = ", "): string {
  return Array.isArray(v) ? text(v.filter((x) => x !== null && x !== undefined && x !== "").map(text).join(sep)) : text(v);
}

/** Firestore Timestamp (Admin SDK), Date, ISO string or {_seconds} → Date, else null. */
export function toDate(v: unknown): Date | null {
  if (!v) return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === "string") {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  if (typeof v === "object") {
    const o = v as { toDate?: () => Date; _seconds?: number; seconds?: number };
    if (typeof o.toDate === "function") return o.toDate();
    const s = o._seconds ?? o.seconds;
    if (typeof s === "number") return new Date(s * 1000);
  }
  return null;
}

const IST_OFFSET_MS = 330 * 60_000;
const pad = (n: number) => String(n).padStart(2, "0");

/** "2026-11-19 10:46" in India time (sorts correctly as text). Plain dates ("2026-11-25") stay as they are. */
export function ist(v: unknown): string {
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const d = toDate(v);
  if (!d) return typeof v === "string" ? v : "";
  const t = new Date(d.getTime() + IST_OFFSET_MS);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())} ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
}

/** Last 10 digits → "+91 98765 43210"; anything else unchanged. */
export function phone(v: unknown): string {
  const s = text(v);
  const d = s.replace(/\D/g, "");
  if (d.length < 10) return s;
  const ten = d.slice(-10);
  return `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`;
}

export function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

export function arr(v: unknown): Record<string, unknown>[] {
  return Array.isArray(v) ? v.map(obj) : [];
}

/** Spreadsheet column letter: 1 → A, 27 → AA. */
export function columnLetter(n: number): string {
  let s = "";
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(65 + ((x - 1) % 26)) + s;
  return s;
}
