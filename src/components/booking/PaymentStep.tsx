"use client";

import { Lock } from "lucide-react";

import { PriceDetails } from "@/components/booking/BookingSummary";
import { CHILD_AGE_GROUPS } from "@/config/content";
import { MOCK_NANNIES } from "@/config/nannies";
import { formatDate, formatTime } from "@/lib/format";
import type { BookingFormValues } from "@/lib/booking-schema";
import type { PriceBreakdown } from "@/types/booking";
import type { Service, ServicePlan } from "@/types/service";

/** Review before paying. The pay button lives in the drawer footer. */
export function PaymentStep({
  values,
  service,
  plan,
  price,
  userEmail,
  onSignOut,
  error,
  requestOnly = false,
}: {
  values: BookingFormValues;
  service: Service;
  plan: ServicePlan;
  price: PriceBreakdown;
  userEmail: string;
  onSignOut: () => void;
  error: string | null;
  /** Payments off: review + "Request booking" instead of pay. */
  requestOnly?: boolean;
}) {
  const ages = values.children
    .map((c) => CHILD_AGE_GROUPS.find((g) => g.id === c.ageGroup)?.label)
    .filter(Boolean)
    .join(", ");
  const nanny = MOCK_NANNIES.find((n) => n.id === values.preferredNannyId);
  const careLabel = service.careTypes?.find((c) => c.id === values.careType)?.label;

  return (
    <div className="space-y-6 px-6 pb-8 pt-4">
      <div>
        <h3 className="font-display text-2xl text-plum">{requestOnly ? "Review your request" : "Review & pay"}</h3>
        {!requestOnly && (
          <p className="mt-1 text-sm text-muted">
            Signed in as {userEmail} ·{" "}
            <button type="button" onClick={onSignOut} className="font-semibold text-plum underline decoration-rose underline-offset-4 hover:decoration-plum">
              Not you?
            </button>
          </p>
        )}
      </div>

      <dl className="divide-y divide-line rounded-[20px] border border-line bg-paper text-sm">
        <Item label="Service" value={service.name} />
        <Item label="Plan" value={`${plan.label} · ${plan.detail}`} />
        {careLabel && <Item label="Type of care" value={careLabel} />}
        <Item label="Starts" value={`${values.date ? formatDate(values.date) : "—"}, ${formatTime(values.startTime)}`} />
        <Item label={values.children.length > 1 ? "Children" : "Child"} value={`${values.children.length} · ${ages}`} />
        {nanny && <Item label="Requested nanny" value={nanny.name} />}
        <Item label="Address" value={`${values.addressLine1}, ${values.city} ${values.pincode}`} />
        <Item label="Contact" value={`${values.name} · ${values.email}`} />
      </dl>

      <PriceDetails price={price} planLabel={plan.label} />

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <p className="flex items-start gap-2 text-xs text-muted">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {requestOnly
          ? "No payment is taken now. Our team will call you to confirm the details and share how to pay."
          : "Payments are processed by Razorpay. Your booking is confirmed only after the payment is verified. Demo mode: no money is charged."}
      </p>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-4 px-4 py-3">
      <dt className="w-28 shrink-0 text-muted">{label}</dt>
      <dd className="flex-1 text-right font-medium text-plum">{value}</dd>
    </div>
  );
}
