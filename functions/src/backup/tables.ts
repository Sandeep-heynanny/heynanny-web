/**
 * What goes into each backup tab. Keep the labels in step with the ops
 * dashboard (heynanny-ops src/lib/types.ts, servicing.ts, nannies.ts).
 * Add a column by adding a [header, value] pair; the sheet follows on the next run.
 */
import { arr, ist, list, num, obj, phone, text, toDate, yesNo, type Cell, type Doc } from "./format.js";

export type Column = [header: string, value: (d: Doc) => Cell];
export type Table = {
  tab: string;
  collection: string;
  columns: Column[];
  /** Order of the rows in the sheet. */
  sort: (a: Doc, b: Doc) => number;
};

const time = (v: unknown) => toDate(v)?.getTime() ?? 0;
const newestFirst = (a: Doc, b: Doc) => time(b.createdAt) - time(a.createdAt) || a.id.localeCompare(b.id);

const LEAD_STATUS: Record<string, string> = {
  new: "New",
  contacted: "Contacted",
  converted: "Converted",
  not_interested: "Not interested",
};
const CLOSE_CATEGORY: Record<string, string> = { unqualified: "Unqualified", lost: "Closed lost", dropped: "Dropped" };

const STAGE: Record<string, string> = {
  new: "New: match nannies",
  profiles_shared: "Profiles shared",
  interviews: "Interviews",
  approved: "Approved: ready to place",
  placed: "Placed",
  on_hold: "On hold",
  cancelled: "Cancelled",
};
const REFUND: Record<string, string> = {
  pending: "Refund due",
  initiated: "Refund initiated",
  processed: "Refunded",
  not_needed: "No refund",
};
const REQUEST: Record<string, string> = {
  new: "New",
  checking: "Checking with nanny",
  unavailable: "Nanny unavailable",
  confirmed: "Confirmed",
};

const NANNY_STATUS: Record<string, string> = {
  available: "Available",
  interviewing: "Interviewing",
  placed: "Placed",
  rnr: "RNR",
  on_leave: "On leave",
  inactive: "Inactive",
};
const WORK_TYPE: Record<string, string> = { live_in: "Live-in", day: "Day", both: "Live-in or day" };

const label = (map: Record<string, string>, v: unknown) => (typeof v === "string" ? (map[v] ?? v) : "");

function leadRef(id: string) {
  return id.startsWith("meta_") ? `META-${id.slice(-6)}` : `ENQ-${id.slice(0, 6).toUpperCase()}`;
}

/* ---------------- Enquiries (Firestore `leads`) ---------------- */

const ops = (d: Doc) => obj(d.ops);
const meta = (d: Doc) => obj(d.meta);

export const ENQUIRIES: Table = {
  tab: "Enquiries",
  collection: "leads",
  sort: newestFirst,
  columns: [
    ["Enquiry ref", (d) => leadRef(d.id)],
    ["Received", (d) => ist(d.createdAt)],
    ["Status", (d) => label(LEAD_STATUS, d.status)],
    ["Name", (d) => text(d.name)],
    ["Phone", (d) => phone(d.phone)],
    ["Email", (d) => text(d.email)],
    ["Care type", (d) => text(d.careType)],
    ["When needed", (d) => text(d.when)],
    ["Area", (d) => text(d.area)],
    ["Channel", (d) => text(d.channel)],
    ["Lead source", (d) => text(d.leadSource)],
    ["Page", (d) => text(d.page)],
    ["Device", (d) => text(d.device)],
    ["Assigned to", (d) => text(ops(d).assignedTo)],
    ["Call back at", (d) => ist(ops(d).callbackAt)],
    ["Contacted at", (d) => ist(ops(d).contactedAt)],
    ["Converted at", (d) => ist(ops(d).convertedAt)],
    [
      "Close reason",
      (d) => {
        const r = obj(ops(d).closeReason);
        return r.reason ? `${label(CLOSE_CATEGORY, r.category)} · ${text(r.reason)}` : "";
      },
    ],
    ["Internal notes", (d) => text(ops(d).notes)],
    ["Servicing form submitted", (d) => ist(ops(d).servicingFormAt)],
    ["Servicing form by", (d) => text(ops(d).servicingFormBy)],
    ["Servicing case ID", (d) => text(ops(d).servicingCaseId)],
    ["Added by (team)", (d) => text(ops(d).createdBy)],
    ["Meta campaign", (d) => text(meta(d).campaignName)],
    ["Meta ad", (d) => text(meta(d).adName)],
    ["Meta form", (d) => text(meta(d).formName)],
    ["Meta platform", (d) => text(meta(d).platform)],
    ["Meta answers", (d) => list(arr(meta(d).answers).map((a) => `${text(a.question)}: ${text(a.answer)}`), "\n")],
    ["Kylas", (d) => text(obj(d.kylas).status)],
    ["Last updated", (d) => ist(d.updatedAt)],
    ["Last updated by", (d) => text(ops(d).updatedBy)],
    ["Record ID", (d) => d.id],
  ],
};

