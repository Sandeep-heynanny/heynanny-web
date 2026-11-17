import { Timestamp, type Firestore } from "firebase-admin/firestore";

import {
  PAYMENTS_COLLECTION,
  applyPaymentEvent,
  canClaim,
  claimPatch,
  paymentDocId,
  type PaymentDoc,
  type PaymentEvent,
} from "./model.js";
import type { ApplyOutcome, PaymentStore } from "./store.js";

const DATE_FIELDS = ["sheet_next_attempt_at", "sheet_lease_until", "sheet_synced_at", "created_at", "updated_at"] as const;

function fromFirestore(data: FirebaseFirestore.DocumentData): PaymentDoc {
  const doc = { ...data } as Record<string, unknown>;
  for (const field of DATE_FIELDS) {
    const value = doc[field];
    if (value instanceof Timestamp) doc[field] = value.toDate();
  }
  return doc as PaymentDoc;
}

/** Firestore-backed PaymentStore. Dates are stored as Firestore Timestamps. */
export class FirestorePaymentStore implements PaymentStore {
  constructor(private readonly db: Firestore) {}

  private ref(id: string) {
    return this.db.collection(PAYMENTS_COLLECTION).doc(id);
  }

  async applyEvent(event: PaymentEvent, now: Date): Promise<ApplyOutcome> {
    const ref = this.ref(paymentDocId(event));
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const result = applyPaymentEvent(snap.exists ? fromFirestore(snap.data()!) : null, event, now);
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

  async claim(id: string, now: Date, leaseId: string): Promise<PaymentDoc | null> {
    const ref = this.ref(id);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return null;
      const doc = fromFirestore(snap.data()!);
      if (!canClaim(doc, now)) return null;
      const patch = claimPatch(doc, now, leaseId);
      tx.update(ref, patch);
      return { ...doc, ...patch } as PaymentDoc;
    });
  }

  async finish(id: string, leaseId: string, patch: Partial<PaymentDoc>): Promise<boolean> {
    const ref = this.ref(id);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.get("sheet_lease_id") !== leaseId) return false;
      tx.update(ref, patch);
      return true;
    });
  }

  async listDue(now: Date, limit: number): Promise<string[]> {
    // Single-field filter only, so no composite index is needed; due-ness is checked in code.
    const snap = await this.db
      .collection(PAYMENTS_COLLECTION)
      .where("sheet_sync_status", "in", ["PENDING", "RETRY", "SYNCING"])
      .limit(limit)
      .get();
    return snap.docs.filter((d) => canClaim(fromFirestore(d.data()), now)).map((d) => d.id);
  }
}
