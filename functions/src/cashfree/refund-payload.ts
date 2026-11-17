import type { CashfreeEnvironment } from "../payments/model.js";
import type { RefundRecord, RefundStatus } from "../refunds/model.js";
import { InvalidPayloadError } from "./webhook-payload.js";

export const REFUND_EVENTS = ["REFUND_STATUS_WEBHOOK", "AUTO_REFUND_STATUS_WEBHOOK"] as const;

const STATUSES: RefundStatus[] = ["SUCCESS", "PENDING", "CANCELLED", "ONHOLD"];
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

function text(value: unknown, max = 200): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s ? s.slice(0, max) : null;
}

function amount(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

/**
 * Normalise a Cashfree refund object (from a webhook's data.refund / data.auto_refund,
 * or from GET /orders/{order_id}/refunds) into a RefundRecord, or throw InvalidPayloadError.
 */
export function parseRefund(raw: unknown, environment: CashfreeEnvironment, source: RefundRecord["source"], fallbackType: string | null = null): RefundRecord {
  if (!raw || typeof raw !== "object") throw new InvalidPayloadError("missing refund object");
  const r = raw as Record<string, unknown>;

  const cfRefundId = text(r.cf_refund_id, 64);
  if (!cfRefundId || !ID_RE.test(cfRefundId)) throw new InvalidPayloadError("missing or invalid cf_refund_id");

  const value = amount(r.refund_amount ?? r.amount);
  if (value === null) throw new InvalidPayloadError("missing or invalid refund_amount");

  const rawStatus = (text(r.refund_status ?? r.status, 20) ?? "").toUpperCase();
  const status = STATUSES.find((s) => s === rawStatus);
  if (!status) throw new InvalidPayloadError(`unknown refund_status ${rawStatus || "(none)"}`);

  const currency = (text(r.refund_currency ?? r.currency, 3) ?? "INR").toUpperCase();

  return {
    cf_refund_id: cfRefundId,
    cf_payment_id: text(r.cf_payment_id, 64),
    refund_id: text(r.refund_id, 100),
    order_id: text(r.order_id, 100),
    refund_amount: value,
    refund_currency: /^[A-Z]{3}$/.test(currency) ? currency : "INR",
    refund_status: status,
    refund_type: text(r.refund_type ?? r.event, 40) ?? fallbackType,
    refund_note: text(r.refund_note, 200),
    refund_arn: text(r.refund_arn ?? r.bank_reference, 64),
    status_description: text(r.status_description ?? r.reason, 200),
    refund_created_at: text(r.created_at ?? r.refund_time ?? r.initiated_at, 40),
    refund_processed_at: text(r.processed_at ?? r.refund_processed_at, 40),
    source,
    environment,
  };
}

/** A verified REFUND_STATUS_WEBHOOK / AUTO_REFUND_STATUS_WEBHOOK body → RefundRecord. */
export function parseRefundWebhook(body: { type?: string; data?: Record<string, unknown> }, environment: CashfreeEnvironment): RefundRecord {
  const type = body.type ?? "";
  const raw = type === "AUTO_REFUND_STATUS_WEBHOOK" ? body.data?.auto_refund : body.data?.refund;
  return parseRefund(raw, environment, "webhook", type === "AUTO_REFUND_STATUS_WEBHOOK" ? "AUTO_REFUND" : null);
}
