/**
 * Servicing cases (`servicing/{caseId}`): one per paying customer, from payment
 * to nanny placement. Created here when a Cashfree payment succeeds; the ops
 * dashboard runs the rest (profiles shared → interviews → approved → placed).
 * Pure code, unit-tested. Field shapes must match heynanny-ops/src/lib/servicing.ts.
 */

export const SERVICING_COLLECTION = "servicing";

export type ServicingStage = "new" | "profiles_shared" | "interviews" | "approved" | "placed" | "completed" | "on_hold" | "cancelled";

export type CasePayment = { cfPaymentId: string; orderId: string; amount: number; paidAt: string | null };

export type CaseCustomer = { name: string | null; phone: string; email: string | null };

export type NewCase = {
  customer: CaseCustomer;
  stage: "new";
  careType: string | null;
  area: string | null;
  leadId: string | null;
  bookingId: string | null;
  payments: CasePayment[];
  totalPaid: number;
  proposals: never[];
  placement: null;
  assignedTo: string | null;
  source: "payment";
  createdAt: Date;
  updatedAt: Date;
  updatedBy: "system";
};

/** What we know about the customer's enquiry (Firestore `leads`), matched by phone. */
export type LeadMatch = { id: string; name: string | null; careType: string | null; area: string | null; assignedTo: string | null };

/** "+91 98765-43210" / "098765 43210" / "9876543210" → "+919876543210", or null. */
export function normalizeIndianPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let d = raw.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? `+91${d}` : null;
}

/** Cases that a new payment from the same phone should be added to (anything not cancelled). */
export function pickOpenCase<T extends { stage: ServicingStage; createdAt: Date }>(cases: (T & { id: string })[]): (T & { id: string }) | null {
  const open = cases.filter((c) => c.stage !== "cancelled" && c.stage !== "completed").sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return open[0] ?? null;
}

export function newCase(args: {
  phone: string;
  payment: CasePayment;
  customerName: string | null;
  customerEmail: string | null;
  bookingId: string | null;
  lead: LeadMatch | null;
  now: Date;
}): NewCase {
  const { lead } = args;
  return {
    customer: { name: args.customerName ?? lead?.name ?? null, phone: args.phone, email: args.customerEmail },
    stage: "new",
    careType: lead?.careType ?? null,
    area: lead?.area ?? null,
    leadId: lead?.id ?? null,
    bookingId: args.bookingId,
    payments: [args.payment],
    totalPaid: args.payment.amount,
    proposals: [],
    placement: null,
    assignedTo: lead?.assignedTo ?? null,
    source: "payment",
    createdAt: args.now,
    updatedAt: args.now,
    updatedBy: "system",
  };
}

/** Adds a payment to an existing case's list once (by Cashfree payment ID). */
export function withPayment(existing: CasePayment[], p: CasePayment): { payments: CasePayment[]; added: boolean } {
  if (existing.some((x) => x.cfPaymentId === p.cfPaymentId)) return { payments: existing, added: false };
  return { payments: [...existing, p], added: true };
}
