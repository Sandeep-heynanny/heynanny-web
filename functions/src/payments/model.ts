/**
 * Payment records in the `cashfreePayments` collection, and the pure rules
 * for applying webhook events and claiming records for Google Sheets sync.
 * Everything here is free of Firebase so it can be unit-tested directly.
 */

export const PAYMENTS_COLLECTION = "cashfreePayments";

export type PaymentStatus = "SUCCESS" | "FAILED" | "USER_DROPPED";
export type CashfreeEnvironment = "production" | "sandbox";

/**
 * PENDING       waiting for the first sync attempt
 * SYNCING       claimed by a worker (lease in sheet_lease_until)
 * SYNCED        Google Sheets confirmed the row
 * RETRY         last attempt failed; retried after sheet_next_attempt_at
 * FAILED        gave up after MAX_SYNC_ATTEMPTS; needs a look (reset to PENDING to retry)
 * NOT_REQUIRED  failed / dropped payments are recorded but not sent to the sheet
 */
export type SheetSyncStatus = "PENDING" | "SYNCING" | "SYNCED" | "RETRY" | "FAILED" | "NOT_REQUIRED";

export type CustomerDetails = {
  customer_id: string | null;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
};

/** What a verified webhook tells us about one payment attempt. */
export type PaymentEvent = {
  cf_payment_id: string;
  order_id: string;
  payment_amount: number;
  payment_currency: string;
  payment_status: PaymentStatus;
  /** ISO 8601 from Cashfree, e.g. 2026-11-10T18:25:00+05:30 */
  payment_time: string | null;
  /** payment_group, e.g. "upi", "credit_card", "net_banking" */
  payment_method: string | null;
  customer_details: CustomerDetails;
  booking_id: string | null;
  failure_reason: string | null;
  event_type: string;
  event_time: string | null;
  environment: CashfreeEnvironment;
};

export type PaymentDoc = PaymentEvent & {
  sheet_sync_status: SheetSyncStatus;
  sheet_sync_attempts: number;
  sheet_sync_error: string | null;
  sheet_next_attempt_at: Date | null;
  sheet_lease_id: string | null;
  sheet_lease_until: Date | null;
  sheet_row_range: string | null;
  sheet_synced_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

export const MAX_SYNC_ATTEMPTS = 10;
export const SYNC_LEASE_MS = 5 * 60 * 1000;

/** Firestore document ID: Cashfree's payment ID (sandbox IDs are prefixed so they can't clash with live ones). */
export function paymentDocId(event: Pick<PaymentEvent, "cf_payment_id" | "environment">): string {
  return event.environment === "sandbox" ? `sandbox_${event.cf_payment_id}` : event.cf_payment_id;
}

export type ApplyResult =
  | { action: "create"; doc: PaymentDoc }
  | { action: "update"; patch: Partial<PaymentDoc> }
  | { action: "noop" };

/**
 * Decide what a webhook event does to the stored record.
 * - New payment ID: create it (success -> queued for the sheet).
 * - Already SUCCESS: nothing (duplicate delivery, or a late failure event).
 * - Was FAILED/USER_DROPPED and now SUCCESS: upgrade it and queue it.
 * - Failure after failure: only record a changed status.
 */
export function applyPaymentEvent(existing: PaymentDoc | null, event: PaymentEvent, now: Date): ApplyResult {
  if (!existing) {
    const success = event.payment_status === "SUCCESS";
    return {
      action: "create",
      doc: {
        ...event,
        sheet_sync_status: success ? "PENDING" : "NOT_REQUIRED",
        sheet_sync_attempts: 0,
        sheet_sync_error: null,
        sheet_next_attempt_at: null,
        sheet_lease_id: null,
        sheet_lease_until: null,
        sheet_row_range: null,
        sheet_synced_at: null,
        created_at: now,
        updated_at: now,
      },
    };
  }

  if (existing.payment_status === "SUCCESS") return { action: "noop" };

  if (event.payment_status === "SUCCESS") {
    return {
      action: "update",
      patch: {
        ...event,
        sheet_sync_status: "PENDING",
        sheet_sync_attempts: 0,
        sheet_sync_error: null,
        sheet_next_attempt_at: null,
        sheet_lease_id: null,
        sheet_lease_until: null,
        updated_at: now,
      },
    };
  }

  if (existing.payment_status !== event.payment_status) {
    return {
      action: "update",
      patch: {
        payment_status: event.payment_status,
        failure_reason: event.failure_reason,
        event_type: event.event_type,
        event_time: event.event_time,
        updated_at: now,
      },
    };
  }
  return { action: "noop" };
}

/** Whether a worker may take this record now. */
export function canClaim(doc: Pick<PaymentDoc, "sheet_sync_status" | "sheet_next_attempt_at" | "sheet_lease_until">, now: Date): boolean {
  switch (doc.sheet_sync_status) {
    case "PENDING":
      return true;
    case "RETRY":
      return !doc.sheet_next_attempt_at || doc.sheet_next_attempt_at.getTime() <= now.getTime();
    case "SYNCING":
      // The worker that held it crashed or timed out.
      return !doc.sheet_lease_until || doc.sheet_lease_until.getTime() <= now.getTime();
    default:
      return false;
  }
}

/** Patch applied when a worker claims a record. */
export function claimPatch(doc: PaymentDoc, now: Date, leaseId: string, leaseMs = SYNC_LEASE_MS): Partial<PaymentDoc> {
  return {
    sheet_sync_status: "SYNCING",
    sheet_sync_attempts: (doc.sheet_sync_attempts ?? 0) + 1,
    sheet_lease_id: leaseId,
    sheet_lease_until: new Date(now.getTime() + leaseMs),
    updated_at: now,
  };
}

/** Minutes to wait after the Nth failed attempt: 1, 2, 4, 8, 16, 32, 60, 60 ... */
export function retryDelayMs(attempt: number): number {
  const minutes = Math.min(60, 2 ** Math.max(0, attempt - 1));
  return minutes * 60 * 1000;
}

export function syncedPatch(now: Date, rowRange: string | null): Partial<PaymentDoc> {
  return {
    sheet_sync_status: "SYNCED",
    sheet_row_range: rowRange,
    sheet_synced_at: now,
    sheet_sync_error: null,
    sheet_next_attempt_at: null,
    sheet_lease_id: null,
    sheet_lease_until: null,
    updated_at: now,
  };
}

export function failedAttemptPatch(attempts: number, error: string, now: Date, maxAttempts = MAX_SYNC_ATTEMPTS): Partial<PaymentDoc> {
  const giveUp = attempts >= maxAttempts;
  return {
    sheet_sync_status: giveUp ? "FAILED" : "RETRY",
    sheet_sync_error: error.slice(0, 500),
    sheet_next_attempt_at: giveUp ? null : new Date(now.getTime() + retryDelayMs(attempts)),
    sheet_lease_id: null,
    sheet_lease_until: null,
    updated_at: now,
  };
}
