import { matchCashfreeSignature } from "../cashfree/signature.js";
import {
  HANDLED_EVENTS,
  InvalidPayloadError,
  parsePaymentWebhook,
  type CashfreePaymentWebhook,
} from "../cashfree/webhook-payload.js";
import { parseRefundWebhook, REFUND_EVENTS } from "../cashfree/refund-payload.js";
import { errorMessage, type Logger } from "../logger.js";
import { refundDocId } from "../refunds/model.js";
import type { RefundStore } from "../refunds/store.js";
import { paymentDocId, type CashfreeEnvironment } from "./model.js";
import type { PaymentStore } from "./store.js";

export type WebhookRequest = {
  method: string;
  rawBody: Buffer | undefined;
  signature: string | undefined;
  timestamp: string | undefined;
};

export type WebhookDeps = {
  store: PaymentStore;
  /** Where refunds go. If missing, refund webhooks are acknowledged and ignored. */
  refunds?: RefundStore;
  /** Cashfree client secrets. A webhook signed with the sandbox one is recorded as a test payment. */
  productionSecret: string | undefined;
  sandboxSecret: string | undefined;
  now: () => Date;
  logger: Logger;
};

export type WebhookResponse = { status: number; body: Record<string, unknown> };

/**
 * Verify, validate and durably record one Cashfree webhook.
 * Returns 200 only once the payment is stored (or the event is safely ignored),
 * so Cashfree keeps retrying anything that didn't make it into Firestore.
 * Customer details are never logged.
 */
export async function handleCashfreeWebhook(req: WebhookRequest, deps: WebhookDeps): Promise<WebhookResponse> {
  const { logger } = deps;
  if (req.method !== "POST") return { status: 405, body: { error: "Method not allowed" } };

  const matched = matchCashfreeSignature({
    rawBody: req.rawBody,
    timestamp: req.timestamp,
    signature: req.signature,
    secrets: [deps.productionSecret, deps.sandboxSecret],
  });
  if (matched < 0) {
    logger.warn("cashfree webhook rejected: bad signature");
    return { status: 401, body: { error: "Invalid signature" } };
  }
  const environment: CashfreeEnvironment = matched === 0 ? "production" : "sandbox";

  let body: CashfreePaymentWebhook;
  try {
    body = JSON.parse(req.rawBody!.toString("utf8")) as CashfreePaymentWebhook;
  } catch {
    logger.warn("cashfree webhook rejected: body is not JSON");
    return { status: 400, body: { error: "Invalid JSON" } };
  }

  const type = body?.type ?? "";

  if ((REFUND_EVENTS as readonly string[]).includes(type) && deps.refunds) {
    let refund;
    try {
      refund = parseRefundWebhook(body as { type?: string; data?: Record<string, unknown> }, environment);
    } catch (err) {
      if (err instanceof InvalidPayloadError) {
        logger.warn("cashfree refund webhook rejected: invalid payload", { type, reason: err.message });
        return { status: 400, body: { error: "Invalid payload" } };
      }
      throw err;
    }
    const ids = { refundDocId: refundDocId(refund), orderId: refund.order_id, type, environment };
    try {
      const outcome = await deps.refunds.apply(refund, deps.now());
      logger.info("cashfree refund recorded", { ...ids, outcome, status: refund.refund_status });
      return { status: 200, body: { ok: true, outcome } };
    } catch (err) {
      logger.error("cashfree webhook: could not store refund", { ...ids, error: errorMessage(err) });
      return { status: 500, body: { error: "Could not store refund" } };
    }
  }

  if (!HANDLED_EVENTS[type]) {
    // e.g. PAYMENT_CHARGES_WEBHOOK, settlements: acknowledge so Cashfree stops retrying.
    logger.info("cashfree webhook ignored", { type, environment });
    return { status: 200, body: { ok: true, ignored: type || "unknown" } };
  }

  let event;
  try {
    event = parsePaymentWebhook(body, environment);
  } catch (err) {
    if (err instanceof InvalidPayloadError) {
      logger.warn("cashfree webhook rejected: invalid payload", { type, reason: err.message });
      return { status: 400, body: { error: "Invalid payload" } };
    }
    throw err;
  }

  const ids = { paymentDocId: paymentDocId(event), orderId: event.order_id, type, environment };
  try {
    const outcome = await deps.store.applyEvent(event, deps.now());
    logger.info("cashfree webhook recorded", { ...ids, outcome, status: event.payment_status });
    return { status: 200, body: { ok: true, outcome } };
  } catch (err) {
    logger.error("cashfree webhook: could not store payment", { ...ids, error: errorMessage(err) });
    return { status: 500, body: { error: "Could not store payment" } };
  }
}
