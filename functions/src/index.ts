/**
 * HeyNanny Cloud Functions (codebase "payments"):
 *
 *   cashfreeWebhook            HTTPS endpoint registered in the Cashfree dashboard.
 *                              Verifies the signature and records the payment in
 *                              Firestore `cashfreePayments/{cf_payment_id}`. Refund webhooks
 *                              go to `cashfreeRefunds/{cf_refund_id}`.
 *   retryPaymentSheetSync      Every 15 minutes (Sandeep, 2026-11-20; was 3 hours): sends newly recorded successful payments
 *                              to Google Sheets, and retries anything that failed or got stuck.
 *                              (A Firestore trigger was dropped: the database is in nam5 and
 *                              the project could not initialise Cloud Run in us-central1.)
 *   backupToSheet              Every 15 minutes: copies enquiries (`leads`), servicing cases
 *                              and nannies into the backup spreadsheet (BACKUP_SHEET_ID), one
 *                              tab each plus "Backup status". Admins only: nanny data is sensitive.
 *   agreementReminders         Every hour: one reminder push for agreements sent to the app 2+ days
 *                              ago and not accepted (agreement.remindedAt), and for Servicing forms
 *                              sent to the customer to confirm 24+ hours ago (ops.formReview.remindedAt).
 * The website's own webhook (/api/payments/webhook, the order notify_url) still
 * confirms bookings; these functions only report payments.
 */
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import { defineBoolean, defineSecret, defineString } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";

import { FirestorePaymentStore } from "./payments/firestore-store.js";
import type { PaymentDoc } from "./payments/model.js";
import { handleCashfreeWebhook } from "./payments/webhook-handler.js";
import { GoogleBackupSheet } from "./backup/backup-sheet.js";
import type { Doc } from "./backup/format.js";
import { runBackup } from "./backup/run-backup.js";
import { BACKUP_TABLES } from "./backup/tables.js";
import { FirestoreRefundStore } from "./refunds/store.js";
import { sendAgreementReminders, sendRequirementReminders } from "./agreement/reminders.js";
import { sendFlexiEndReminders } from "./servicing/flexi-end.js";
import { linkNewPayments } from "./servicing/link-payments.js";
import { FirestoreServicingStore } from "./servicing/store.js";
import { GoogleSheetsPaymentSheet } from "./sheets/sheets-service.js";
import { syncDuePayments, type SyncDeps } from "./sync/sync-payment.js";

if (!getApps().length) initializeApp();

const REGION = "asia-south1";

// Same Secret Manager secret the website (App Hosting) already uses.
const CASHFREE_CLIENT_SECRET = defineSecret("CASHFREE_CLIENT_SECRET");
// Cashfree *test* dashboard secret, so sandbox payments can be verified (they go to a separate tab).
const CASHFREE_SANDBOX_CLIENT_SECRET = defineSecret("CASHFREE_SANDBOX_CLIENT_SECRET");

const PAYMENTS_SHEET_ID = defineString("PAYMENTS_SHEET_ID", {
  description: "Google Sheets spreadsheet ID (from its URL)",
});
const PAYMENTS_SHEET_NAME = defineString("PAYMENTS_SHEET_NAME", { default: "Payments" });
const PAYMENTS_TEST_SHEET_NAME = defineString("PAYMENTS_TEST_SHEET_NAME", { default: "Test Payments" });
// Payments received from this moment get a servicing case automatically. Earlier
// customers are added by hand in the ops dashboard (Servicing → New case).
const SERVICING_START = defineString("SERVICING_START", { default: "2026-11-18T00:00:00+05:30" });
// Off (Sandeep, 2026-11-17): customers move to servicing only when the sales team
// submits the Servicing form in the ops dashboard, which also attaches their
// payments. Set to true to bring back automatic cases from payments.
const SERVICING_AUTO_CASES = defineBoolean("SERVICING_AUTO_CASES", { default: false });

// Backup spreadsheet for enquiries, servicing and nannies. Share it (Editor) with the
// functions' service account, and with admins only.
const BACKUP_SHEET_ID = defineString("BACKUP_SHEET_ID", {
  description: "Backup Google Sheet ID (from its URL), for enquiries, servicing and nannies",
});
// Set to true for one deploy after deleting many records on purpose (see run-backup.ts).
const BACKUP_ALLOW_SHRINK = defineBoolean("BACKUP_ALLOW_SHRINK", { default: false });

let store: FirestorePaymentStore | null = null;
const paymentStore = () => (store ??= new FirestorePaymentStore(getFirestore()));
let refunds: FirestoreRefundStore | null = null;
const refundStore = () => (refunds ??= new FirestoreRefundStore(getFirestore()));

