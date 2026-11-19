import { NextResponse } from "next/server";

import { adminAuth, adminDb } from "@/lib/server/firebase-admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/app/journey   Authorization: Bearer <Firebase ID token from the app>
 *
 * Where this family is with HeyNanny, for the customer app's Home: their latest
 * enquiry (`leads`, which customers can't read directly) and servicing case,
 * reduced to what the family may see. No internal notes, staff emails,
 * unshared nanny profiles or other nannies' phone numbers.
 *
 * stage: none → enquiry → paid (form pending) → matching → profiles →
 *        interview → confirmed (approved / placed / travelling) → joined,
 *        or cancelled (with the refund).
 */

type Stage = "none" | "enquiry" | "paid" | "matching" | "profiles" | "interview" | "confirmed" | "joined" | "cancelled";

const ms = (v: unknown): number => {
  if (!v) return 0;
  if (v instanceof Date) return v.getTime();
  if (typeof (v as { toMillis?: () => number }).toMillis === "function") return (v as { toMillis: () => number }).toMillis();
  if (typeof v === "string") return Date.parse(v) || 0;
  return 0;
};
const iso = (v: unknown) => (ms(v) ? new Date(ms(v)).toISOString() : null);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** A nanny as the family sees her; phone only for the placed nanny. */
function nanny(n: Record<string, unknown> | undefined, withPhone = false) {
  if (!n) return null;
  return {
    name: str(n.name) ?? "Your nanny",
    photoUrl: str(n.photoUrl),
    role: str(n.role),
    age: num(n.age),
    experienceYears: num(n.experienceYears),
    languages: strs(n.languages),
    workType: str(n.workType),
    area: str(n.area),
    skills: strs(n.skills).slice(0, 6),
    phone: withPhone ? str(n.phone) : null,
  };
}

/** Straight-line km between two map points, rounded (shown as "4 km away"). */
function kmBetween(a: unknown, b: unknown): number | null {
  const p = a as { lat?: unknown; lng?: unknown } | null;
  const q = b as { lat?: unknown; lng?: unknown } | null;
  if (!p || !q || typeof p.lat !== "number" || typeof p.lng !== "number" || typeof q.lat !== "number" || typeof q.lng !== "number") return null;
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(q.lat - p.lat) / 2) ** 2 + Math.cos(r(p.lat)) * Math.cos(r(q.lat)) * Math.sin(r(q.lng - p.lng) / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.sqrt(h));
  return km < 1 ? 1 : Math.round(km);
}

const isLiveIn = (careType: string | null) => !!careType && /live|japa/i.test(careType);

