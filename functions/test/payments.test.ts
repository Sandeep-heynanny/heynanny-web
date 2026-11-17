import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";

import { computeCashfreeSignature, matchCashfreeSignature } from "../src/cashfree/signature.js";
import { bookingIdFor } from "../src/cashfree/webhook-payload.js";
import { silentLogger } from "../src/logger.js";
import { MAX_SYNC_ATTEMPTS, type PaymentDoc } from "../src/payments/model.js";
import { handleCashfreeWebhook, type WebhookDeps } from "../src/payments/webhook-handler.js";
import { formatIndiaTime } from "../src/sheets/row.js";
import { syncDuePayments, syncPaymentToSheet, type SyncDeps } from "../src/sync/sync-payment.js";
import {
  FakeSheet,
  MemoryPaymentStore,
  PROD_SECRET,
  SANDBOX_SECRET,
  failedPayload,
  signedRequest,
  successPayload,
} from "./helpers.js";

let store: MemoryPaymentStore;
let sheet: FakeSheet;
let clock: Date;
let webhookDeps: WebhookDeps;
let syncDeps: SyncDeps;
let leaseCounter: number;

const advance = (minutes: number) => {
  clock = new Date(clock.getTime() + minutes * 60_000);
};

beforeEach(() => {
  store = new MemoryPaymentStore();
  sheet = new FakeSheet();
  clock = new Date("2026-11-10T12:55:09Z");
  leaseCounter = 0;
  webhookDeps = {
    store,
    productionSecret: PROD_SECRET,
    sandboxSecret: SANDBOX_SECRET,
    now: () => clock,
    logger: silentLogger,
  };
  syncDeps = {
    store,
    sheet,
    tabFor: (d) => (d.environment === "sandbox" ? "Test Payments" : "Payments"),
    now: () => clock,
    logger: silentLogger,
    newLeaseId: () => `lease-${++leaseCounter}`,
  };
});

const doc = (id = "5114915279766") => store.docs.get(id) as PaymentDoc;

describe("signature verification", () => {
  it("matches Cashfree's algorithm: base64(HMAC-SHA256(timestamp + rawBody))", () => {
    const raw = '{"data":{"order":{"order_amount":170.00}}}';
    const expected = createHmac("sha256", "secret").update("1700000000000" + raw).digest("base64");
    expect(computeCashfreeSignature(raw, "1700000000000", "secret")).toBe(expected);
  });

  it("uses the exact raw bytes (re-serialised JSON fails)", () => {
    const raw = '{"amount":170.00}';
    const sig = computeCashfreeSignature(raw, "1", "s");
    const reserialised = JSON.stringify(JSON.parse(raw)); // {"amount":170}
    expect(matchCashfreeSignature({ rawBody: reserialised, timestamp: "1", signature: sig, secrets: ["s"] })).toBe(-1);
    expect(matchCashfreeSignature({ rawBody: raw, timestamp: "1", signature: sig, secrets: ["s"] })).toBe(0);
  });

  it("reports which secret matched", () => {
    const sig = computeCashfreeSignature("x", "1", SANDBOX_SECRET);
    expect(matchCashfreeSignature({ rawBody: "x", timestamp: "1", signature: sig, secrets: [PROD_SECRET, SANDBOX_SECRET] })).toBe(1);
  });
});

describe("1. valid payment success webhook", () => {
  it("stores the payment, queues it, and the sync appends one correct row", async () => {
    const res = await handleCashfreeWebhook(signedRequest(successPayload()), webhookDeps);
    expect(res).toEqual({ status: 200, body: { ok: true, outcome: "created" } });

    const d = doc();
    expect(d).toMatchObject({
      cf_payment_id: "5114915279766",
      order_id: "HN-abcDEF1234567890xyz-mhq3k2",
      payment_amount: 9439.82,
      payment_currency: "INR",
      payment_status: "SUCCESS",
      payment_time: "2026-11-10T18:25:07+05:30",
      payment_method: "upi",
      booking_id: "abcDEF1234567890xyz",
      environment: "production",
      sheet_sync_status: "PENDING",
      customer_details: {
        customer_id: "uid_123",
        customer_name: "Priya Sharma",
        customer_email: "priya@example.com",
        customer_phone: "9876543210",
      },
    });
    expect(d.created_at).toEqual(clock);
    expect(d.updated_at).toEqual(clock);

    expect(await syncPaymentToSheet("5114915279766", syncDeps)).toBe("synced");
    expect(sheet.rows()).toEqual([
      [
        "5114915279766",
        "HN-abcDEF1234567890xyz-mhq3k2",
        "2026-11-10 18:25:07",
        9439.82,
        "INR",
        "SUCCESS",
        "upi",
        "Priya Sharma",
        "priya@example.com",
        "9876543210",
        "abcDEF1234567890xyz",
      ],
    ]);
    expect(doc()).toMatchObject({ sheet_sync_status: "SYNCED", sheet_sync_attempts: 1, sheet_lease_id: null });
    expect(doc().sheet_row_range).toContain("A2:K2");
  });

  it("accepts a numeric cf_payment_id", async () => {
    await handleCashfreeWebhook(signedRequest(successPayload({ paymentId: 987654321 })), webhookDeps);
    expect(doc("987654321").cf_payment_id).toBe("987654321");
  });

  it("records sandbox payments separately and syncs them to the test tab", async () => {
    const res = await handleCashfreeWebhook(signedRequest(successPayload(), SANDBOX_SECRET), webhookDeps);
    expect(res.status).toBe(200);
    expect(store.docs.has("5114915279766")).toBe(false);
    expect(doc("sandbox_5114915279766").environment).toBe("sandbox");
    await syncPaymentToSheet("sandbox_5114915279766", syncDeps);
    expect(sheet.rows("Test Payments")).toHaveLength(1);
    expect(sheet.rows("Payments")).toHaveLength(0);
  });
});

