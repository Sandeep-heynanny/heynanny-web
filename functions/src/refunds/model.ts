/**
 * Refund records in the `cashfreeRefunds` collection, from Cashfree's
 * REFUND_STATUS_WEBHOOK / AUTO_REFUND_STATUS_WEBHOOK (sent to the same
 * cashfreeWebhook endpoint once "Refund" is ticked in the Cashfree dashboard),
 * and from the ops dashboard's one-off import. Pure code, unit-tested.
 */
import type { CashfreeEnvironment } from "../payments/model.js";

export const REFUNDS_COLLECTION = "cashfreeRefunds";

/** SUCCESS and CANCELLED are final; PENDING / ONHOLD can still change. */
export type RefundStatus = "SUCCESS" | "PENDING" | "CANCELLED" | "ONHOLD";
const FINAL: RefundStatus[] = ["SUCCESS", "CANCELLED"];

export type RefundRecord = {
  cf_refund_id: string;
  cf_payment_id: string | null;
  refund_id: string | null;
  order_id: string | null;
  refund_amount: number;
  refund_currency: string;
  refund_status: RefundStatus;
  /** MERCHANT_INITIATED, PAYMENT_AUTO_REFUND, AUTO-REFUND… */
  refund_type: string | null;
  refund_note: string | null;
  refund_arn: string | null;
  status_description: string | null;
  /** When the refund was created / processed (ISO, from Cashfree). */
  refund_created_at: string | null;
  refund_processed_at: string | null;
  source: "webhook" | "import";
  environment: CashfreeEnvironment;
};

export type RefundDoc = RefundRecord & { created_at: Date; updated_at: Date };

export const refundDocId = (r: Pick<RefundRecord, "cf_refund_id" | "environment">) =>
  r.environment === "sandbox" ? `sandbox_${r.cf_refund_id}` : r.cf_refund_id;

/** What to do with an incoming refund record given what's stored. A final status is never downgraded. */
export function applyRefund(existing: RefundDoc | null, incoming: RefundRecord, now: Date): { action: "create"; doc: RefundDoc } | { action: "update"; patch: Partial<RefundDoc> } | { action: "noop" } {
  if (!existing) return { action: "create", doc: { ...incoming, created_at: now, updated_at: now } };
  if (FINAL.includes(existing.refund_status) && !FINAL.includes(incoming.refund_status)) return { action: "noop" };
  const patch: Partial<RefundDoc> = {};
  for (const [k, v] of Object.entries(incoming) as [keyof RefundRecord, unknown][]) {
    if (k === "source") continue;
    // Keep known values when the new delivery leaves a field empty.
    if (v !== null && v !== undefined && existing[k] !== v) (patch as Record<string, unknown>)[k] = v;
  }
  if (!Object.keys(patch).length) return { action: "noop" };
  return { action: "update", patch: { ...patch, updated_at: now } };
}
