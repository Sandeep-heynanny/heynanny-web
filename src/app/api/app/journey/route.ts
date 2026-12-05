import { NextResponse } from "next/server";

import { agreementTerms, dayLabel } from "@/lib/server/agreement";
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
    // A finished Flexi-Care service ("completed") isn't open any more.
    const open = cases.find((c) => c.get("stage") !== "cancelled" && c.get("stage") !== "completed");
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
          // Part B: the Servicing form sales sent to confirm (until it goes to servicing).
          review: (() => {
            const r = lead.get("ops.formReview") as Record<string, unknown> | undefined;
            const f = (r?.form ?? null) as Record<string, unknown> | null;
            if (!r || !f || lead.get("ops.servicingFormAt")) return null;
            const plan = (f.plan ?? null) as Record<string, unknown> | null;
            return {
              status: str(r.status) ?? "sent",
              sentAt: iso(r.sentAt),
              confirmedAt: iso(r.confirmedAt),
              note: str(r.note),
              careType: str(f.careType),
              plan: plan ? [str(plan.label), str(plan.detail)].filter(Boolean).join(" · ") : null,
              babyAge: str(f.babyAge),
              twins: f.twins === true,
              joiningDate: str(f.joiningDate),
              location: str(f.location),
              languages: strs(f.languages),
              nannyAge: strs(f.nannyAge),
              workingHours: str(f.workingHours),
              startTime: str(f.startTime),
              flexiDays: num(f.flexiDays),
              pets: f.hasPets === true ? strs(f.petTypes).join(", ") || "Yes" : f.hasPets === false ? "No" : null,
              specificRequirement: str(f.specificRequirement),
            };
          })(),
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
      // Nannies marked Not selected drop out of the family's list (Sandeep, 2026-11-23).
      const active = shared.filter((p) => p.outcome !== "rejected");
      const interviews = active.filter((p) => p.interviewAt && p.interviewStatus !== "cancelled");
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
      else if (active.length) stage = "profiles";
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
              // "3 months" → 3, from the plan sales picked (null for older cases).
              planMonths: (() => {
                const m = /(\d+)\s*month/i.exec(str((intake.plan as Record<string, unknown> | null)?.detail) ?? "");
                return m ? Number(m[1]) : null;
              })(),
            }
          : null,
        // Every shared nanny was Not selected: the app says "more profiles soon".
        moreProfiles: shared.length > 0 && active.length === 0,
        // The family's latest replacement request (Profile tab), and how many replacements so far.
        replacementRequest: (() => {
          const r = (d.replacementRequest ?? null) as Record<string, unknown> | null;
          return r
            ? {
                status: str(r.status) ?? "new",
                reason: str(r.reason),
                urgency: str(r.urgency),
                at: iso(r.at),
                nannyName: str(r.nannyName),
                resolvedNote: str(r.resolvedNote),
              }
            : null;
        })(),
        // The placed nanny was replaced (no longer available) and no one is placed yet.
        replaced: (() => {
          const hist = Array.isArray(d.placementHistory) ? (d.placementHistory as Record<string, unknown>[]) : [];
          const last = hist[hist.length - 1];
          return !placement && last
            ? { name: str((last.nanny as Record<string, unknown> | null)?.name), at: iso(last.endedAt), requested: last.requested === true }
            : null;
        })(),
        // Part C: the agreement to review and accept in the app (once servicing has sent it).
        agreement: (() => {
          const ag = (d.agreement ?? null) as Record<string, unknown> | null;
          const status = str(ag?.status);
          if (!ag || !status || status === "details_needed") return null;
          const t = agreementTerms(d);
          const q = (ag.question ?? null) as Record<string, unknown> | null;
          const acc = (ag.accepted ?? null) as Record<string, unknown> | null;
          return {
            status,
            sentAt: iso(ag.sentAt),
            plan: [t.planLabel, t.planDuration].filter(Boolean).join(" · ") || null,
            validity: t.planStart && t.planExpiry ? `${dayLabel(t.planStart)} – ${dayLabel(t.planExpiry)}` : null,
            nanny: t.nannyName || null,
            joined: t.joiningDate ? dayLabel(t.joiningDate) : null,
            hours: t.hours || null,
            salary: t.salary,
            weeklyOff: t.weeklyOff || null,
            email: t.email || null,
            address: t.address || null,
            question: q ? { note: str(q.note), at: iso(q.at) } : null,
            acceptedAt: acc ? iso(acc.at) : null,
          };
        })(),
        // The nanny the family chose in the app, until servicing confirms it.
        choice:
          d.customerChoice && (d.customerChoice as Record<string, unknown>).status === "new"
            ? {
                nannyId: str((d.customerChoice as Record<string, unknown>).nannyId),
                at: iso((d.customerChoice as Record<string, unknown>).at),
              }
            : null,
        profiles: active.map((p) => ({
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
                  reschedule: requests[p.nannyId]!.reschedule === true,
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
        // Step 5 (2026-11-22): dates only; who ticked them stays internal.
        checks: (() => {
          const k = (d.checks ?? {}) as Record<string, { at?: unknown } | null>;
          return {
            agreementSentAt: iso(k.agreementSent?.at),
            bgvDoneAt: iso(k.bgvDone?.at),
            bgvReportSentAt: iso(k.bgvReportSent?.at),
          };
        })(),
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
      stage = s === "converted" ? "paid" : s === "new" || s === "contacted" || s === "future" ? "enquiry" : "none";
    }

    const name = str(caseDoc?.get("intake.customerName")) ?? str(caseDoc?.get("customer.name")) ?? str(lead?.get("name"));

    // Relationship manager: the servicing person on the open case, with the work
    // phone saved for them in ops (Team → Phone numbers). Name and number only.
    let rm: { name: string; phone: string } | null = null;
    const rmEmail = caseDoc === open ? str(open?.get("assignedTo"))?.toLowerCase() : null;
    if (rmEmail) {
      const staff = await db.collection("staff").where("email", "==", rmEmail).limit(1).get();
      const p = str(staff.docs[0]?.get("phone"));
      if (p && /^[6-9]\d{9}$/.test(p)) rm = { name: str(staff.docs[0]!.get("name")) ?? "Your relationship manager", phone: p };
    }

    return NextResponse.json(
      { stage, name, enquiry: leadView, case: caseView, rm },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    console.error("[app/journey]", (err as Error).message);
    return NextResponse.json({ error: "Couldn't load your details. Try again." }, { status: 500 });
  }
}