let sheet: GoogleSheetsPaymentSheet | null = null;
function syncDeps(): SyncDeps {
  sheet ??= new GoogleSheetsPaymentSheet(PAYMENTS_SHEET_ID.value());
  return {
    store: paymentStore(),
    sheet,
    tabFor: (doc: PaymentDoc) =>
      doc.environment === "sandbox" ? PAYMENTS_TEST_SHEET_NAME.value() : PAYMENTS_SHEET_NAME.value(),
    now: () => new Date(),
    logger,
  };
}

export const cashfreeWebhook = onRequest(
  {
    region: REGION,
    secrets: [CASHFREE_CLIENT_SECRET, CASHFREE_SANDBOX_CLIENT_SECRET],
    invoker: "public", // Cashfree calls it; every request is signature-checked.
    maxInstances: 5,
    concurrency: 40,
    memory: "256MiB",
    timeoutSeconds: 30,
  },
  async (req, res) => {
    const result = await handleCashfreeWebhook(
      {
        method: req.method,
        rawBody: req.rawBody,
        signature: req.get("x-webhook-signature"),
        timestamp: req.get("x-webhook-timestamp"),
      },
      {
        store: paymentStore(),
        refunds: refundStore(),
        productionSecret: CASHFREE_CLIENT_SECRET.value(),
        sandboxSecret: CASHFREE_SANDBOX_CLIENT_SECRET.value(),
        now: () => new Date(),
        logger,
      },
    );
    res.status(result.status).json(result.body);
  },
);

export const retryPaymentSheetSync = onSchedule(
  {
    region: REGION,
    schedule: "every 15 minutes",
    timeZone: "Asia/Kolkata",
    maxInstances: 1,
    memory: "256MiB",
    timeoutSeconds: 540,
    retryCount: 0,
  },
  async () => {
    const counts = await syncDuePayments(syncDeps(), 400);
    if (Object.entries(counts).some(([k, n]) => k !== "skipped" && n > 0)) logger.info("sheet sync sweep", counts);
  },
);


/**
 * Switched off unless SERVICING_AUTO_CASES is true (see above).
 * Every 15 minutes: give each new successful payment a servicing case (ops
 * dashboard → Servicing). A payment from a customer with an open case is added to
 * that case; otherwise a new case is created and their enquiry marked converted.
 */
export const linkPaymentsToServicing = onSchedule(
  {
    region: REGION,
    schedule: "every 15 minutes",
    timeZone: "Asia/Kolkata",
    maxInstances: 1,
    memory: "256MiB",
    timeoutSeconds: 540,
    retryCount: 0,
  },
  async () => {
    if (!SERVICING_AUTO_CASES.value()) return;
    const since = new Date(SERVICING_START.value());
    if (Number.isNaN(since.getTime())) {
      logger.error("servicing: SERVICING_START is not a valid date", { value: SERVICING_START.value() });
      return;
    }
    const counts = await linkNewPayments({ store: new FirestoreServicingStore(getFirestore()), since, now: () => new Date(), logger });
    if (counts.created || counts.attached || counts.no_phone || counts.failed) logger.info("servicing sweep", counts);
  },
);

export const backupToSheet = onSchedule(
  {
    region: REGION,
    schedule: "every 15 minutes",
    timeZone: "Asia/Kolkata",
    maxInstances: 1,
    memory: "512MiB",
    timeoutSeconds: 300,
    retryCount: 0,
  },
  async () => {
    const db = getFirestore();
    const result = await runBackup({
      tables: BACKUP_TABLES,
      readCollection: async (name) => (await db.collection(name).get()).docs.map((d) => ({ id: d.id, ...d.data() }) as Doc),
      sheet: new GoogleBackupSheet(BACKUP_SHEET_ID.value()),
      now: () => new Date(),
      logger,
      allowShrink: BACKUP_ALLOW_SHRINK.value(),
    });
    logger.info("backup done", result);
  },
);

export const agreementReminders = onSchedule(
  {
    region: REGION,
    schedule: "every 60 minutes",
    timeZone: "Asia/Kolkata",
    maxInstances: 1,
    memory: "256MiB",
    timeoutSeconds: 120,
    retryCount: 0,
  },
  async () => {
    await sendAgreementReminders(getFirestore(), new Date(), logger);
    await sendRequirementReminders(getFirestore(), new Date(), logger);
    await sendFlexiEndReminders(getFirestore(), new Date(), logger);
  },
);
