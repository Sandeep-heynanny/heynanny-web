import type { BookableServiceId, StoredServiceId } from "@/types/service";

/**
 * `Booking` mirrors the Firestore document shape planned for the backend
 * phases. In the UI-only build timestamps are ISO strings; they become
 * Firestore `Timestamp`s once persistence is added.
 */

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type NotificationStatus = "pending" | "sent" | "failed";
export type BookingStatus = "pending" | "confirmed" | "cancelled" | "completed";
export type Timestamp = string;

export type ChildAgeGroup = "0-6m" | "2-6m" | "3-6m" | "6m-2y" | "2y+";

export type PriceBreakdown = {
  serviceFee: number; // plan price, excluding GST
  discount: number; // coupon discount on the plan price (0 if none)
  discountRate: number; // e.g. 0.1 for WELCOME10
  couponCode: string | null;
  gst: number; // 18% GST on (service fee - discount)
  gstRate: number;
  total: number; // serviceFee - discount + gst
  currency: "INR";
};

export type Booking = {
  id: string;
  userId: string;

  customer: {
    name: string;
    email: string;
    phone: string;
  };

  serviceId: BookableServiceId | StoredServiceId;
  planId: string;
  nannyId?: string;
  /** Marketing channel from the ?lead= link, e.g. "instagram". */
  leadSource?: string | null;

  bookingDetails: {
    date: string; // YYYY-MM-DD
    startTime: string; // HH:mm (24h)
    careType?: string;
    children: { ageGroup: ChildAgeGroup }[];
    address: {
      line1: string;
      city: string;
      state?: string;
      pincode: string;
    };
    location?: { lat: number; lng: number; accuracy?: number } | null;
    notes?: string;
  };

  pricing: {
    subtotal: number;
    taxes: number;
    discount: number;
    couponCode?: string | null;
    totalAmount: number;
    currency: "INR";
  };

  payment: {
    provider: "cashfree" | "razorpay";
    status: PaymentStatus;
    orderId?: string;
    paymentId?: string;
    paidAt?: Timestamp;
  };

  invoice: {
    invoiceNumber?: string;
    invoiceUrl?: string;
    emailStatus: NotificationStatus;
    whatsappStatus: NotificationStatus;
  };

  status: BookingStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
};
