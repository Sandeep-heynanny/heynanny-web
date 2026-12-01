/**
 * Website payments → sales dashboard (Sandeep, 2026-11-30).
 *
 * When a customer pays on the website checkout (also reached from the app),
 * the payment is added to the sales dashboard (Firestore `leads`):
 * - New phone number: a new enquiry, already Converted, tagged
 *   `salesCredit: "self"` so it is NOT counted for sales incentives. It still
 *   goes to the next salesperson in the round robin, who calls the family and
 *   fills the Servicing form.
 * - Phone that already has an enquiry: the payment is added to that enquiry
 *   (`websitePayments[]`), it's marked Converted, and whoever had it keeps the
 *   credit (and gets a notification).
 * Payment-link payments never come here (they don't go through bookings).
 *
 * Idempotent: the booking gets `salesLeadId` in the same transaction, so the
 * return page, the verify API and Cashfree's webhook retries can all call this.
 *
 *   leads/{id}  channel "website_payment", status "converted", salesCredit "self",
 *               websitePayments[] (see WebsitePayment), ops.convertedAt
 *   bookings/{id}.salesLeadId, salesLeadMode "self" | "existing", salesLeadAt
 */
import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";

import { CHILD_AGE_GROUPS } from "@/config/content";
import { getPlan, serviceForStored } from "@/config/services";
import { createKylasLead, KylasDuplicateError } from "@/lib/server/kylas";
import { notifySafely, notifyStaff, staffWithRoles } from "@/lib/server/notifications";
import { assignLead } from "@/lib/server/round-robin";

export const PAYMENT_CHANNEL = "website_payment";

export type WebsitePayment = {
  bookingId: string;
  bookingRef: string;
  orderId: string;
  paymentId: string | null;
  amount: number;
  gst: number;
  discount: number;
  couponCode: string | null;
  service: string;
  planId: string | null;
  plan: string;
  careType: string | null;
  startDate: string | null;
  startTime: string | null;
  children: string[];
  address: string;
  city: string | null;
  pincode: string | null;
  notes: string | null;
  leadSource: string | null;
  paidAt: Timestamp;
};

