import { computeCashfreeSignature } from "../src/cashfree/signature.js";
import { applyPaymentEvent, canClaim, claimPatch, paymentDocId, type PaymentDoc, type PaymentEvent } from "../src/payments/model.js";
import type { ApplyOutcome, PaymentStore } from "../src/payments/store.js";
import type { SheetRow } from "../src/sheets/row.js";
import type { PaymentSheet } from "../src/sheets/sheets-service.js";

export const PROD_SECRET = "cfsk_ma_prod_test_secret";
export const SANDBOX_SECRET = "cfsk_ma_test_sandbox_secret";

/** Let other pending promises run, so concurrent calls genuinely interleave. */
const tick = () => new Promise<void>((r) => setImmediate(r));

/**
 * In-memory PaymentStore with the same transactional guarantees as Firestore:
 * each operation on a document runs under a per-document lock, with a yield
 * between read and write so concurrency bugs would show up.
 */
export class MemoryPaymentStore implements PaymentStore {
  docs = new Map<string, PaymentDoc>();
  failWrites = false;
  private locks = new Map<string, Promise<unknown>>();

  private async withLock<T>(id: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(id) ?? Promise.resolve();
    const run = prev.then(fn, fn);
    this.locks.set(id, run.catch(() => undefined));
    return run;
  }

  async applyEvent(event: PaymentEvent, now: Date): Promise<ApplyOutcome> {
    const id = paymentDocId(event);
    return this.withLock(id, async () => {
      const existing = this.docs.get(id) ?? null;
      await tick();
      if (this.failWrites) throw new Error("firestore unavailable");
      const result = applyPaymentEvent(existing ? structuredClone(existing) : null, event, now);
      if (result.action === "create") {
        if (this.docs.has(id)) throw new Error("ALREADY_EXISTS");
        this.docs.set(id, structuredClone(result.doc));
        return "created";
      }
      if (result.action === "update") {
        this.docs.set(id, { ...existing!, ...structuredClone(result.patch) });
        return "updated";
      }
      return "duplicate";
    });
  }

  async claim(id: string, now: Date, leaseId: string): Promise<PaymentDoc | null> {
    return this.withLock(id, async () => {
      const doc = this.docs.get(id);
      await tick();
      if (!doc || !canClaim(doc, now)) return null;
      const next = { ...doc, ...claimPatch(doc, now, leaseId) } as PaymentDoc;
      this.docs.set(id, next);
      return structuredClone(next);
    });
  }

  async finish(id: string, leaseId: string, patch: Partial<PaymentDoc>): Promise<boolean> {
    return this.withLock(id, async () => {
      const doc = this.docs.get(id);
      await tick();
      if (!doc || doc.sheet_lease_id !== leaseId) return false;
      this.docs.set(id, { ...doc, ...structuredClone(patch) });
      return true;
    });
  }

  async listDue(now: Date, limit: number): Promise<string[]> {
    return [...this.docs.entries()]
      .filter(([, d]) => ["PENDING", "RETRY", "SYNCING"].includes(d.sheet_sync_status) && canClaim(d, now))
      .slice(0, limit)
      .map(([id]) => id);
  }
}

/** Fake spreadsheet: rows per tab, with switchable failures. */
export class FakeSheet implements PaymentSheet {
  tabs = new Map<string, SheetRow[]>();
  appendCalls = 0;
  /** Fail the next N calls (find or append). */
  failNext = 0;
  /** Append the row, then throw (as if the response was lost). */
  loseNextAppendResponse = false;

  rows(tab = "Payments") {
    return this.tabs.get(tab) ?? [];
  }

  private maybeFail() {
    if (this.failNext > 0) {
      this.failNext--;
      throw new Error("Sheets API 503: backend error");
    }
  }

  async findPaymentRow(tab: string, paymentId: string) {
    await tick();
    this.maybeFail();
    const index = this.rows(tab).findIndex((r) => String(r[0]) === paymentId);
    return index < 0 ? null : `'${tab}'!A${index + 2}:K${index + 2}`;
  }

  async appendPaymentRow(tab: string, row: SheetRow) {
    this.appendCalls++;
    await tick();
    this.maybeFail();
    const rows = this.rows(tab);
    rows.push(row);
    this.tabs.set(tab, rows);
    if (this.loseNextAppendResponse) {
      this.loseNextAppendResponse = false;
      throw new Error("socket hang up");
    }
    return `'${tab}'!A${rows.length + 1}:K${rows.length + 1}`;
  }
}

export function successPayload(overrides: {
  paymentId?: string | number;
  orderId?: string;
  amount?: number;
  bookingTag?: string;
  customer?: Record<string, unknown> | null;
} = {}) {
  return {
    data: {
      order: {
        order_id: overrides.orderId ?? "HN-abcDEF1234567890xyz-mhq3k2",
        order_amount: overrides.amount ?? 9439.82,
        order_currency: "INR",
        order_tags: overrides.bookingTag ? { bookingId: overrides.bookingTag, plan: "together" } : null,
      },
      payment: {
        cf_payment_id: overrides.paymentId ?? "5114915279766",
        payment_status: "SUCCESS",
        payment_amount: overrides.amount ?? 9439.82,
        payment_currency: "INR",
        payment_message: "Transaction Successful",
        payment_time: "2026-11-10T18:25:07+05:30",
        bank_reference: "1234567890",
        payment_method: { upi: { channel: "collect", upi_id: "someone@okaxis" } },
        payment_group: "upi",
      },
      customer_details:
        overrides.customer === undefined
          ? {
              customer_name: "Priya Sharma",
              customer_id: "uid_123",
              customer_email: "priya@example.com",
              customer_phone: "9876543210",
            }
          : overrides.customer,
      payment_gateway_details: { gateway_name: "CASHFREE" },
    },
    event_time: "2026-11-10T18:25:09+05:30",
    type: "PAYMENT_SUCCESS_WEBHOOK",
  };
}

export function failedPayload(paymentId = "5114915279766") {
  const p = successPayload({ paymentId });
  return {
    ...p,
    type: "PAYMENT_FAILED_WEBHOOK",
    data: {
      ...p.data,
      payment: { ...p.data.payment, payment_status: "FAILED", payment_message: "Insufficient funds" },
      error_details: { error_code: "TRANSACTION_DECLINED", error_reason: "insufficient_funds" },
    },
  };
}

/** A signed webhook request, as Cashfree would send it. */
export function signedRequest(payload: unknown, secret = PROD_SECRET, timestamp = "1762779309000") {
  const raw = Buffer.from(typeof payload === "string" ? payload : JSON.stringify(payload));
  return {
    method: "POST",
    rawBody: raw,
    timestamp,
    signature: computeCashfreeSignature(raw, timestamp, secret),
  };
}
