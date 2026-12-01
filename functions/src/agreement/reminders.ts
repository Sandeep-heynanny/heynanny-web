import type { Firestore } from "firebase-admin/firestore";

/**
 * Agreement reminder (part C, Sandeep 2026-11-23). An agreement sent to the
 * customer's app more than 2 days ago and still not accepted (status "sent")
 * gets one reminder push, and `agreement.remindedAt` is set. The dashboard then
 * shows "No response · reminder sent". A customer who asked a question
 * (status "question") is with servicing, so no reminder.
 */
const DAY = 86_400_000;
const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

type Log = { info: (m: string, d?: object) => void; warn: (m: string, d?: object) => void };

export async function sendAgreementReminders(db: Firestore, now: Date, log: Log) {
  const snap = await db.collection("servicing").where("agreement.status", "==", "sent").get();
  let reminded = 0;
  for (const doc of snap.docs) {
    const sentAt = doc.get("agreement.sentAt")?.toMillis?.() ?? 0;
    if (!sentAt || now.getTime() - sentAt < 2 * DAY || doc.get("agreement.remindedAt")) continue;
    const phone = doc.get("customer.phone");
    let sent = 0;
    if (typeof phone === "string" && /^\+91[6-9]\d{9}$/.test(phone)) {
      const tokens = await db.collection("pushTokens").where("phone", "==", phone).get();
      const to = [...new Set(tokens.docs.map((t) => t.get("token")).filter((t): t is string => typeof t === "string"))];
      if (to.length) {
        try {
          const res = await fetch(EXPO_PUSH_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(
              to.map((t) => ({
                to: t,
                title: "Your agreement is waiting",
                body: "Please accept it, or tell us if anything needs changing.",
                data: { type: "agreement", caseId: doc.id },
                sound: "default",
                priority: "high",
                channelId: "updates",
              })),
            ),
            signal: AbortSignal.timeout(10_000),
          });
          sent = res.ok ? to.length : 0;
        } catch (e) {
          log.warn("agreement reminder push failed", { caseId: doc.id, error: (e as Error).message });
        }
      }
    }
    await doc.ref.update({ "agreement.remindedAt": now, "agreement.remindedDevices": sent });
    reminded++;
  }
  if (reminded) log.info("agreement reminders", { reminded });
}

/**
 * Part B reminder (Sandeep, 2026-11-23): a Servicing form sent to the customer
 * to confirm more than 24 hours ago and still not confirmed gets one reminder
 * push; `ops.formReview.remindedAt` is set (sales see "Not confirmed yet").
 */
export async function sendRequirementReminders(db: Firestore, now: Date, log: Log) {
  const snap = await db.collection("leads").where("ops.formReview.status", "==", "sent").get();
  let reminded = 0;
  for (const doc of snap.docs) {
    const sentAt = doc.get("ops.formReview.sentAt")?.toMillis?.() ?? 0;
    if (!sentAt || now.getTime() - sentAt < DAY || doc.get("ops.formReview.remindedAt") || doc.get("ops.servicingFormAt")) continue;
    const ten = String(doc.get("ops.formReview.form.customerPhone") ?? doc.get("phone") ?? "").replace(/\D/g, "").slice(-10);
    if (/^[6-9]\d{9}$/.test(ten)) {
      const tokens = await db.collection("pushTokens").where("phone", "==", `+91${ten}`).get();
      const to = [...new Set(tokens.docs.map((t) => t.get("token")).filter((t): t is string => typeof t === "string"))];
      if (to.length)
        await fetch(EXPO_PUSH_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(
            to.map((t) => ({
              to: t,
              title: "Please confirm your requirement",
              body: "We're ready to start finding your nanny. Check the details and confirm them in the app.",
              data: { type: "requirement", leadId: doc.id },
              sound: "default",
              priority: "high",
              channelId: "updates",
            })),
          ),
          signal: AbortSignal.timeout(10_000),
        }).catch((e) => log.warn("requirement reminder push failed", { leadId: doc.id, error: (e as Error).message }));
    }
    await doc.ref.update({ "ops.formReview.remindedAt": now });
    reminded++;
  }
  if (reminded) log.info("requirement reminders", { reminded });
}