export async function GET(request: Request) {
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
    const phone10 = phone.slice(3);

    const db = adminDb();
    const [casesSnap, leadsSnap] = await Promise.all([
      db.collection("servicing").where("customer.phone", "==", phone).get(),
      db.collection("leads").where("phone", "==", phone10).get(),
    ]);

    const cases = casesSnap.docs.sort((a, b) => ms(b.get("createdAt")) - ms(a.get("createdAt")));
    const open = cases.find((c) => c.get("stage") !== "cancelled");
    const lastCancelled = cases.find((c) => c.get("stage") === "cancelled");
    const leads = leadsSnap.docs.sort((a, b) => ms(b.get("createdAt")) - ms(a.get("createdAt")));
    const lead = leads[0];

    const leadView = lead
      ? {
          ref: `ENQ-${lead.id.slice(0, 6).toUpperCase()}`,
          status: str(lead.get("status")) ?? "new",
          careType: str(lead.get("careType")),
          area: str(lead.get("area")),
          when: str(lead.get("when")),
          callbackAt: iso(lead.get("ops.callbackAt")),
          createdAt: iso(lead.get("createdAt")),
        }
      : null;

    // A case to show: the open one, else a cancelled one unless the family has
    // enquired again since (then they're a new enquiry).
    const caseDoc =
      open ??
      (lastCancelled && !(lead && ms(lead.get("createdAt")) > ms(lastCancelled.get("cancellation.cancelledAt") ?? lastCancelled.get("updatedAt")))
        ? lastCancelled
        : undefined);

    let stage: Stage = "none";
    let caseView: Record<string, unknown> | null = null;

    if (caseDoc) {
      const d = caseDoc.data();
      const intake = (d.intake ?? null) as Record<string, unknown> | null;
      const careType = str(intake?.careType) ?? str(d.careType);
      const proposals = (Array.isArray(d.proposals) ? d.proposals : []) as Record<string, unknown>[];
      // Only profiles the team has actually sent to the family.
      const shared = proposals.filter((p) => p.sharedAt);
      const placement = (d.placement ?? null) as Record<string, unknown> | null;
      const travel = (d.travel ?? null) as Record<string, unknown> | null;
      const cancellation = (d.cancellation ?? null) as Record<string, unknown> | null;
      const refund = (cancellation?.refund ?? null) as Record<string, unknown> | null;
      const approved = shared.filter((p) => p.outcome === "approved");
      const interviews = shared.filter((p) => p.interviewAt && p.interviewStatus !== "cancelled");
      // Times the family suggested to meet a nanny (see /api/app/interview-request).
      const requests = (d.interviewRequests ?? {}) as Record<string, Record<string, unknown>>;
      // How far each shared nanny is from the family (her map pin ↔ their location). Never her address.
      const home = intake?.locationGeo ?? null;
      const ids = [...new Set(shared.map((p) => p.nannyId).filter((x): x is string => typeof x === "string" && !!x))];
      const km = new Map<string, number | null>();
      if (home && ids.length)
        await Promise.all(
          ids.map(async (id) => {
            const n = await db.collection("nannies").doc(id).get().catch(() => null);
            km.set(id, kmBetween(home, n?.get("geo")));
          }),
        );

      if (d.stage === "cancelled") stage = "cancelled";
      else if (placement && travel?.reachedSiteAt) stage = "joined";
      else if (placement || approved.length) stage = "confirmed";
      else if (interviews.length) stage = "interview";
      else if (shared.length) stage = "profiles";
      else if (intake) stage = "matching";
      else stage = "paid";

      caseView = {
        id: caseDoc.id,
        ref: `SRV-${caseDoc.id.slice(0, 6).toUpperCase()}`,
        onHold: d.stage === "on_hold",
        careType,
        liveIn: isLiveIn(careType),
        totalPaid: num(d.totalPaid) ?? 0,
        bookingId: str(d.bookingId),
        requirements: intake
          ? {
              careType,
              babyAge: str(intake.babyAge),
              joiningDate: str(intake.joiningDate),
              nannyAge: strs(intake.nannyAge),
              languages: strs(intake.languages),
              location: str(intake.location),
              area: str((intake.locationGeo as Record<string, unknown> | null)?.area) ?? str(d.area),
              workingHours: str(intake.workingHours),
              startTime: str(intake.startTime),
            }
          : null,
        profiles: shared.map((p) => ({
          nannyId: str(p.nannyId),
          nanny: nanny(p.nanny as Record<string, unknown>),
          sharedAt: iso(p.sharedAt),
          shortlisted: p.shortlisted === true,
          distanceKm: typeof p.nannyId === "string" ? (km.get(p.nannyId) ?? null) : null,
          interviewAt: iso(p.interviewAt),
          interviewStatus: str(p.interviewStatus),
          outcome: str(p.outcome),
          request:
            typeof p.nannyId === "string" && requests[p.nannyId]
              ? {
                  at: iso(requests[p.nannyId]!.at),
                  status: str(requests[p.nannyId]!.status) ?? "new",
                  sentAt: iso(requests[p.nannyId]!.sentAt),
                }
              : null,
        })),
        placement: placement
          ? {
              nanny: nanny(placement.nanny as Record<string, unknown>, true),
              startDate: str(placement.startDate),
              replacements: Array.isArray(d.placementHistory) ? d.placementHistory.length : 0,
            }
          : null,
        travel: travel
          ? {
              travelling: travel.travelling === true,
              scope: str(travel.scope),
              mode: str(travel.mode),
              fromCity: str(travel.fromCity),
              ticketNumber: str(travel.ticketNumber),
              departAt: iso(travel.departAt),
              arriveAt: iso(travel.arriveAt),
              reachedPgAt: iso(travel.reachedPgAt),
              reachedSiteAt: iso(travel.reachedSiteAt),
            }
          : null,
        cancellation: cancellation
          ? {
              reason: str(cancellation.reason),
              cancelledAt: iso(cancellation.cancelledAt),
              refund: refund
                ? {
                    status: str(refund.status),
                    amount: num(refund.amount),
                    refundedAt: iso(refund.refundedAt),
                    startedAt: iso(
                      (Array.isArray(refund.cashfree) ? (refund.cashfree as Record<string, unknown>[]) : [])
                        .map((e) => e.createdAt)
                        .sort()[0],
                    ),
                  }
                : null,
            }
          : null,
      };
    } else if (lead) {
      const s = lead.get("status");
      stage = s === "converted" ? "paid" : s === "new" || s === "contacted" ? "enquiry" : "none";
    }

    const name = str(caseDoc?.get("intake.customerName")) ?? str(caseDoc?.get("customer.name")) ?? str(lead?.get("name"));
    return NextResponse.json(
      { stage, name, enquiry: leadView, case: caseView },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[app/journey]", (err as Error).message);
    return NextResponse.json({ error: "Couldn't load your details. Try again." }, { status: 500 });
  }
}
