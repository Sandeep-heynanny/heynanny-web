import { describe, expect, it } from "vitest";

import { silentLogger } from "../src/logger.js";
import { linkNewPayments } from "../src/servicing/link-payments.js";
import { newCase, normalizeIndianPhone, pickOpenCase, withPayment, type ServicingStage } from "../src/servicing/model.js";
import type { LinkOutcome, ServicingStore } from "../src/servicing/store.js";

const NOW = new Date("2026-11-18T05:00:00Z");
const pay = (id: string, amount = 18000) => ({ cfPaymentId: id, orderId: `CFPay_${id}`, amount, paidAt: "2026-11-18T10:00:00+05:30" });

describe("servicing model", () => {
  it("normalises Indian mobile numbers to +91", () => {
    expect(normalizeIndianPhone("9876543210")).toBe("+919876543210");
    expect(normalizeIndianPhone("+91 98765-43210")).toBe("+919876543210");
    expect(normalizeIndianPhone("098765 43210")).toBe("+919876543210");
    expect(normalizeIndianPhone("12345")).toBeNull();
    expect(normalizeIndianPhone(null)).toBeNull();
  });

  it("creates a new case from the payment and the matching enquiry", () => {
    const c = newCase({
      phone: "+919876543210",
      payment: pay("1"),
      customerName: null,
      customerEmail: "a@example.com",
      bookingId: null,
      lead: { id: "lead1", name: "Ananya", careType: "Live-In Nanny", area: "HSR Layout", assignedTo: "priya@heynanny.in" },
      now: NOW,
    });
    expect(c).toMatchObject({
      customer: { name: "Ananya", phone: "+919876543210", email: "a@example.com" },
      stage: "new",
      careType: "Live-In Nanny",
      area: "HSR Layout",
      leadId: "lead1",
      totalPaid: 18000,
      proposals: [],
      placement: null,
      assignedTo: "priya@heynanny.in",
      source: "payment",
    });
  });

  it("adds a payment once, and picks the newest case that isn't cancelled", () => {
    const first = withPayment([pay("1")], pay("2"));
    expect(first.added).toBe(true);
    expect(withPayment(first.payments, pay("2")).added).toBe(false);
    const cases = [
      { id: "old", stage: "placed" as ServicingStage, createdAt: new Date("2026-10-01") },
      { id: "cancelled", stage: "cancelled" as ServicingStage, createdAt: new Date("2026-11-10") },
    ];
    expect(pickOpenCase(cases)?.id).toBe("old");
    expect(pickOpenCase([cases[1]!])).toBeNull();
  });
});

describe("linkNewPayments sweep", () => {
  it("links every unlinked payment and keeps going after a failure", async () => {
    const results: Record<string, LinkOutcome | Error> = { a: "created", b: "attached", c: new Error("boom"), d: "no_phone" };
    const store: ServicingStore = {
      listUnlinked: async () => Object.keys(results),
      link: async (id) => {
        const r = results[id]!;
        if (r instanceof Error) throw r;
        return { outcome: r, caseId: r === "no_phone" ? null : `case-${id}` };
      },
    };
    const counts = await linkNewPayments({ store, since: new Date(0), now: () => NOW, logger: silentLogger });
    expect(counts).toMatchObject({ created: 1, attached: 1, failed: 1, no_phone: 1 });
  });
});