/* ---------------- Servicing (Firestore `servicing`) ---------------- */

const intake = (d: Doc) => obj(d.intake);
const customer = (d: Doc) => obj(d.customer);
const placement = (d: Doc) => obj(d.placement);
const cancellation = (d: Doc) => obj(d.cancellation);
const refund = (d: Doc) => obj(cancellation(d).refund);
const nannyName = (p: Record<string, unknown>) => text(obj(p.nanny).name) || text(p.nannyId);

function travelStatus(d: Doc): string {
  if (!d.travel) return "";
  const t = obj(d.travel);
  if (t.reachedSiteAt) return `At customer location (${ist(t.reachedSiteAt)})`;
  if (t.reachedPgAt && t.scope === "inter_city") return `Reached PG (${ist(t.reachedPgAt)})`;
  if (!t.travelling) return "Not travelling, heading to customer";
  const parts = [
    t.scope === "intra_city" ? "Within city" : "Inter-city",
    text(t.mode),
    t.ticketNumber ? `ticket ${text(t.ticketNumber)}` : "",
    t.fromCity ? `from ${text(t.fromCity)}` : "",
    t.departAt ? `departs ${ist(t.departAt)}` : "",
    t.arriveAt ? `arrives ${ist(t.arriveAt)}` : "",
  ];
  return parts.filter(Boolean).join(", ");
}

export const SERVICING: Table = {
  tab: "Servicing",
  collection: "servicing",
  sort: newestFirst,
  columns: [
    ["Case ID", (d) => d.id],
    ["Created", (d) => ist(d.createdAt)],
    ["Stage", (d) => (d.stage === "new" && !d.intake ? "Form pending" : label(STAGE, d.stage))],
    ["Customer name", (d) => text(customer(d).name) || text(intake(d).customerName)],
    ["Phone", (d) => phone(customer(d).phone)],
    ["Alternate phone", (d) => phone(intake(d).altPhone)],
    ["Email", (d) => text(customer(d).email)],
    ["Care type", (d) => text(intake(d).careType) || text(d.careType)],
    ["City", (d) => text(intake(d).city)],
    ["Area", (d) => text(d.area)],
    ["Location", (d) => text(intake(d).location)],
    ["Case source", (d) => text(d.source)],
    ["Lead source", (d) => text(d.leadSource)],
    ["Assigned to", (d) => text(d.assignedTo)],
    ["Salesperson", (d) => text(d.salesPerson)],
    ["Total paid (₹)", (d) => num(d.totalPaid)],
    ["Payments", (d) => list(arr(d.payments).map((p) => `₹${text(p.amount)} · ${text(p.orderId)} · ${ist(p.paidAt)}`), "\n")],
    ["Payment type", (d) => text(intake(d).payment)],
    ["Amount paid (form, ₹)", (d) => num(intake(d).amountPaid)],
    ["Baby age", (d) => text(intake(d).babyAge)],
    ["Twins", (d) => (intake(d).twins === true ? "Yes" : "")],
    ["Joining date", (d) => text(intake(d).joiningDate)],
    ["Nanny age wanted", (d) => list(intake(d).nannyAge)],
    ["Plan", (d) => {
      const p = obj(intake(d).plan);
      return p.label ? `${text(p.label)} · ${text(p.detail)} · ₹${text(p.price)}` : "";
    }],
    ["Languages wanted", (d) => list(intake(d).languages)],
    ["Pets", (d) => {
      const i = intake(d);
      if (i.hasPets === false) return "No";
      if (i.hasPets !== true) return "";
      const types = Array.isArray(i.petTypes) ? i.petTypes.join(", ") : "";
      return [types || "Yes", typeof i.petNote === "string" && i.petNote ? `(${i.petNote})` : ""].filter(Boolean).join(" ");
    }],
    ["Flexi days", (d) => num(intake(d).flexiDays)],
    ["Working hours", (d) => text(intake(d).workingHours)],
    ["Start time", (d) => text(intake(d).startTime)],
    ["Specific requirement", (d) => text(intake(d).specificRequirement)],
    ["Form submitted", (d) => ist(intake(d).submittedAt)],
    ["Form by", (d) => text(intake(d).submittedBy)],
    ["Form last edited by", (d) => text(intake(d).editedBy)],
    ["Profiles shared", (d) => list(arr(d.proposals).map(nannyName))],
    ["Shortlisted", (d) => list(arr(d.proposals).filter((p) => p.shortlisted).map(nannyName))],
    [
      "Interviews",
      (d) =>
        list(
          arr(d.proposals)
            .filter((p) => p.interviewAt || p.outcome)
            .map((p) => [nannyName(p), ist(p.interviewAt), text(p.interviewStatus), text(p.outcome)].filter(Boolean).join(" · ")),
          "\n",
        ),
    ],
    [
      "Interview requests (app)",
      (d) =>
        list(
          Object.values(obj(d.interviewRequests))
            .map(obj)
            .map((r) => `${text(r.nannyName)} · ${ist(r.at)} · ${label(REQUEST, r.status)}`),
          "\n",
        ),
    ],
    ["Placed nanny", (d) => nannyName(placement(d))],
    ["Placed nanny phone", (d) => phone(obj(placement(d).nanny).phone)],
    ["Placement start", (d) => text(placement(d).startDate)],
    ["Site address", (d) => text(placement(d).siteAddress)],
    ["Travel", (d) => travelStatus(d)],
    [
      "Earlier placements",
      (d) => list(arr(d.placementHistory).map((p) => `${nannyName(p)} · ended ${ist(p.endedAt)} · ${text(p.endReason)}`), "\n"),
    ],
    ["Cancel reason", (d) => [text(cancellation(d).reason), text(cancellation(d).note)].filter(Boolean).join(" · ")],
    ["Cancelled at", (d) => ist(cancellation(d).cancelledAt)],
    ["Refund status", (d) => label(REFUND, refund(d).status)],
    ["Refund amount (₹)", (d) => num(refund(d).amount)],
    [
      "Refund reference",
      (d) =>
        text(refund(d).reference) ||
        list(arr(refund(d).cashfree).map((r) => `${text(r.refundId)} ₹${text(r.amount)} ${text(r.status)}`), "\n"),
    ],
    ["Enquiry ID", (d) => text(d.leadId) || text(intake(d).leadId)],
    ["Last updated", (d) => ist(d.updatedAt)],
    ["Last updated by", (d) => text(d.updatedBy)],
  ],
};

