import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";

/**
 * Flexi-Care end reminder (Sandeep, 2026-12-05). Flexi-Care sends a nanny for
 * a few days; the Servicing form records the last day (`intake.endDate`). From
 * the morning after it, while the case is still placed, the case's RM (the
 * servicing person it's assigned to) gets one ops notification to tell the
 * customer the service has ended and release the nanny (ops → case → "End
 * service · release nanny"). Unassigned cases go to managers and admins.
 *
 * The notification document follows src/lib/server/notifications.ts (website
 * and ops); kind "flexiEnd". One per case and end date (same id = no repeat).
 */
const KEEP_DAYS = 90;
type Log = { info: (m: string, d?: object) => void; warn: (m: string, d?: object) => void };

const istDay = (d: Date) => new Date(d.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const istHour = (d: Date) => new Date(d.getTime() + 5.5 * 3_600_000).getUTCHours();

export async function sendFlexiEndReminders(db: Firestore, now: Date, log: Log) {
  // Send from 9 am IST, so nobody gets it at midnight.
  if (istHour(now) < 9) return;
  const today = istDay(now);
  const snap = await db.collection("servicing").where("stage", "==", "placed").get();
  let sent = 0;
  let managers: string[] | null = null;
  for (const doc of snap.docs) {
    const end = doc.get("intake.endDate");
    if (doc.get("intake.careType") !== "Flexi-Care" || typeof end !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(end)) continue;
    if (today <= end || !doc.get("placement")) continue;
    let to: string[] = [];
    const rm = doc.get("assignedTo");
    if (typeof rm === "string" && rm.includes("@")) to = [rm.toLowerCase()];
    else {
      managers ??= (await db.collection("staff").where("role", "in", ["manager", "admin"]).get()).docs
        .map((s) => String(s.get("email") ?? "").toLowerCase())
        .filter(Boolean);
      to = managers;
    }
    const customer = (doc.get("intake.customerName") as string) || (doc.get("customer.name") as string) || "Customer";
    const nanny = (doc.get("placement.nanny.name") as string) || "the nanny";
    const [y, m, d] = end.split("-").map(Number) as [number, number, number];
    const endLabel = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
    const key = `flexiEnd_${doc.id}_${end}`;
    for (const email of to) {
      try {
        await db
          .collection("notifications")
          .doc(`${key}~${email}`)
          .create({
            to: email,
            kind: "flexiEnd",
            title: `Flexi-Care ended: ${customer}`,
            body: `The service ended on ${endLabel}. Tell the customer and release ${nanny} so she's available again.`,
            link: `/servicing?case=${doc.id}`,
            eventKey: key,
            createdAt: FieldValue.serverTimestamp(),
            readAt: null,
            dismissedAt: null,
            expiresAt: Timestamp.fromMillis(Date.now() + KEEP_DAYS * 86_400_000),
          });
        sent += 1;
      } catch (err) {
        if ((err as { code?: number }).code !== 6) log.warn("flexi end notification failed", { caseId: doc.id, error: (err as Error).message });
      }
    }
  }
  if (sent) log.info("flexi end reminders", { sent });
}
