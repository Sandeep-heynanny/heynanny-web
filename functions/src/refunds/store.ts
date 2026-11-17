import { Timestamp, type Firestore } from "firebase-admin/firestore";

import { applyRefund, refundDocId, REFUNDS_COLLECTION, type RefundDoc, type RefundRecord } from "./model.js";

export type RefundOutcome = "created" | "updated" | "duplicate";

export interface RefundStore {
  /** Record a refund under its Cashfree refund ID (atomic; see applyRefund). */
  apply(record: RefundRecord, now: Date): Promise<RefundOutcome>;
}

export class FirestoreRefundStore implements RefundStore {
  constructor(private readonly db: Firestore) {}

  async apply(record: RefundRecord, now: Date): Promise<RefundOutcome> {
    const ref = this.db.collection(REFUNDS_COLLECTION).doc(refundDocId(record));
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      let existing: RefundDoc | null = null;
      if (snap.exists) {
        const data = snap.data() as Record<string, unknown>;
        for (const k of ["created_at", "updated_at"]) if (data[k] instanceof Timestamp) data[k] = (data[k] as Timestamp).toDate();
        existing = data as RefundDoc;
      }
      const result = applyRefund(existing, record, now);
      if (result.action === "create") {
        tx.create(ref, result.doc);
        return "created";
      }
      if (result.action === "update") {
        tx.update(ref, result.patch);
        return "updated";
      }
      return "duplicate";
    });
  }
}