type BookingData = FirebaseFirestore.DocumentData;

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** "+919876543210" → "9876543210" (leads keep 10 digits). */
export function tenDigits(phone: unknown): string | null {
  const d = String(phone ?? "").replace(/\D/g, "").slice(-10);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/** The payment as it's shown to sales. */
export function paymentFromBooking(
  bookingId: string,
  b: BookingData,
  extra: { bookingRef: string; orderId: string; paymentId: string | null; paidAt: Timestamp },
): WebsitePayment {
  const d = b.bookingDetails ?? {};
  const service = serviceForStored(b.serviceId, d.careType, b.planId);
  const plan = getPlan(service, b.planId);
  const address = d.address ?? {};
  const children: string[] = Array.isArray(d.children)
    ? d.children.map((c: { ageGroup?: string }) => CHILD_AGE_GROUPS.find((g) => g.id === c?.ageGroup)?.label ?? String(c?.ageGroup ?? "")).filter(Boolean)
    : [];
  return {
    bookingId,
    bookingRef: extra.bookingRef,
    orderId: extra.orderId,
    paymentId: extra.paymentId,
    amount: num(b.pricing?.totalAmount),
    gst: num(b.pricing?.taxes),
    discount: num(b.pricing?.discount),
    couponCode: str(b.pricing?.couponCode),
    service: service?.name ?? String(b.serviceId ?? "Service"),
    planId: str(b.planId),
    plan: plan ? `${plan.label} (${plan.detail})` : String(b.planId ?? ""),
    careType: str(d.careType),
    startDate: str(d.date),
    startTime: str(d.startTime),
    children,
    address: [str(address.line1), str(address.city), str(address.pincode)].filter(Boolean).join(", "),
    city: str(address.city),
    pincode: str(address.pincode),
    notes: str(d.notes),
    leadSource: str(b.leadSource),
    paidAt: extra.paidAt,
  };
}

/** The new Self enquiry (Converted, not credited to sales). */
export function selfLead(b: BookingData, phone: string, p: WebsitePayment) {
  return {
    userId: str(b.userId) ?? "",
    channel: PAYMENT_CHANNEL,
    status: "converted",
    salesCredit: "self",
    name: str(b.customer?.name),
    careType: `${p.service} · ${p.plan}`,
    when: p.startDate ? `Starts ${p.startDate}` : "Not specified",
    area: p.city ? [p.city, p.pincode].filter(Boolean).join(" ") : "Not specified",
    phone,
    email: str(b.customer?.email)?.toLowerCase() ?? null,
    leadSource: p.leadSource,
    page: null,
    device: null,
    websitePayments: [p],
    ops: { convertedAt: p.paidAt },
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };
}

const ms = (v: unknown) => (v as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;

type Outcome = { mode: "self" | "existing" | "done"; leadId?: string; assignedTo?: string | null };

/**
 * Adds a paid website booking to the sales dashboard (once). Call only after
 * the booking is marked paid. Throws on Firestore errors so the webhook retries.
 */
export async function recordWebsitePayment(
  db: Firestore,
  bookingId: string,
  extra: { bookingRef: string; orderId: string; paymentId: string | null },
): Promise<Outcome> {
  const bookingRef = db.collection("bookings").doc(bookingId);

  const r = await db.runTransaction<Outcome & { payment?: WebsitePayment; booking?: BookingData }>(async (tx) => {
    const snap = await tx.get(bookingRef);
    const b = snap.data();
    if (!b || b.payment?.status !== "paid" || b.salesLeadId) return { mode: "done" };

    const phone = tenDigits(b.customer?.phone);
    const paidAt = b.payment?.paidAt instanceof Timestamp ? b.payment.paidAt : Timestamp.now();
    const p = paymentFromBooking(bookingId, b, { ...extra, paidAt });

    // Latest earlier enquiry with this phone (any status).
    const same = phone ? await tx.get(db.collection("leads").where("phone", "==", phone).limit(30)) : null;
    const existing = same?.docs.sort((a, c) => ms(c.get("createdAt")) - ms(a.get("createdAt")))[0];

    if (existing) {
      const d = existing.data();
      tx.update(existing.ref, {
        websitePayments: FieldValue.arrayUnion(p),
        status: "converted",
        ...(d.status === "converted" ? {} : { "ops.convertedAt": paidAt }),
        ...(d.ops?.closeReason ? { "ops.closeReason": FieldValue.delete() } : {}),
        updatedAt: FieldValue.serverTimestamp(),
      });
      tx.update(bookingRef, { salesLeadId: existing.id, salesLeadMode: "existing", salesLeadAt: FieldValue.serverTimestamp() });
      return { mode: "existing", leadId: existing.id, assignedTo: str(d.ops?.assignedTo), payment: p, booking: b };
    }

    const leadRef = db.collection("leads").doc(`pay_${bookingId}`);
    tx.set(leadRef, selfLead(b, phone ?? String(b.customer?.phone ?? ""), p));
    tx.update(bookingRef, { salesLeadId: leadRef.id, salesLeadMode: "self", salesLeadAt: FieldValue.serverTimestamp() });
    return { mode: "self", leadId: leadRef.id, payment: p, booking: b };
  });

  if (r.mode === "done" || !r.leadId || !r.payment) return { mode: r.mode };
  const p = r.payment;
  const who = str(r.booking?.customer?.name) ?? "Customer";
  const body = `${who} · ₹${p.amount.toLocaleString("en-IN")} · ${p.service} ${p.plan}`;

  if (r.mode === "existing") {
    await notifySafely("websitePayment", async () => {
      const to = r.assignedTo ? [r.assignedTo] : await staffWithRoles(db, ["manager", "admin"]);
      await notifyStaff(db, to, { kind: "payment", title: "Your customer paid online", body, link: `/?lead=${r.leadId}`, eventKey: `payment:${p.orderId}` });
    });
    return { mode: "existing", leadId: r.leadId, assignedTo: r.assignedTo };
  }

  // Self: round robin for the follow-up call (no credit), then Kylas.
  const assigned = await assignLead(db, r.leadId).catch((err) => {
    console.error(`[sales-entry] auto-assign failed for ${r.leadId}:`, (err as Error).message);
    return null;
  });
  await notifySafely("websitePayment", async () =>
    notifyStaff(db, await staffWithRoles(db, ["manager", "admin"]), {
      kind: "payment",
      title: "New customer paid online (Self)",
      body,
      link: `/?lead=${r.leadId}`,
      eventKey: `payment:${p.orderId}`,
    }),
  );
  const leadRef = db.collection("leads").doc(r.leadId);
  try {
    const phone = tenDigits(r.booking?.customer?.phone);
    if (!phone) throw new Error("No valid phone for Kylas");
    const kylasLeadId = await createKylasLead({
      name: who,
      careType: `${p.service} · ${p.plan} · paid online`,
      when: p.startDate ?? "Not specified",
      area: p.address || "Not specified",
      phone,
      email: str(r.booking?.customer?.email),
      leadSource: p.leadSource ?? PAYMENT_CHANNEL,
    });
    await leadRef.update({ kylas: { status: "SYNCED", leadId: kylasLeadId, syncedAt: FieldValue.serverTimestamp() } });
  } catch (err) {
    const dup = err instanceof KylasDuplicateError;
    if (!dup) console.error(`[sales-entry] Kylas failed for ${r.leadId}:`, (err as Error).message);
    await leadRef
      .update({ kylas: { status: dup ? "DUPLICATE" : "FAILED", error: (err as Error).message.slice(0, 500) } })
      .catch(() => undefined);
  }
  return { mode: "self", leadId: r.leadId, assignedTo: assigned?.to ?? null };
}
