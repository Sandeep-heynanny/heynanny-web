/**
 * HeyNanny Partner app (nannies; Sandeep, 2026-11-29). A nanny signs in with
 * the phone number on her supply profile and gets her own Firebase user
 * (`nanny_<nannyId>`, custom claim `nannyId`), separate from any customer
 * account on the same number. Nanny data stays server-only: the app reads it
 * through /api/partner/*, never Firestore directly.
 */
import type { DocumentSnapshot } from "firebase-admin/firestore";

import { adminAuth, adminDb } from "@/lib/server/firebase-admin";

export class PartnerError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** The ways a 10-digit number may be saved on a nanny profile. */
function phoneVariants(ten: string) {
  return [ten, `+91${ten}`, `91${ten}`, `0${ten}`, `+91 ${ten}`, `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`, `${ten.slice(0, 5)} ${ten.slice(5)}`];
}

/** Her profile for this number, or null (blocked and inactive nannies can't sign in). */
export async function findNannyByPhone(ten: string): Promise<DocumentSnapshot | null> {
  const snap = await adminDb().collection("nannies").where("phone", "in", phoneVariants(ten)).limit(5).get();
  const ok = snap.docs.filter((d) => !d.get("block") && d.get("status") !== "inactive");
  // Prefer the one placed with a family, then the most recently updated.
  ok.sort(
    (a, b) =>
      Number(b.get("status") === "placed") - Number(a.get("status") === "placed") ||
      (b.get("updatedAt")?.toMillis?.() ?? 0) - (a.get("updatedAt")?.toMillis?.() ?? 0),
  );
  return ok[0] ?? null;
}

/** Remember she used the app (ops: "Partner app · active today"); at most every 10 minutes. */
export async function markSeen(nanny: DocumentSnapshot) {
  const seen = (nanny.get("appSeenAt") as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
  if (Date.now() - seen < 10 * 60_000) return;
  await nanny.ref.update({ appSeenAt: new Date() }).catch(() => undefined);
}

/** The signed-in nanny (Authorization: Bearer <Firebase ID token from the Partner app>). */
export async function requireNanny(request: Request): Promise<{ nannyId: string; uid: string }> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) throw new PartnerError(401, "Not signed in");
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    const nannyId = typeof decoded.nannyId === "string" ? decoded.nannyId : "";
    if (!nannyId) throw new Error("no nannyId");
    return { nannyId, uid: decoded.uid };
  } catch {
    throw new PartnerError(401, "Not signed in");
  }
}

/** Languages the app is written in (codes match the app's i18n). */
export const APP_LANGUAGES: Record<string, string> = {
  english: "en",
  hindi: "hi",
  kannada: "kn",
  tamil: "ta",
  telugu: "te",
  bengali: "bn",
  bangla: "bn",
};

/** Her chosen app language, else the first of her profile languages the app has, else English. */
export function languageFor(nanny: DocumentSnapshot): string {
  const chosen = nanny.get("appLanguage");
  if (typeof chosen === "string" && Object.values(APP_LANGUAGES).includes(chosen)) return chosen;
  const langs = (nanny.get("languages") ?? []) as unknown[];
  // Her own language first: English only if she speaks nothing else we have.
  const codes = langs.map((l) => APP_LANGUAGES[String(l).trim().toLowerCase()]).filter(Boolean);
  return codes.find((c) => c !== "en") ?? codes[0] ?? "en";
}

/* ---------------- her placement and today's attendance (stage 2) ---------------- */

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

export type PartnerJob = {
  caseId: string;
  customerName: string;
  customerPhone: string | null;
  careType: string | null;
  startDate: string | null;
  address: string | null;
  area: string | null;
  geo: { lat: number; lng: number } | null;
  workingHours: string | null;
  startTime: string | null;
  babyAge: string | null;
  twins: boolean;
  /** "visit": Day Nanny, travels each day (start journey, check in, check out). "stay": Live-in / Japa, one selfie each morning. */
  mode: "visit" | "stay";
  assignedTo: string | null;
};

/** The family she's placed with, or null. */
export async function jobFor(nanny: DocumentSnapshot): Promise<PartnerJob | null> {
  const caseId = str(nanny.get("placement.caseId"));
  if (!caseId || nanny.get("status") !== "placed") return null;
  const c = await adminDb().collection("servicing").doc(caseId).get();
  const pl = c.get("placement") as Record<string, unknown> | null;
  if (!c.exists || pl?.nannyId !== nanny.id || c.get("stage") === "cancelled") return null;
  const intake = (c.get("intake") ?? {}) as Record<string, unknown>;
  const geo = intake.locationGeo as { lat?: number; lng?: number; area?: string } | null;
  const careType = str(intake.careType) ?? str(c.get("careType"));
  return {
    caseId,
    customerName: str(c.get("customer.name")) ?? "Family",
    customerPhone: str(c.get("customer.phone")),
    careType,
    startDate: str(pl.startDate),
    address: str(pl.siteAddress) ?? str(intake.location),
    area: str(geo?.area) ?? str(c.get("area")),
    geo: geo && Number.isFinite(geo.lat) && Number.isFinite(geo.lng) ? { lat: geo.lat as number, lng: geo.lng as number } : null,
    workingHours: str(intake.workingHours),
    startTime: str(intake.startTime),
    babyAge: str(intake.babyAge),
    twins: intake.twins === true,
    mode: careType && /live|japa/i.test(careType) ? "stay" : "visit",
    assignedTo: str(c.get("assignedTo")),
  };
}

/** YYYY-MM-DD in India, `offset` days from today. */
export function istDay(offset = 0): string {
  return new Date(Date.now() + 330 * 60_000 + offset * 86_400_000).toISOString().slice(0, 10);
}

/** Metres between two points. */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/** Check-in counts as at the home within this many metres (Sandeep, 2026-11-25). */
export const FENCE_M = 100;

/**
 * The day she's working on: today, or yesterday if she checked in then and
 * hasn't checked out (a shift past midnight).
 */
export async function currentDay(caseId: string) {
  const days = adminDb().collection("servicing").doc(caseId).collection("days");
  const today = istDay();
  const [t, y] = await Promise.all([days.doc(today).get(), days.doc(istDay(-1)).get()]);
  if (!t.exists && y.get("status") === "checked_in") return y;
  return t;
}

/** Today's attendance for the app. */
export function dayOut(d: DocumentSnapshot | null) {
  if (!d?.exists) return null;
  const ms = (v: unknown) => (v as { toMillis?: () => number } | null)?.toMillis?.() ?? null;
  return {
    date: d.id,
    status: str(d.get("status")),
    startedAt: ms(d.get("startedAt")),
    checkedInAt: ms(d.get("checkedInAt")),
    checkedOutAt: ms(d.get("checkedOutAt")),
    inFence: d.get("checkIn.inFence") ?? null,
    distanceM: d.get("checkIn.distanceM") ?? null,
    minutesWorked: d.get("minutesWorked") ?? null,
  };
}
