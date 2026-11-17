import { randomUUID } from "node:crypto";

import { errorMessage, type Logger } from "../logger.js";
import { MAX_SYNC_ATTEMPTS, failedAttemptPatch, syncedPatch, type PaymentDoc } from "../payments/model.js";
import type { PaymentStore } from "../payments/store.js";
import { toSheetRow } from "../sheets/row.js";
import type { PaymentSheet } from "../sheets/sheets-service.js";

export type SyncDeps = {
  store: PaymentStore;
  sheet: PaymentSheet;
  /** Tab for a record, e.g. "Payments" or "Test Payments" for sandbox. */
  tabFor: (doc: PaymentDoc) => string;
  now: () => Date;
  logger: Logger;
  newLeaseId?: () => string;
  maxAttempts?: number;
};

export type SyncOutcome = "synced" | "already_in_sheet" | "skipped" | "retry" | "failed";

/**
 * Copy one successful payment to Google Sheets, exactly once.
 *
 * Firestore and Sheets share no transaction, so duplicates are prevented by:
 * 1. A lease: claim() atomically moves the record to SYNCING for one worker only.
 * 2. Look before append: if the payment ID is already in column A (an earlier
 *    attempt appended but crashed before saving SYNCED), mark it SYNCED instead.
 * 3. SYNCED is written only after Google confirms the append.
 * The remaining gap (a worker stalls past its 5-minute lease mid-append while
 * another takes over) is far longer than the 20 s request timeouts allow.
 */
export async function syncPaymentToSheet(id: string, deps: SyncDeps): Promise<SyncOutcome> {
  const { store, sheet, logger } = deps;
  const leaseId = (deps.newLeaseId ?? randomUUID)();
  const doc = await store.claim(id, deps.now(), leaseId);
  if (!doc) return "skipped";

  const tab = deps.tabFor(doc);
  try {
    const existing = await sheet.findPaymentRow(tab, doc.cf_payment_id);
    if (existing) {
      await store.finish(id, leaseId, syncedPatch(deps.now(), existing));
      logger.info("payment already in sheet; marked synced", { paymentDocId: id, range: existing });
      return "already_in_sheet";
    }
    const range = await sheet.appendPaymentRow(tab, toSheetRow(doc));
    const saved = await store.finish(id, leaseId, syncedPatch(deps.now(), range));
    // If the lease was lost, the next attempt will find the row and mark it synced.
    logger.info("payment synced to sheet", { paymentDocId: id, range, saved });
    return "synced";
  } catch (err) {
    const message = errorMessage(err);
    const patch = failedAttemptPatch(doc.sheet_sync_attempts, message, deps.now(), deps.maxAttempts ?? MAX_SYNC_ATTEMPTS);
    try {
      await store.finish(id, leaseId, patch);
    } catch (finishErr) {
      // The lease will expire and the record will be picked up again.
      logger.error("could not save sync failure", { paymentDocId: id, error: errorMessage(finishErr) });
    }
    const giveUp = patch.sheet_sync_status === "FAILED";
    (giveUp ? logger.error : logger.warn)("sheet sync failed", {
      paymentDocId: id,
      attempt: doc.sheet_sync_attempts,
      giveUp,
      error: message,
    });
    return giveUp ? "failed" : "retry";
  }
}

/** Retry everything that is due. Records are processed one at a time to stay well under Sheets quotas. */
export async function syncDuePayments(deps: SyncDeps, limit = 50): Promise<Record<SyncOutcome, number>> {
  const counts: Record<SyncOutcome, number> = { synced: 0, already_in_sheet: 0, skipped: 0, retry: 0, failed: 0 };
  const ids = await deps.store.listDue(deps.now(), limit);
  for (const id of ids) {
    try {
      counts[await syncPaymentToSheet(id, deps)]++;
    } catch (err) {
      // claim() itself failed (Firestore error): leave it for the next run.
      deps.logger.error("sync sweep: could not process record", { paymentDocId: id, error: errorMessage(err) });
    }
  }
  return counts;
}
