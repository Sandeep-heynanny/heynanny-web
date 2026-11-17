import { describe, expect, it } from "vitest";

import { parseRefund } from "../src/cashfree/refund-payload.js";
import { silentLogger } from "../src/logger.js";
import { handleCashfreeWebhook, type WebhookDeps } from "../src/payments/webhook-handler.js";
import { applyRefund, refundDocId, type RefundDoc, type RefundRecord } from "../src/refunds/model.js";
import type { RefundOutcome, RefundStore } from "../src/refunds/store.js";
import { MemoryPaymentStore, PROD_SECRET, SANDBOX_SECRET, signedRequest } from "./helpers.js";

class MemoryRefundStore implements RefundStore {
  docs = new Map<string, RefundDoc>();
  async apply(record: RefundRecord, now: Date): Promise<RefundOutcome> {
    const id = refundDocId(record);
    const r = applyRefund(this.docs.get(id) ?? null, record, now);
    if (r.action === "create") this.docs.set(id, r.doc);
    else if (r.action === "update") this.docs.set(id, { ...this.docs.get(id)!, ...r.patch });
    return r.action === "create" ? "created" : r.action === "update" ? "updated" : "duplicate";
  }
}

const NOW = new Date("2026-11-17T07:00:00Z");

const refundPayload = (status = "SUCCESS", id = 11325632) => ({
  data: {
    refund: {
      cf_refund_id: id,
      cf_payment_id: 789727431,
      refund_id: "refund_HN-abc",
      order_id: "HN-abcdefghij12-1",
      refund_amount: 2500.5,
      refund_currency: "INR",
      refund_note: "Customer cancelled",
      refund_status: status,
      refund_arn: "205907014017",
      refund_type: "MERCHANT_INITIATED",
      status_description: "Refund processed successfully",
      created_at: "2026-11-16T12:54:25+05:30",
      processed_at: "2026-11-17T10:04:28+05:30",
    },
  },
  event_time: "2026-11-17T10:04:28+05:30",
  type: "REFUND_STATUS_WEBHOOK",
});

function deps(refunds = new MemoryRefundStore()): WebhookDeps & { refunds: MemoryRefundStore; store: MemoryPaymentStore } {
  return { store: new MemoryPaymentStore(), refunds, productionSecret: PROD_SECRET, sandboxSecret: SANDBOX_SECRET, now: () => NOW, logger: silentLogger };
}

describe("refund webhooks", () => {
  it("stores a signed refund webhook in cashfreeRefunds", async () => {
    const d = deps();
    const res = await handleCashfreeWebhook(signedRequest(refundPayload()), d);
    expect(res).toEqual({ status: 200, body: { ok: true, outcome: "created" } });
    expect(d.refunds.docs.get("11325632")).toMatchObject({
      cf_refund_id: "11325632",
      cf_payment_id: "789727431",
      order_id: "HN-abcdefghij12-1",
      refund_amount: 2500.5,
      refund_status: "SUCCESS",
      refund_created_at: "2026-11-16T12:54:25+05:30",
      source: "webhook",
      environment: "production",
    });
    expect(d.store.docs.size).toBe(0);
  });

  it("is idempotent and never downgrades a final status", async () => {
    const d = deps();
    await handleCashfreeWebhook(signedRequest(refundPayload("SUCCESS")), d);
    expect((await handleCashfreeWebhook(signedRequest(refundPayload("SUCCESS")), d)).body.outcome).toBe("duplicate");
    expect((await handleCashfreeWebhook(signedRequest(refundPayload("PENDING")), d)).body.outcome).toBe("duplicate");
    expect(d.refunds.docs.get("11325632")!.refund_status).toBe("SUCCESS");
  });

  it("upgrades a pending refund when it completes", async () => {
    const d = deps();
    await handleCashfreeWebhook(signedRequest(refundPayload("PENDING")), d);
    expect((await handleCashfreeWebhook(signedRequest(refundPayload("SUCCESS")), d)).body.outcome).toBe("updated");
    expect(d.refunds.docs.get("11325632")!.refund_status).toBe("SUCCESS");
  });

  it("keeps sandbox refunds separate and rejects bad signatures", async () => {
    const d = deps();
    await handleCashfreeWebhook(signedRequest(refundPayload(), SANDBOX_SECRET), d);
    expect(d.refunds.docs.has("sandbox_11325632")).toBe(true);
    const bad = await handleCashfreeWebhook(signedRequest(refundPayload(), "wrong"), d);
    expect(bad.status).toBe(401);
  });

  it("handles auto-refund webhooks", async () => {
    const d = deps();
    const res = await handleCashfreeWebhook(
      signedRequest({
        data: { auto_refund: { event: "AUTO-REFUND", cf_refund_id: 1243460973, cf_payment_id: "2148333968", refund_amount: 1999, refund_status: "SUCCESS", refund_time: "2026-11-17T10:00:00+05:30" } },
        event_time: "2026-11-17T10:00:00+05:30",
        type: "AUTO_REFUND_STATUS_WEBHOOK",
      }),
      d,
    );
    expect(res.status).toBe(200);
    expect(d.refunds.docs.get("1243460973")).toMatchObject({ refund_amount: 1999, refund_type: "AUTO-REFUND", refund_created_at: "2026-11-17T10:00:00+05:30" });
  });

  it("rejects refunds without an ID, amount or known status", async () => {
    const d = deps();
    const p = refundPayload();
    (p.data.refund as Record<string, unknown>).refund_status = "WEIRD";
    expect((await handleCashfreeWebhook(signedRequest(p), d)).status).toBe(400);
    expect(() => parseRefund({ refund_amount: 5, refund_status: "SUCCESS" }, "production", "import")).toThrow();
  });

  it("is acknowledged and ignored when no refund store is configured", async () => {
    const d = deps();
    const res = await handleCashfreeWebhook(signedRequest(refundPayload()), { ...d, refunds: undefined });
    expect(res.status).toBe(200);
    expect(res.body.ignored).toBe("REFUND_STATUS_WEBHOOK");
  });
});