describe("2. invalid webhook signature", () => {
  it("rejects a wrong secret, a tampered body and missing headers without storing anything", async () => {
    const wrongSecret = signedRequest(successPayload(), "not-the-secret");
    expect((await handleCashfreeWebhook(wrongSecret, webhookDeps)).status).toBe(401);

    const tampered = signedRequest(successPayload());
    tampered.rawBody = Buffer.from(tampered.rawBody.toString().replace("9439.82", "1.00"));
    expect((await handleCashfreeWebhook(tampered, webhookDeps)).status).toBe(401);

    const noHeaders = { ...signedRequest(successPayload()), signature: undefined, timestamp: undefined };
    expect((await handleCashfreeWebhook(noHeaders, webhookDeps)).status).toBe(401);

    const otherTimestamp = { ...signedRequest(successPayload()), timestamp: "1762779399999" };
    expect((await handleCashfreeWebhook(otherTimestamp, webhookDeps)).status).toBe(401);

    expect(store.docs.size).toBe(0);
  });

  it("rejects non-POST requests", async () => {
    expect((await handleCashfreeWebhook({ ...signedRequest(successPayload()), method: "GET" }, webhookDeps)).status).toBe(405);
  });
});

describe("3. payment failure webhook", () => {
  it("records the failure but never sends it to the sheet", async () => {
    const res = await handleCashfreeWebhook(signedRequest(failedPayload()), webhookDeps);
    expect(res.status).toBe(200);
    expect(doc()).toMatchObject({ payment_status: "FAILED", sheet_sync_status: "NOT_REQUIRED", failure_reason: "insufficient_funds" });
    expect(await syncPaymentToSheet("5114915279766", syncDeps)).toBe("skipped");
    expect(await syncDuePayments(syncDeps)).toMatchObject({ synced: 0 });
    expect(sheet.appendCalls).toBe(0);
  });

  it("upgrades a failed payment that later succeeds", async () => {
    await handleCashfreeWebhook(signedRequest(failedPayload()), webhookDeps);
    const res = await handleCashfreeWebhook(signedRequest(successPayload()), webhookDeps);
    expect(res.body.outcome).toBe("updated");
    expect(doc()).toMatchObject({ payment_status: "SUCCESS", sheet_sync_status: "PENDING", failure_reason: null });
    await syncPaymentToSheet("5114915279766", syncDeps);
    expect(sheet.rows()).toHaveLength(1);
  });

  it("acknowledges event types it doesn't record", async () => {
    const res = await handleCashfreeWebhook(signedRequest({ type: "PAYMENT_CHARGES_WEBHOOK", data: {} }), webhookDeps);
    expect(res).toEqual({ status: 200, body: { ok: true, ignored: "PAYMENT_CHARGES_WEBHOOK" } });
    expect(store.docs.size).toBe(0);
  });
});

describe("4. duplicate webhook delivery", () => {
  it("a retried delivery changes nothing and produces one sheet row", async () => {
    const first = await handleCashfreeWebhook(signedRequest(successPayload()), webhookDeps);
    await syncPaymentToSheet("5114915279766", syncDeps);
    advance(2); // Cashfree's first retry
    const second = await handleCashfreeWebhook(signedRequest(successPayload(), PROD_SECRET, "1762779429000"), webhookDeps);

    expect(first.body.outcome).toBe("created");
    expect(second).toEqual({ status: 200, body: { ok: true, outcome: "duplicate" } });
    expect(doc().sheet_sync_status).toBe("SYNCED");
    expect(await syncDuePayments(syncDeps)).toMatchObject({ synced: 0 });
    expect(sheet.rows()).toHaveLength(1);
  });
});

