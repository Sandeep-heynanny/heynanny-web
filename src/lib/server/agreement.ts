// KEEP IN SYNC with heynanny-ops src/lib/server/agreement.ts.
import { readFile } from "node:fs/promises";
import path from "node:path";

import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";

/**
 * The customer service agreement (part C, Sandeep 2026-11-23).
 *
 * `servicing/{id}.agreement`:
 *   salary (number, ₹/month) and weeklyOff (text): typed by servicing in step 5
 *   status: "details_needed" | "sent" | "question" | "accepted" | "approved"
 *   sentAt, remindedAt, question { note, at }, accepted { name, email, address, at, ip, phone, pdfPath },
 *   approvedAt, approvedBy
 * The template is private/agreement/HeyNanny_Contract.pdf (19 pages; the
 * company signature is already on the last page). Pages 1–2 have a details
 * table whose "Details" column is left blank: we write the case's values into
 * it, date the signature, and add an "Electronic acceptance" page when accepted.
 */

export type AgreementTerms = {
  customerName: string;
  customerPhone: string;
  email: string;
  address: string;
  careType: string;
  planLabel: string;
  planDuration: string;
  planStart: string | null; // YYYY-MM-DD
  planExpiry: string | null;
  nannyName: string;
  nannyPhone: string;
  joiningDate: string | null;
  hours: string;
  salary: number | null;
  weeklyOff: string;
};

export type Acceptance = {
  name: string;
  email: string;
  address: string;
  phone: string;
  at: Date;
  ip: string | null;
  caseRef: string;
  /** How they accepted: in the app (default), or a WhatsApp / email reply recorded by servicing. */
  via?: "app" | "whatsapp" | "email";
  /** Servicing's note on a WhatsApp / email acceptance, and who recorded it. */
  note?: string | null;
  recordedBy?: string | null;
};

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : "");
const ms = (v: unknown): number => {
  if (!v) return 0;
  if (v instanceof Date) return v.getTime();
  if (typeof (v as { toMillis?: () => number }).toMillis === "function") return (v as { toMillis: () => number }).toMillis();
  if (typeof v === "string") return Date.parse(v) || 0;
  return 0;
};
const ymdIst = (t: number) => new Date(t + 330 * 60_000).toISOString().slice(0, 10);

/** "6 months" → 6 (plans are written like that in the Servicing form). */
function months(detail: string) {
  const m = /(\d+)\s*month/i.exec(detail);
  return m ? Number(m[1]) : null;
}
function addMonths(ymd: string, n: number) {
  const [y, m, d] = ymd.split("-").map(Number) as [number, number, number];
  const end = new Date(Date.UTC(y, m - 1 + n, d));
  end.setUTCDate(end.getUTCDate() - 1); // a 3-month plan from 1 Dec ends on 28 Feb
  return end.toISOString().slice(0, 10);
}

/** Everything the agreement says, read from a servicing case document. */
export function agreementTerms(d: Record<string, unknown>): AgreementTerms {
  const intake = (d.intake ?? {}) as Record<string, unknown>;
  const placement = (d.placement ?? {}) as Record<string, unknown>;
  const pn = (placement.nanny ?? {}) as Record<string, unknown>;
  const travel = (d.travel ?? {}) as Record<string, unknown>;
  const customer = (d.customer ?? {}) as Record<string, unknown>;
  const plan = (intake.plan ?? null) as { label?: string; detail?: string } | null;
  const a = (d.agreement ?? {}) as Record<string, unknown>;
  const careType = str(intake.careType) || str(d.careType);
  const reached = ms(travel.reachedSiteAt);
  const joiningDate = reached ? ymdIst(reached) : str(placement.startDate) || null;
  const planStart = str(placement.startDate) || joiningDate;
  const n = plan?.detail ? months(plan.detail) : null;
  const liveIn = /live|japa/i.test(careType);
  const hours = liveIn
    ? "24 hours (live-in)"
    : [str(intake.workingHours), str(intake.startTime) ? `from ${str(intake.startTime)}` : ""].filter(Boolean).join(" ");
  return {
    customerName: str(intake.customerName) || str(customer.name),
    customerPhone: str(customer.phone),
    email: str(a.email) || str(intake.email) || str(customer.email),
    address: str(intake.location),
    careType,
    planLabel: str(plan?.label),
    planDuration: str(plan?.detail),
    planStart,
    planExpiry: planStart && n ? addMonths(planStart, n) : null,
    nannyName: str(pn.name),
    nannyPhone: str(pn.phone),
    joiningDate,
    hours,
    salary: typeof a.salary === "number" && a.salary > 0 ? a.salary : null,
    weeklyOff: str(a.weeklyOff),
  };
}

