import { errorMessage, type Logger } from "../logger.js";
import { safeEqual, verifyMetaSignature } from "./signature.js";
import { parseLeadgenEvents } from "./webhook-payload.js";

export type MetaWebhookRequest = {
  method: string;
  query: Record<string, unknown>;
  rawBody: Buffer | undefined;
  signature: string | undefined;
};

export type MetaWebhookDeps = {
  appSecret: string;
  verifyToken: string;
  /** Only events for this Page are processed (others are acknowledged and ignored). */
  pageId: string;
  ingest: (leadId: string, pageId: string | null) => Promise<"created" | "duplicate">;
  logger: Logger;
};

export type MetaWebhookResult = { status: number; body: string | Record<string, unknown> };

const q = (v: unknown) => (typeof v === "string" ? v : undefined);

/**
 * GET  → Meta's subscription check: echo hub.challenge if hub.verify_token matches.
 * POST → verify X-Hub-Signature-256, then fetch and save each lead.
 *        Any failure returns 500 so Meta redelivers; saving is idempotent.
 */
export async function handleMetaWebhook(req: MetaWebhookRequest, deps: MetaWebhookDeps): Promise<MetaWebhookResult> {
  const { logger } = deps;

  if (req.method === "GET") {
    const challenge = q(req.query["hub.challenge"]);
    if (q(req.query["hub.mode"]) === "subscribe" && challenge && safeEqual(q(req.query["hub.verify_token"]), deps.verifyToken)) {
      logger.info("meta: webhook subscription verified");
      return { status: 200, body: challenge };
    }
    logger.warn("meta: webhook verification refused");
    return { status: 403, body: { error: "verification failed" } };
  }

  if (req.method !== "POST") return { status: 405, body: { error: "method not allowed" } };

  if (!verifyMetaSignature(req.rawBody, req.signature, deps.appSecret)) {
    logger.warn("meta: bad webhook signature");
    return { status: 401, body: { error: "invalid signature" } };
  }

  let payload: unknown;
  try {
    payload = JSON.parse(req.rawBody!.toString("utf8"));
  } catch {
    return { status: 400, body: { error: "invalid JSON" } };
  }
  const events = parseLeadgenEvents(payload);
  if (!events) return { status: 200, body: { ok: true, ignored: "not a page webhook" } };

  let created = 0;
  let duplicate = 0;
  let failed = 0;
  for (const e of events) {
    if (e.pageId && e.pageId !== deps.pageId) {
      logger.warn("meta: lead for another page ignored", { pageId: e.pageId });
      continue;
    }
    try {
      (await deps.ingest(e.leadgenId, e.pageId ?? deps.pageId)) === "created" ? created++ : duplicate++;
    } catch (err) {
      failed++;
      logger.error("meta: couldn't save lead (Meta will retry)", { leadgenId: e.leadgenId, error: errorMessage(err) });
    }
  }
  if (failed) return { status: 500, body: { error: "some leads could not be saved", created, duplicate, failed } };
  return { status: 200, body: { ok: true, created, duplicate } };
}
