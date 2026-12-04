/**
 * HeyNanny Cloud Functions (codebase "leads"): Meta lead ads → ops dashboard.
 *
 *   metaLeadsWebhook   HTTPS endpoint subscribed to the Page's `leadgen` webhook.
 *                      Verifies Meta's signature, fetches the lead from the Graph API
 *                      and saves it to Firestore `leads/meta_<leadId>`.
 *   sweepMetaLeads     Every 15 minutes: saves any lead from the last 48 hours that a
 *                      webhook missed. Saving is idempotent, so the two never duplicate.
 *
 * Separate from the "payments" codebase so payment deploys never depend on Meta setup.
 */
import { initializeApp, getApps } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import { defineSecret, defineString } from "firebase-functions/params";
import { onRequest } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";

import { assignLead } from "./assign/round-robin.js";
import { MetaGraph } from "./meta/graph.js";
import { ingestLeadById, sweepRecentLeads, type IngestDeps } from "./meta/ingest.js";
import { FirestoreMetaLeadStore } from "./meta/store.js";
import { handleMetaWebhook } from "./meta/webhook-handler.js";

if (!getApps().length) initializeApp();

const REGION = "asia-south1";
/** Meta keeps lead ads data for 90 days. */
const BACKFILL_DAYS = 90;
/**
 * Round-robin only leads filled in the last 48 hours (Sandeep, 2026-12-01:
 * Meta leads go to sales like website enquiries). Older ones from the first
 * 90-day backfill are marked Not interested with ops.importedOld (left out of
 * sales numbers), so sales aren't flooded with stale leads.
 */
const ASSIGN_WITHIN_MS = 48 * 3600 * 1000;

const META_APP_SECRET = defineSecret("META_APP_SECRET");
const META_PAGE_ACCESS_TOKEN = defineSecret("META_PAGE_ACCESS_TOKEN");
const META_VERIFY_TOKEN = defineSecret("META_VERIFY_TOKEN");
const META_PAGE_ID = defineString("META_PAGE_ID", { description: "Facebook Page ID whose lead forms feed the ops dashboard" });
const META_GRAPH_VERSION = defineString("META_GRAPH_VERSION", { default: "v26.0" });

const SECRETS = [META_APP_SECRET, META_PAGE_ACCESS_TOKEN, META_VERIFY_TOKEN];

let deps: IngestDeps | null = null;
function ingestDeps(): IngestDeps {
  deps ??= {
    graph: new MetaGraph(META_PAGE_ACCESS_TOKEN.value(), META_APP_SECRET.value(), META_GRAPH_VERSION.value()),
    store: new FirestoreMetaLeadStore(getFirestore()),
    now: () => new Date(),
    logger,
    formNames: new Map(),
    onCreated: async (docId, createdAt) => {
      if (Date.now() - createdAt.getTime() > ASSIGN_WITHIN_MS) {
        // Old lead from an import (Sandeep, 2026-12-01): handled before the
        // dashboard had it, so it skips New and the sales numbers.
        await getFirestore()
          .collection("leads")
          .doc(docId)
          .update({
            status: "not_interested",
            "ops.importedOld": true,
            "ops.closeReason": { category: "lost", reason: "Old lead, imported from Meta" },
            "ops.closedAt": createdAt,
            "ops.updatedBy": "import",
          });
        return;
      }
      const r = await assignLead(getFirestore(), docId);
      logger.info("meta: lead assigned", { docId, ...r });
    },
  };
  return deps;
}

export const metaLeadsWebhook = onRequest(
  {
    region: REGION,
    secrets: SECRETS,
    invoker: "public", // Meta calls it; every POST is signature-checked.
    maxInstances: 5,
    concurrency: 20,
    memory: "256MiB",
    timeoutSeconds: 30,
  },
  async (req, res) => {
    const result = await handleMetaWebhook(
      { method: req.method, query: req.query as Record<string, unknown>, rawBody: req.rawBody, signature: req.get("x-hub-signature-256") },
      {
        appSecret: META_APP_SECRET.value(),
        verifyToken: META_VERIFY_TOKEN.value(),
        pageId: META_PAGE_ID.value(),
        ingest: (leadId, pageId) => ingestLeadById(leadId, pageId, ingestDeps()),
        logger,
      },
    );
    if (typeof result.body === "string") res.status(result.status).type("text/plain").send(result.body);
    else res.status(result.status).json(result.body);
  },
);

export const sweepMetaLeads = onSchedule(
  {
    region: REGION,
    secrets: SECRETS,
    schedule: "every 15 minutes",
    timeZone: "Asia/Kolkata",
    maxInstances: 1,
    memory: "256MiB",
    timeoutSeconds: 540, // room for the first 90-day backfill
    retryCount: 0,
  },
  async () => {
    // The first run after setup backfills every lead Meta still keeps (90 days),
    // so leads from before the webhook existed show up too; after that, 48 hours.
    const state = getFirestore().doc("metaSync/state");
    const backfilled = (await state.get()).get("backfilledAt");
    const hours = backfilled ? 48 : BACKFILL_DAYS * 24;
    const counts = await sweepRecentLeads(META_PAGE_ID.value(), hours, ingestDeps());
    if (!backfilled) {
      // Done once, even if some forms failed (2026-12-01): repeating the 90-day
      // scan every 15 minutes kept re-reading old leads.
      await state.set({ backfilledAt: new Date(), backfill: counts }, { merge: true });
      logger.info("meta: backfill", { days: BACKFILL_DAYS, ...counts });
    } else if (counts.created || counts.failed) logger.info("meta: sweep", counts);
  },
);