/** What servicing must fill before it can go out. */
export function missingDetails(t: AgreementTerms) {
  return [
    !t.salary && "monthly salary",
    !t.weeklyOff && "weekly off",
    ...blankFields(t),
  ].filter((x): x is string => !!x);
}

/**
 * Agreement rows that would print empty, with where servicing fixes them
 * (the email comes from the customer when they accept, so it isn't listed).
 */
export function blankFields(t: AgreementTerms) {
  return [
    !t.customerName && "customer name (Servicing form)",
    !t.customerPhone && "customer mobile",
    !t.address && "service address (Servicing form: Location)",
    !t.careType && "care type (Servicing form)",
    !t.planLabel && "selected plan (Servicing form: Plan)",
    !t.planDuration && "plan duration (Servicing form: Plan)",
    !t.planStart && "plan start date (step 3: start date)",
    !t.planExpiry && t.planStart && "plan expiry (Servicing form: Plan)",
    !t.nannyName && "nanny name (step 3)",
    !t.nannyPhone && "nanny number (her profile)",
    !t.joiningDate && "joining date (step 4)",
    !t.hours && "working hours (Servicing form)",
  ].filter((x): x is string => !!x);
}

export const dayLabel = (ymd: string | null) =>
  ymd ? new Date(`${ymd}T12:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "";
const inr = (n: number | null) => (n ? n.toLocaleString("en-IN") : "");
const phone = (e164: string) => (/^\+91\d{10}$/.test(e164) ? `+91 ${e164.slice(3, 8)} ${e164.slice(8)}` : e164);

/** Helvetica only knows Latin text: anything else becomes "?" rather than failing. */
const latin = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/[^\x20-\x7E -ÿ]/g, "?");

const INK = rgb(0.13, 0.16, 0.26);
const CELL = rgb(1, 243 / 255, 230 / 255); // the table's background, to cover the pre-printed care types
const H = 842;
const COL = 239; // x of the "Details" column

/** Writes `text` in the Details cell whose label's top is `top` (pdfplumber units, from the page top). */
function cell(page: PDFPage, font: PDFFont, top: number, text: string, x = COL) {
  const t = latin(text);
  if (!t) return;
  const max = 536 - x;
  let size = 9.5;
  while (size > 8.5 && font.widthOfTextAtSize(t, size) > max) size -= 0.5;
  if (font.widthOfTextAtSize(t, size) <= max) {
    page.drawText(t, { x, y: H - top - 9, size, font, color: INK });
    return;
  }
  // Two lines (long addresses).
  const words = t.split(" ");
  let a = "";
  while (words.length && font.widthOfTextAtSize(`${a} ${words[0]}`.trim(), size) <= max) a = `${a} ${words.shift()}`.trim();
  let b = words.join(" ");
  while (b && font.widthOfTextAtSize(`${b}...`, size) > max) b = b.slice(0, -1);
  if (words.join(" ") !== b) b = `${b.trim()}...`;
  page.drawText(a, { x, y: H - top - 4, size, font, color: INK });
  page.drawText(b, { x, y: H - top - 4 - size - 1, size, font, color: INK });
}

let template: Promise<Uint8Array> | null = null;
const readTemplate = () =>
  (template ??= readFile(path.join(process.cwd(), "private", "agreement", "HeyNanny_Contract.pdf")).then((b) => new Uint8Array(b)));

/** The filled agreement. With `acceptance`, the signature is dated and an acceptance page is added. */
export async function renderAgreementPdf(t: AgreementTerms, acceptance?: Acceptance): Promise<Uint8Array> {
  const doc = await PDFDocument.load(await readTemplate());
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const [p1, p2] = doc.getPages() as [PDFPage, PDFPage];
  const pages = doc.getPages();
  const last = pages[pages.length - 1]!;
  const email = acceptance?.email ?? t.email;
  const address = acceptance?.address ?? t.address;
  const agreedOn = acceptance ? ymdIst(acceptance.at.getTime()) : null;

  // Page 1: customer and service information.
  cell(p1, font, 481, acceptance?.name ?? t.customerName);
  cell(p1, font, 506, phone(t.customerPhone));
  cell(p1, font, 530, email);
  cell(p1, font, 555, address);
  cell(p1, font, 580, agreedOn ? dayLabel(agreedOn) : "");
  if (t.careType) {
    p1.drawRectangle({ x: COL - 2, y: H - 699, width: 290, height: 15, color: CELL });
    cell(p1, font, 686, t.careType);
  }
  cell(p1, font, 711, t.planLabel);
  cell(p1, font, 735, t.planDuration);
  // Page 2: plan, nanny and salary.
  cell(p2, font, 139, dayLabel(t.planStart));
  cell(p2, font, 164, dayLabel(t.planExpiry));
  cell(p2, font, 188, t.nannyName);
  cell(p2, font, 213, dayLabel(t.joiningDate));
  cell(p2, font, 238, t.hours);
  cell(p2, font, 262, t.salary ? `${inr(t.salary)} per month` : "", COL + 9); // after the printed ₹
  cell(p2, font, 312, t.weeklyOff);
  cell(p2, font, 337, phone(t.nannyPhone));
  // Last page: date the company signature.
  if (agreedOn) last.drawText(latin(dayLabel(agreedOn)), { x: 88, y: H - 705 - 8, size: 10, font, color: INK });

  if (acceptance) {
    const pg = doc.addPage([596, 842]);
    let y = 760;
    const wrap = (text: string, width: number, size: number) => {
      const out: string[] = [];
      let cur = "";
      for (const w of latin(text || "-").split(" ")) {
        if (cur && font.widthOfTextAtSize(`${cur} ${w}`, size) > width) {
          out.push(cur);
          cur = w;
        } else cur = cur ? `${cur} ${w}` : w;
      }
      return [...out, cur];
    };
    const line = (label: string, value: string) => {
      pg.drawText(latin(label), { x: 58, y, size: 10, font: bold, color: INK });
      for (const l of wrap(value, 330, 10)) {
        pg.drawText(l, { x: 210, y, size: 10, font, color: INK });
        y -= 14;
      }
      y -= 8;
    };
    pg.drawText("ELECTRONIC ACCEPTANCE", { x: 58, y: 800, size: 14, font: bold, color: INK });
    const how =
      acceptance.via === "whatsapp"
        ? "by a WhatsApp message from the customer's registered mobile number (clause 26.2 b)"
        : acceptance.via === "email"
          ? "by the customer's email confirming acceptance (clause 26.2 a)"
          : "in the HeyNanny app (clause 26.2 c)";
    pg.drawText(latin(`This agreement was accepted ${how}.`), { x: 58, y: 782, size: 10, font, color: INK, maxWidth: 480, lineHeight: 13 });
    y = 740;
    line("Accepted by", acceptance.name);
    line("Registered mobile", phone(acceptance.phone));
    line("Email", acceptance.email);
    line("Service address", acceptance.address);
    line("Accepted on", `${acceptance.at.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })} IST`);
    if (!acceptance.via || acceptance.via === "app") line("IP address", acceptance.ip ?? "");
    line("Case reference", acceptance.caseRef);
    if (acceptance.note) line("Note", acceptance.note);
    if (acceptance.recordedBy) line("Recorded by", acceptance.recordedBy);
    y -= 10;
    const closing =
      !acceptance.via || acceptance.via === "app"
        ? `The customer ticked "I've read and accept the agreement" and typed their full name as their signature.`
        : `HeyNanny sent this agreement to the customer and recorded their reply confirming acceptance.`;
    pg.drawText(latin(closing), {
      x: 58,
      y,
      size: 9,
      font,
      color: INK,
      maxWidth: 480,
    });
  }
  return doc.save();
}
