import type { PaymentDoc } from "../payments/model.js";

export const SHEET_HEADERS = [
  "Payment ID",
  "Order ID",
  "Payment Date",
  "Amount",
  "Currency",
  "Payment Status",
  "Payment Method",
  "Customer Name",
  "Customer Email",
  "Customer Phone",
  "Booking ID",
] as const;

export type SheetRow = (string | number)[];

/** "2026-11-10 18:25:00" in India time, or the raw value if it can't be parsed. */
export function formatIndiaTime(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
}

/** One sheet row, in SHEET_HEADERS order. Written with valueInputOption RAW, so text is never run as a formula. */
export function toSheetRow(doc: PaymentDoc): SheetRow {
  const c = doc.customer_details ?? {};
  return [
    doc.cf_payment_id,
    doc.order_id,
    formatIndiaTime(doc.payment_time),
    doc.payment_amount,
    doc.payment_currency,
    doc.payment_status,
    doc.payment_method ?? "",
    c.customer_name ?? "",
    c.customer_email ?? "",
    c.customer_phone ?? "",
    doc.booking_id ?? "",
  ];
}
