import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";

import { PAYMENTS_COLLECTION, type PaymentDoc } from "../payments/model.js";
import {
  newCase,
  normalizeIndianPhone,
  pickOpenCase,
  SERVICING_COLLECTION,
  withPayment,
  type CasePayment,
  type LeadMatch,
  type ServicingStage,
} from "./model.js";

export type LinkOutcome = "created" | "attached" | "already_linked" | "no_phone" | "not_eligible";

export interface ServicingStore {
  /** Successful live payments recorded since `since` that haven't been linked to a case yet. */
  listUnlinked(since: Date, limit: number): Promise<string[]>;
  /** Link one payment to a case (attach to the customer's open case, or create one). Atomic. */
  link(paymentId: string, now: Date): Promise<{ outcome: LinkOutcome; caseId: string | null }>;
}

const toDate = (v: unknown) => (v instanceof Timestamp ? v.toDate() : v instanceof Date ? v : new Date(0));

export class FirestoreServicingStore implements ServicingStore {
  constructor(private readonly db: Firestore) {}

  async listUnlinked(since: Date, limit: number): Promise<string[]> {
    // Single-field range (automatic index); the rest is filtered in code.
    const snap = await this.db.collection(PAYMENTS_COLLECTION).where("created_at", ">=", Timestamp.fromDate(since)).orderBy("created_at", "asc").limit(limit).get();
    return snap.docs
      .filter((d) => {
        const p = d.data();
        return p.payment_status === "SUCCESS" && p.environment === "production" && p.servicing_case_id === undefined;
      })
      .map((d) => d.id);
  }

  /** Newest enquiry with this phone (leads store 10 digits). */
  private async findLead(phone: string): Promise<LeadMatch | null> {
    const snap = await this.db.collection("leads").where("phone", "==", phone.slice(3)).get();
    const newest = snap.docs.sort((a, b) => toDate(b.get("createdAt")).getTime() - toDate(a.get("createdAt")).getTime())[0];
    if (!newest) return null;
    const l = newest.data();
    return {
      id: newest.id,
      name: typeof l.name === "string" ? l.name : null,
      careType: typeof l.careType === "string" ? l.careType : null,
      area: typeof l.area === "string" && l.area !== "Not specified" ? l.area : null,
      assignedTo: typeof l.ops?.assignedTo === "string" ? l.ops.assignedTo : null,
    };
  }

  async link(paymentId: string, now: Date): Promise<{ outcome: LinkOutcome; caseId: string | null }> {
    const payRef = this.db.collection(PAYMENTS_COLLECTION).doc(paymentId);
    const first = await payRef.get();
    if (!first.exists) return { outcome: "not_eligible", caseId: null };
    const phone = normalizeIndianPhone((first.data() as PaymentDoc).customer_details?.customer_phone);
    const lead = phone ? await this.findLead(phone) : null;

    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(payRef);
      const p = snap.data() as (PaymentDoc & { servicing_case_id?: string | null }) | undefined;
      if (!p || p.payment_status !== "SUCCESS" || p.environment !== "production") return { outcome: "not_eligible" as const, caseId: null };
      if (p.servicing_case_id !== undefined) return { outcome: "already_linked" as const, caseId: p.servicing_case_id };
      if (!phone) {
        // Ops can add these by hand; don't retry them every sweep.
        tx.update(payRef, { servicing_case_id: null, servicing_note: "no valid phone on payment", servicing_linked_at: now });
        return { outcome: "no_phone" as const, caseId: null };
      }

      const payment: CasePayment = { cfPaymentId: p.cf_payment_id, orderId: p.order_id, amount: p.payment_amount, paidAt: p.payment_time };
      // Transactions must do every read before any write.
      const casesSnap = await tx.get(this.db.collection(SERVICING_COLLECTION).where("customer.phone", "==", phone));
      const leadRef = lead ? this.db.collection("leads").doc(lead.id) : null;
      const leadSnap = leadRef ? await tx.get(leadRef) : null;
      const open = pickOpenCase(
        casesSnap.docs.map((d) => ({ id: d.id, stage: d.get("stage") as ServicingStage, createdAt: toDate(d.get("createdAt")), payments: (d.get("payments") ?? []) as CasePayment[] })),
      );

      if (open) {
        const { payments, added } = withPayment(open.payments, payment);
        if (added) {
          tx.update(this.db.collection(SERVICING_COLLECTION).doc(open.id), {
            payments,
            totalPaid: FieldValue.increment(payment.amount),
            updatedAt: now,
            updatedBy: "system",
          });
        }
        tx.update(payRef, { servicing_case_id: open.id, servicing_linked_at: now });
        if (leadRef && leadSnap?.exists && typeof leadSnap.get("ops.servicingCaseId") !== "string") {
          tx.update(leadRef, { "ops.servicingCaseId": open.id, "ops.servicingAt": now });
        }
        return { outcome: "attached" as const, caseId: open.id };
      }

      const caseRef = this.db.collection(SERVICING_COLLECTION).doc();
      tx.create(
        caseRef,
        newCase({
          phone,
          payment,
          customerName: p.customer_details?.customer_name ?? null,
          customerEmail: p.customer_details?.customer_email ?? null,
          bookingId: p.booking_id,
          lead,
          now,
        }),
      );
      tx.update(payRef, { servicing_case_id: caseRef.id, servicing_linked_at: now });
      // The enquiry has turned into a paying customer, and is now with servicing.
      if (leadRef && leadSnap?.exists) {
        const convert = ["new", "contacted"].includes(leadSnap.get("status"));
        tx.update(leadRef, {
          "ops.servicingCaseId": caseRef.id,
          "ops.servicingAt": now,
          ...(convert ? { status: "converted", "ops.convertedAt": now, "ops.updatedBy": "system (payment)", updatedAt: now } : {}),
        });
      }
      return { outcome: "created" as const, caseId: caseRef.id };
    });
  }
}
