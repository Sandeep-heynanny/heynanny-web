import { Timestamp } from "firebase-admin/firestore";
import { paymentFromBooking, selfLead, tenDigits } from "@/lib/server/sales-entry";
const b = { userId: "u1", customer: { name: "Asha", phone: "+919876543210", email: "A@x.com" }, serviceId: "baby-care", planId: "family", leadSource: "app",
  bookingDetails: { date: "2026-12-05", startTime: "09:00", careType: "day", children: [{ ageGroup: "6m-2y" }], address: { line1: "12 MG Rd", city: "Bengaluru", pincode: "560001" }, notes: null },
  pricing: { totalAmount: 18878.82, taxes: 2879.82, discount: 0, couponCode: null }, payment: { status: "paid" } };
const p = paymentFromBooking("bk123", b, { bookingRef: "NAN-2026-BK123", orderId: "o1", paymentId: "p1", paidAt: Timestamp.now() });
console.log(tenDigits(b.customer.phone), JSON.stringify({ ...p, paidAt: "ts" }));
const l = selfLead(b, "9876543210", p); console.log(l.careType, "|", l.when, "|", l.area, "|", l.email, l.status, l.salesCredit);