describe("5. duplicate payment ID", () => {
  it("a late failure event for a successful payment never downgrades it", async () => {
    await handleCashfreeWebhook(signedRequest(successPayload()), webhookDeps);
    const res = await handleCashfreeWebhook(signedRequest(failedPayload()), webhookDeps);
    expect(res.body.outcome).toBe("duplicate");
    expect(doc().payment_status).toBe("SUCCESS");
  });

  it("the same ID with different order details is still one record", async () => {
    await handleCashfreeWebhook(signedRequest(successPayload({ orderId: "HN-abcDEF1234567890xyz-aaa" })), webhookDeps);
    await handleCashfreeWebhook(signedRequest(successPayload({ orderId: "HN-abcDEF1234567890xyz-bbb" })), webhookDeps);
    expect(store.docs.size).toBe(1);
    expect(doc().order_id).toBe("HN-abcDEF1234567890xyz-aaa");
  });

  it("if the ID is already in the sheet (e.g. added by hand), it is not appended again", async () => {
    sheet.tabs.set("Payments", [["5114915279766", "manual"]]);
    await handleCashfreeWebhook(signedRequest(successPayload()), webhookDeps);
    expect(await syncPaymentToSheet("5114915279766", syncDeps)).toBe("already_in_sheet");
    expect(sheet.appendCalls).toBe(0);
    expect(doc().sheet_sync_status).toBe("SYNCED");
  });
});

describe("6. Google Sheets API failure", () => {
  it("leaves the payment stored, schedules a retry, and never marks it SYNCED", async () => {
    await handleCashfreeWebhook(signedRequest(successPayload()), webhookDeps);
    sheet.failNext = 1;
    expect(await syncPaymentToSheet("5114915279766", syncDeps)).toBe("retry");
    expect(doc()).toMatchObject({
      sheet_sync_status: "RETRY",
      sheet_sync_attempts: 1,
      sheet_sync_error: "Sheets API 503: backend error",
      sheet_lease_id: null,
    });
    expect(doc().sheet_next_attempt_at).toEqual(new Date(clock.getTime() + 60_000));
    expect(sheet.rows()).toHaveLength(0);
  });

  it("a Firestore outage makes the webhook return 500 so Cashfree retries", async () => {
    store.failWrites = true;
    const res = await handleCashfreeWebhook(signedRequest(successPayload()), webhookDeps);
    expect(res.status).toBe(500);
  });
});

describe("7. retry after synchronization failure", () => {
  it("is not retried before its backoff, then succeeds with one row", async () => {
    await handleCashfreeWebhook(signedRequest(successPayload()), webhookDeps);
    sheet.failNext = 2;
    await syncPaymentToSheet("5114915279766", syncDeps); // attempt 1 fails, wait 1 min
    expect(await syncDuePayments(syncDeps)).toMatchObject({ retry: 0, synced: 0 }); // not due yet
    advance(1);
    expect(await syncDuePayments(syncDeps)).toMatchObject({ retry: 1 }); // attempt 2 fails, wait 2 min
    advance(2);
    expect(await syncDuePayments(syncDeps)).toMatchObject({ synced: 1 });
    expect(doc()).toMatchObject({ sheet_sync_status: "SYNCED", sheet_sync_attempts: 3, sheet_sync_error: null });
    expect(sheet.rows()).toHaveLength(1);
  });

  it("if the append succeeded but the response was lost, the retry finds the row instead of adding another", async () => {
    await handleCashfreeWebhook(signedRequest(successPayload()), webhookDeps);
    sheet.loseNextAppendResponse = true;
    expect(await syncPaymentToSheet("5114915279766", syncDeps)).toBe("retry");
    expect(sheet.rows()).toHaveLength(1);
    advance(5);
    expect(await syncDuePayments(syncDeps)).toMatchObject({ already_in_sheet: 1 });
    expect(sheet.rows()).toHaveLength(1);
    expect(doc().sheet_sync_status).toBe("SYNCED");
  });

  it("a worker that crashed mid-sync is taken over after its lease expires", async () => {
    await handleCashfreeWebhook(signedRequest(successPayload()), webhookDeps);
    expect(await store.claim("5114915279766", clock, "crashed-worker")).not.toBeNull(); // then dies
    expect(await syncDuePayments(syncDeps)).toMatchObject({ synced: 0 }); // lease still held
    advance(6);
    expect(await syncDuePayments(syncDeps)).toMatchObject({ synced: 1 });
    expect(sheet.rows()).toHaveLength(1);
  });

  it("gives up after the maximum attempts and stops retrying", async () => {
    await handleCashfreeWebhook(signedRequest(successPayload()), webhookDeps);
    sheet.failNext = 100;
    for (let i = 0; i < MAX_SYNC_ATTEMPTS; i++) {
      await syncDuePayments(syncDeps);
      advance(61);
    }
    expect(doc()).toMatchObject({ sheet_sync_status: "FAILED", sheet_sync_attempts: MAX_SYNC_ATTEMPTS });
    expect(await syncDuePayments(syncDeps)).toMatchObject({ retry: 0, failed: 0 });
  });
});