/* ---------------- Nannies (Firestore `nannies`) ---------------- */

const geo = (d: Doc) => obj(d.geo);
const docs = (d: Doc) => obj(d.documents);

export const NANNIES: Table = {
  tab: "Nannies",
  collection: "nannies",
  sort: (a, b) => text(a.name).localeCompare(text(b.name), "en", { sensitivity: "base" }) || a.id.localeCompare(b.id),
  columns: [
    ["Name", (d) => text(d.name)],
    ["Phone", (d) => phone(d.phone)],
    ["Alternate phone", (d) => phone(d.altPhone)],
    ["Status", (d) => label(NANNY_STATUS, d.status)],
    ["Role", (d) => text(d.role)],
    ["Age", (d) => num(d.age)],
    ["Experience (years)", (d) => num(d.experienceYears)],
    ["Work type", (d) => label(WORK_TYPE, d.workType)],
    ["Languages", (d) => list(d.languages)],
    ["Skills", (d) => list(d.skills)],
    ["Area", (d) => text(d.area)],
    ["City", (d) => text(d.city)],
    ["Native place", (d) => text(d.nativePlace)],
    ["Address (map)", (d) => text(d.address)],
    [
      "Map pin",
      (d) => (typeof geo(d).lat === "number" && typeof geo(d).lng === "number" ? `${geo(d).lat}, ${geo(d).lng}` : ""),
    ],
    ["Verified by HeyNanny", (d) => yesNo(d.verified)],
    ["Aadhaar uploaded", (d) => (obj(docs(d).aadhaar).path ? "Yes" : "No")],
    ["Aadhaar back uploaded", (d) => (obj(docs(d).aadhaar_back).path ? "Yes" : "No")],
    ["BGV report uploaded", (d) => (obj(docs(d).bgv).path ? "Yes" : "No")],
    ["Placed with", (d) => text(obj(d.placement).customerName)],
    ["Placed case ID", (d) => text(obj(d.placement).caseId)],
    ["Placed since", (d) => text(obj(d.placement).since)],
    ["Photo link", (d) => text(d.photoUrl)],
    ["Internal notes", (d) => text(d.notes)],
    ["Added", (d) => ist(d.createdAt)],
    ["Added by", (d) => text(d.createdBy)],
    ["Last updated", (d) => ist(d.updatedAt)],
    ["Last updated by", (d) => text(d.updatedBy)],
    ["Record ID", (d) => d.id],
  ],
};

export const BACKUP_TABLES: Table[] = [ENQUIRIES, SERVICING, NANNIES];

export function toRows(table: Table, docs: Doc[]): Cell[][] {
  return [...docs].sort(table.sort).map((d) => table.columns.map(([, value]) => value(d)));
}
