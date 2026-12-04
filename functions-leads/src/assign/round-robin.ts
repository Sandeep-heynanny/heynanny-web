// COPY of hey-nanny src/lib/server/round-robin.ts (also in heynanny-ops). KEEP IN SYNC.
/**
 * Round-robin assignment of new enquiries to the sales team (Sandeep, 2026-11-22).
 *
 * KEEP IN SYNC: the same file lives in the website (hey-nanny
 * src/lib/server/round-robin.ts) and the ops dashboard (heynanny-ops
 * src/lib/server/round-robin.ts). Firestore triggers can't be used (the
 * database is in nam5), so the website assigns right after saving an enquiry.
 *
 * Rules:
 * - Every staff member with role "sales" (or the old name "ops"), and any
 *   manager/admin with `staff/{uid}.salesRoster: true` (Team tab), is in the
 *   rotation, in name order, unless a manager or admin marked them Out of
 *   office on the Team tab (`staff/{uid}.availability: "on_leave"`). Sales
 *   don't set this themselves.
 * - A returning customer (same phone) goes to whoever had them before, if they
 *   are still in sales and not out of office. This doesn't move the rotation on.
 * - Nobody in the rotation: the enquiry is left unassigned
 *   (`ops.autoAssign: "waiting"`). Marking someone Active on the Team tab, or
 *   `npm run assign-waiting` in heynanny-ops, hands those out.
 * - Enquiries the team adds by hand (channel "ops_team") stay with whoever
 *   added them and never come here.
 *
 * Firestore:
 *   staff/{uid}          availability: missing or "available" = Active,
 *                        "on_leave" (or old "off_shift") = Out of office
 *   settings/assignment  lastAssigned: email of whoever got the last one
 *   leads/{id}.ops       assignedTo, assignedBy: "auto", assignedAt,
 *                        autoAssign: "assigned" | "waiting"
 */
import { FieldValue, type Firestore } from "firebase-admin/firestore";

import { notifySafely, notifyStaff, staffWithRoles } from "./notifications.js";

const SALES_ROLES = new Set(["sales", "ops"]);
// Managers and admins with the Team tab's "In sales rotation" switch on also take enquiries.
const ROSTER_ROLES = new Set(["manager", "admin"]);
const TEAM_CHANNEL = "ops_team";
const SETTINGS_PATH = "settings/assignment";

type StaffDoc = { email?: unknown; name?: unknown; role?: unknown; availability?: unknown; salesRoster?: unknown };

/** Active unless a manager or admin marked them Out of office. */
export const isActive = (availability: unknown) => availability !== "on_leave" && availability !== "off_shift";

