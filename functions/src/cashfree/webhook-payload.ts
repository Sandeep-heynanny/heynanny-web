import type { CashfreeEnvironment, PaymentEvent, PaymentStatus } from "../payments/model.js";

/**
 * Cashfree payment webhook payload (version 2025-01-01). Only the fields we use.
 * https://www.cashfree.com/docs/api-reference/payments/latest/payments/webhooks
 */
export type CashfreePaymentWebhook = {
  type?: string;
  event_time?: string;
  data?: {
    order?: {
      order_id?: string;
      order_amount?: number | string;
      order_currency?: string;
      order_tags?: Record<string, unknown> | null;
    };
    payment?: {
      cf_payment_id?: string | number;
      payment_status?: string;
      payment_amount?: number | string;
      payment_currency?: string;
      payment_time?: string;
      payment_group?: string;
      payment_method?: Record<string, unknown> | null;
    };
    customer_details?: {
      customer_id?: string | null;
      customer_name?: string | null;
      customer_email?: string | null;
      customer_phone?: string | null;
    } | null;
    error_details?: { error_reason?: string | null; error_description?: string | null } | null;
  };
};

/** Webhook types this endpoint records, and the payment_status each must carry. */
export const HANDLED_EVENTS: Record<string, PaymentStatus> = {
  PAYMENT_SUCCESS_WEBHOOK: "SUCCESS",
  PAYMENT_FAILED_WEBHOOK: "FAILED",
  PAYMENT_USER_DROPPED_WEBHOOK: "USER_DROPPED",
};

export class InvalidPayloadError extends Error {}

/** Same rule as the website (src/lib/server/cashfree.ts): order IDs are HN-<bookingId>-<attempt>. */
const ORDER_ID_RE = /^HN-([A-Za-z0-9]{10,40})-[a-z0-9]+$/;
const BOOKING_ID_RE = /^[A-Za-z0-9]{10,40}$/;
/** Safe as a Firestore document ID. */
const PAYMENT_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

export function bookingIdFor(orderId: string, tags: Record<string, unknown> | null | undefined): string | null {
  const tagged = tags?.bookingId;
  if (typeof tagged === "string" && BOOKING_ID_RE.test(tagged)) return tagged;
  return ORDER_ID_RE.exec(orderId)?.[1] ?? null;
}

function text(value: unknown, max = 200): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s ? s.slice(0, max) : null;
}

function amount(value: unknown): number | null {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}

function paymentMethod(payment: NonNullable<NonNullable<CashfreePaymentWebhook["data"]>["payment"]>): string | null {
  const group = text(payment.payment_group, 40);
  if (group) return group;
  const keys = payment.payment_method ? Object.keys(payment.payment_method) : [];
  return keys[0] ? keys[0].slice(0, 40) : null;
}

/**
 * Turn a verified payload into a PaymentEvent, or throw InvalidPayloadError.
 * Missing customer details or booking ID are allowed (manual payment links have no booking).
 */
export function parsePaymentWebhook(body: CashfreePaymentWebhook, environment: CashfreeEnvironment): PaymentEvent {
  const type = body.type ?? "";
  const expectedStatus = HANDLED_EVENTS[type];
  if (!expectedStatus) throw new InvalidPayloadError(`unsupported event type ${type || "(none)"}`);

  const order = body.data?.order;
  const payment = body.data?.payment;
  if (!order || !payment) throw new InvalidPayloadError("missing data.order or data.payment");

  const cfPaymentId = text(payment.cf_payment_id, 64);
  if (!cfPaymentId || !PAYMENT_ID_RE.test(cfPaymentId)) throw new InvalidPayloadError("missing or invalid cf_payment_id");

  const orderId = text(order.order_id, 100);
  if (!orderId) throw new InvalidPayloadError("missing order_id");

  const status = text(payment.payment_status, 20);
  if (status !== expectedStatus) throw new InvalidPayloadError(`payment_status ${status} does not match ${type}`);

  const paid = amount(payment.payment_amount ?? order.order_amount);
  if (paid === null) throw new InvalidPayloadError("missing or invalid payment_amount");

  const currency = text(payment.payment_currency ?? order.order_currency, 3)?.toUpperCase() ?? null;
  if (!currency || !/^[A-Z]{3}$/.test(currency)) throw new InvalidPayloadError("missing or invalid currency");

  const customer = body.data?.customer_details ?? null;
  return {
    cf_payment_id: cfPaymentId,
    order_id: orderId,
    payment_amount: paid,
    payment_currency: currency,
    payment_status: expectedStatus,
    payment_time: text(payment.payment_time, 40),
    payment_method: paymentMethod(payment),
    customer_details: {
      customer_id: text(customer?.customer_id, 100),
      customer_name: text(customer?.customer_name, 120),
      customer_email: text(customer?.customer_email, 120),
      customer_phone: text(customer?.customer_phone, 20),
    },
    booking_id: bookingIdFor(orderId, order.order_tags),
    failure_reason: expectedStatus === "SUCCESS" ? null : text(body.data?.error_details?.error_reason, 200),
    event_type: type,
    event_time: text(body.event_time, 40),
    environment,
  };
}
