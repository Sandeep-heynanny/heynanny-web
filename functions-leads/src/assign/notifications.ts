// COPY of hey-nanny src/lib/server/notifications.ts. KEEP IN SYNC.
/**
 * Ops notification list (Sandeep, 2026-11-28): every alert is also saved as one
 * `notifications/{eventKey}~{email}` document per person, written where the
 * event happens, so it's there even if nobody had ops open. The bell in the
 * ops header lists them; each person can only read and dismiss their own.
 * Same file in hey-nanny and heynanny-ops (keep them in step).
 *
 *   notifications/{id}  to (email, lower-case), kind, title, body, link (ops
 *                       path), eventKey, createdAt, readAt, dismissedAt,
 *                       expiresAt (Firestore TTL: 90 days, 30 once dismissed)
 */
import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";

export type NotificationKind =
  | "enquiry"
  | "callback"
  | "interview"
  | "newCustomer"
  | "supplyNew"
  | "supplyDone"
  | "joinCall"
  | "attendance"
  | "payment"
  | "accountDeleted";

const KEEP_DAYS = 90;

/** Saves the alert once per person (the same event again is ignored). */
export async function notifyStaff(
  db: Firestore,
  to: (string | null | undefined)[],
  n: { kind: NotificationKind; title: string; body: string; link: string; eventKey: string },
  skip?: string | null,
) {
  const not = (skip ?? "").trim().toLowerCase();
  const emails = [...new Set(to.map((e) => (e ?? "").trim().toLowerCase()).filter((e) => e && e !== not))];
  const key = n.eventKey.replace(/[/~]/g, "_").slice(0, 300);
  await Promise.all(
    emails.map((email) =>
      db
        .collection("notifications")
        .doc(`${key}~${email}`)
        .create({
          to: email,
          kind: n.kind,
          title: n.title.slice(0, 120),
          body: n.body.slice(0, 300),
          link: n.link,
          eventKey: key,
          createdAt: FieldValue.serverTimestamp(),
          readAt: null,
          dismissedAt: null,
          expiresAt: Timestamp.fromMillis(Date.now() + KEEP_DAYS * 86_400_000),
        })
        .catch((err: { code?: number }) => {
          if (err?.code !== 6) throw err; // 6 = already exists: saved before
        }),
    ),
  );
}

/** Emails of staff with any of these roles. */
export async function staffWithRoles(db: Firestore, roles: string[]): Promise<string[]> {
  const snap = await db.collection("staff").where("role", "in", roles).get();
  return snap.docs.map((d) => String(d.get("email") ?? "").toLowerCase()).filter(Boolean);
}

/** Whoever handles a servicing case, or everyone in servicing when it's unassigned. */
export async function caseTeam(db: Firestore, assignedTo: unknown): Promise<string[]> {
  return typeof assignedTo === "string" && assignedTo ? [assignedTo] : staffWithRoles(db, ["servicing"]);
}

/** "Fri 28 Nov, 4:30 PM" in IST. */
export function istLabel(d: Date): string {
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Never lets a failed alert break the change that caused it. */
export async function notifySafely(tag: string, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (err) {
    console.error(`[notify:${tag}]`, (err as Error).message);
  }
}