describe("8. missing customer information", () => {
  it("stores and syncs the payment with blank customer columns", async () => {
    const res = await handleCashfreeWebhook(signedRequest(successPayload({ customer: null })), webhookDeps);
    expect(res.status).toBe(200);
    expect(doc().customer_details).toEqual({ customer_id: null, customer_name: null, customer_email: null, customer_phone: null });
    await syncPaymentToSheet("5114915279766", syncDeps);
    expect(sheet.rows()[0]!.slice(7, 10)).toEqual(["", "", ""]);
  });

  it("partial customer details are kept", async () => {
    await handleCashfreeWebhook(signedRequest(successPayload({ customer: { customer_phone: "9876543210", customer_name: null } })), webhookDeps);
    expect(doc().customer_details).toMatchObject({ customer_phone: "9876543210", customer_name: null });
  });
});

describe("9. missing booking ID", () => {
  it("a payment-link order with no booking is stored with a blank Booking ID", async () => {
    await handleCashfreeWebhook(signedRequest(successPayload({ orderId: "CFPay_heynanny_8x2k1" })), webhookDeps);
    expect(doc().booking_id).toBeNull();
    await syncPaymentToSheet("5114915279766", syncDeps);
    expect(sheet.rows()[0]![10]).toBe("");
  });

  it("prefers the bookingId order tag, then the HN-<bookingId>- order ID", () => {
    expect(bookingIdFor("HN-abcDEF1234567890xyz-mhq3k2", null)).toBe("abcDEF1234567890xyz");
    expect(bookingIdFor("anything", { bookingId: "TaggedBooking123" })).toBe("TaggedBooking123");
    expect(bookingIdFor("anything", { bookingId: "../bad" })).toBeNull();
  });
});

describe("10. concurrent webhook delivery", () => {
  it("simultaneous deliveries of the same payment create exactly one record", async () => {
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        handleCashfreeWebhook(signedRequest(successPayload(), PROD_SECRET, String(1762779309000 + i)), webhookDeps),
      ),
    );
    const outcomes = results.map((r) => r.body.outcome);
    expect(outcomes.filter((o) => o === "created")).toHaveLength(1);
    expect(outcomes.filter((o) => o === "duplicate")).toHaveLength(5);
    expect(store.docs.size).toBe(1);
  });

  it("simultaneous sync workers (trigger + sweep) append exactly one row", async () => {
    await handleCashfreeWebhook(signedRequest(successPayload()), webhookDeps);
    const outcomes = await Promise.all([
      syncPaymentToSheet("5114915279766", syncDeps),
      syncPaymentToSheet("5114915279766", syncDeps),
      syncDuePayments(syncDeps),
    ]);
    expect(outcomes.filter((o) => o === "synced")).toHaveLength(1);
    expect(sheet.appendCalls).toBe(1);
    expect(sheet.rows()).toHaveLength(1);
  });
});

describe("payload validation", () => {
  it("rejects malformed JSON and invalid fields with 400", async () => {
    expect((await handleCashfreeWebhook(signedRequest("{not json"), webhookDeps)).status).toBe(400);

    const badAmount = successPayload();
    (badAmount.data.payment as Record<string, unknown>).payment_amount = "lots";
    (badAmount.data.order as Record<string, unknown>).order_amount = undefined;
    expect((await handleCashfreeWebhook(signedRequest(badAmount), webhookDeps)).status).toBe(400);

    const mismatch = successPayload();
    mismatch.data.payment.payment_status = "FAILED";
    expect((await handleCashfreeWebhook(signedRequest(mismatch), webhookDeps)).status).toBe(400);

    const badId = successPayload({ paymentId: "../../users/x" });
    expect((await handleCashfreeWebhook(signedRequest(badId), webhookDeps)).status).toBe(400);

    expect(store.docs.size).toBe(0);
  });
});

describe("formatIndiaTime", () => {
  it("formats in IST whatever the input offset", () => {
    expect(formatIndiaTime("2026-11-10T12:55:07Z")).toBe("2026-11-10 18:25:07");
    expect(formatIndiaTime(null)).toBe("");
    expect(formatIndiaTime("not a date")).toBe("not a date");
  });
});