/** Sales people in rotation order (by name, then email), lower-cased emails, and who is Active. */
export function salesRotation(staff: StaffDoc[]): { rotation: string[]; available: Set<string> } {
  const sales = staff
    .filter(
      (s) =>
        typeof s.email === "string" &&
        typeof s.role === "string" &&
        (SALES_ROLES.has(s.role) || (ROSTER_ROLES.has(s.role) && s.salesRoster === true)),
    )
    .map((s) => ({
      email: (s.email as string).toLowerCase(),
      name: typeof s.name === "string" && s.name ? s.name : (s.email as string),
      active: isActive(s.availability),
    }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.email.localeCompare(b.email));
  return {
    rotation: sales.map((s) => s.email),
    available: new Set(sales.filter((s) => s.active).map((s) => s.email)),
  };
}

/** The next person after `last` in `available` (wrapping round), or null if there is nobody. */
export function nextInRotation(rotation: string[], last: string | null, available: Set<string>): string | null {
  const n = rotation.length;
  const start = last ? rotation.indexOf(last.toLowerCase()) : -1;
  for (let i = 1; i <= n; i++) {
    const email = rotation[(start + i + n) % n]!;
    if (available.has(email)) return email;
  }
  return null;
}

export type AssignOutcome = "assigned" | "waiting" | "skipped";

/**
 * Assign one enquiry, in a transaction so two enquiries arriving together
 * can't both go to the same person or skip someone.
 */
async function assignLeadTx(db: Firestore, leadId: string): Promise<{ outcome: AssignOutcome; to?: string }> {
  return db.runTransaction(async (tx) => {
    const leadRef = db.collection("leads").doc(leadId);
    const settingsRef = db.doc(SETTINGS_PATH);
    const lead = await tx.get(leadRef);
    if (!lead.exists) return { outcome: "skipped" as const };
    const data = lead.data() as { phone?: unknown; channel?: unknown; ops?: { assignedTo?: unknown; autoAssign?: unknown } };
    // Already has an owner (picked by hand, or team-added): leave it.
    if (data.channel === TEAM_CHANNEL || (typeof data.ops?.assignedTo === "string" && data.ops.assignedTo)) {
      if (data.ops?.autoAssign === "waiting") tx.update(leadRef, { "ops.autoAssign": FieldValue.delete() });
      return { outcome: "skipped" as const };
    }

    const [staffSnap, settingsSnap, samePhone] = await Promise.all([
      tx.get(db.collection("staff")),
      tx.get(settingsRef),
      typeof data.phone === "string" && data.phone
        ? tx.get(db.collection("leads").where("phone", "==", data.phone).limit(30))
        : Promise.resolve(null),
    ]);
    const { rotation, available } = salesRotation(staffSnap.docs.map((d) => d.data() as StaffDoc));

    // Returning customer: whoever had their latest earlier enquiry, if still in sales.
    let to: string | null = null;
    let returning = false;
    if (samePhone) {
      const previous = samePhone.docs
        .filter((d) => d.id !== leadId)
        .map((d) => d.data() as { ops?: { assignedTo?: unknown }; createdAt?: { toMillis?: () => number } })
        .filter((d) => typeof d.ops?.assignedTo === "string" && d.ops.assignedTo)
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))[0];
      const owner = (previous?.ops?.assignedTo as string | undefined)?.toLowerCase();
      if (owner && available.has(owner)) {
        to = owner;
        returning = true;
      }
    }

    const last = (settingsSnap.data()?.lastAssigned as string | undefined) ?? null;
    to ??= nextInRotation(rotation, last, available);

    if (!to) {
      tx.update(leadRef, { "ops.autoAssign": "waiting" });
      return { outcome: "waiting" as const };
    }
    tx.update(leadRef, {
      "ops.assignedTo": to,
      "ops.assignedBy": "auto",
      "ops.assignedAt": FieldValue.serverTimestamp(),
      "ops.autoAssign": "assigned",
      ...(returning ? { "ops.assignedReason": "returning" } : {}),
    });
    if (!returning) tx.set(settingsRef, { lastAssigned: to, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { outcome: "assigned" as const, to };
  });
}

/** Hand out enquiries that were left unassigned, oldest first, in rotation. */
export async function assignWaitingLeads(db: Firestore): Promise<number> {
  const snap = await db.collection("leads").where("ops.autoAssign", "==", "waiting").limit(200).get();
  const ids = snap.docs
    .map((d) => ({ id: d.id, at: (d.get("createdAt") as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0 }))
    .sort((a, b) => a.at - b.at)
    .map((d) => d.id);
  let assigned = 0;
  for (const id of ids) {
    const { outcome } = await assignLead(db, id);
    if (outcome === "assigned") assigned++;
    if (outcome === "waiting") break; // still nobody Active
  }
  return assigned;
}

/**
 * Assigns the enquiry, then saves a notification (Sandeep, 2026-11-28): for the
 * salesperson it went to, or managers and admins when nobody was available.
 */
export async function assignLead(db: Firestore, leadId: string): Promise<{ outcome: AssignOutcome; to?: string }> {
  const r = await assignLeadTx(db, leadId);
  if (r.outcome === "assigned" || r.outcome === "waiting")
    await notifySafely("enquiry", async () => {
      const lead = (await db.collection("leads").doc(leadId).get()).data() ?? {};
      const who = (typeof lead.name === "string" && lead.name) || (typeof lead.phone === "string" ? lead.phone : "Customer");
      const body = [who, lead.careType, lead.area && lead.area !== "Not specified" ? lead.area : null].filter(Boolean).join(" · ");
      if (r.outcome === "assigned" && r.to)
        await notifyStaff(db, [r.to], { kind: "enquiry", title: "New enquiry for you", body, link: `/?lead=${leadId}`, eventKey: `enquiry:${leadId}:${r.to}` });
      else
        await notifyStaff(db, await staffWithRoles(db, ["manager", "admin"]), {
          kind: "enquiry",
          title: "New enquiry waiting (nobody available)",
          body,
          link: `/?lead=${leadId}`,
          eventKey: `enquiry:${leadId}:waiting`,
        });
    });
  return r;
}
