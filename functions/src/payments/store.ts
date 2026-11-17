import type { PaymentDoc, PaymentEvent } from "./model.js";

export type ApplyOutcome = "created" | "updated" | "duplicate";

/**
 * Durable storage for payment records. Every method is atomic (a Firestore
 * transaction in production), which is what makes concurrent or repeated
 * webhook deliveries and concurrent sync workers safe.
 */
export interface PaymentStore {
  /** Record a webhook event under its payment ID (see applyPaymentEvent). */
  applyEvent(event: PaymentEvent, now: Date): Promise<ApplyOutcome>;
  /** Take the record for syncing if it is due and not held by another worker. */
  claim(id: string, now: Date, leaseId: string): Promise<PaymentDoc | null>;
  /** Write the result of a sync attempt, only if this worker still holds the lease. */
  finish(id: string, leaseId: string, patch: Partial<PaymentDoc>): Promise<boolean>;
  /** IDs of records that may be due for a sync attempt. */
  listDue(now: Date, limit: number): Promise<string[]>;
}
