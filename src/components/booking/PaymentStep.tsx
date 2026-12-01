"use client";

import { Lock, TicketPercent, X } from "lucide-react";
import { useState } from "react";

import { PriceDetails } from "@/components/booking/BookingSummary";
import { CHILD_AGE_GROUPS } from "@/config/content";
import { getCouponRate, normalizeCoupon } from "@/config/coupons";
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
  onCouponChange,
  salaryAck = false,
  salaryAckError = false,
  onSalaryAck,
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
  /** Apply (code) or remove (null) a coupon. */
  onCouponChange: (code: string | null) => void;
  /** Plans with a nanny salary: "salary is paid separately" box (Sandeep, 2026-11-29). */
  salaryAck?: boolean;
  salaryAckError?: boolean;
  onSalaryAck?: (v: boolean) => void;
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
        {!requestOnly && userEmail && (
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
        {values.location && <Item label="Location" value="Shared from your phone" />}
        <Item label="Contact" value={`${values.name} · ${values.email}`} />
      </dl>

      {!service.quoteOnly && <CouponField applied={price.couponCode} onChange={onCouponChange} />}

      <PriceDetails price={price} planLabel={plan.label} quoteOnly={service.quoteOnly} />

      {service.nannySalary && onSalaryAck && (
        <div>
          <label
            className={`flex cursor-pointer items-start gap-3 rounded-[20px] border px-4 py-3 text-sm ${salaryAckError ? "border-red-400 bg-red-50" : "border-line bg-paper"}`}
          >
            <input
              type="checkbox"
              checked={salaryAck}
              onChange={(e) => onSalaryAck(e.target.checked)}
              aria-invalid={salaryAckError}
              aria-describedby={salaryAckError ? "salary-ack-error" : undefined}
              className="mt-0.5 size-4 shrink-0 accent-plum"
            />
            <span className="text-plum">
              I understand the nanny&apos;s monthly salary (<span className="font-semibold">{service.nannySalary}</span>) is paid separately, directly to her. This
              payment is only HeyNanny&apos;s one-time fee.
            </span>
          </label>
          {salaryAckError && (
            <p id="salary-ack-error" role="alert" className="mt-1.5 text-xs font-medium text-red-700">
              Tick this box to continue.
            </p>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <p className="text-xs text-muted">
        By {requestOnly ? "requesting this booking" : "paying"}, you agree to our{" "}
        <a href="/terms" target="_blank" rel="noopener" className="font-semibold text-plum underline decoration-rose underline-offset-4">
          Terms & Conditions
        </a>{" "}
        and{" "}
        <a href="/refund-policy" target="_blank" rel="noopener" className="font-semibold text-plum underline decoration-rose underline-offset-4">
          Refund & Cancellation Policy
        </a>
        .
      </p>

      <p className="flex items-start gap-2 text-xs text-muted">
        <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
        {requestOnly
          ? service.quoteOnly
            ? "No payment is taken now. Our team will call you to confirm the final price for your location, then share how to pay."
            : "No payment is taken now. Our team will call you to confirm the details and share how to pay."
          : service.quoteOnly
            ? "You pay the starting price now, securely through Cashfree (UPI, cards, net banking). If your location needs a higher day rate, our team will confirm the difference with you before the visit. Prices include 18% GST."
            : "Payments are processed securely by Cashfree (UPI, cards, net banking). Your booking is confirmed once the payment is verified. Prices include 18% GST."}
      </p>
    </div>
  );
}

function CouponField({ applied, onChange }: { applied: string | null; onChange: (code: string | null) => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (applied) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-[20px] border border-success/40 bg-success/10 px-4 py-3 text-sm">
        <p className="flex items-center gap-2 font-semibold text-plum">
          <TicketPercent className="size-4 text-success" aria-hidden="true" />
          {applied} applied · {Math.round((getCouponRate(applied) ?? 0) * 100)}% off
        </p>
        <button
          type="button"
          onClick={() => {
            onChange(null);
            setCode("");
          }}
          aria-label={`Remove coupon ${applied}`}
          className="inline-flex items-center gap-1 text-xs font-bold text-plum underline decoration-rose underline-offset-4 hover:decoration-plum"
        >
          <X className="size-3.5" aria-hidden="true" />
          Remove
        </button>
      </div>
    );
  }

  const apply = () => {
    const key = normalizeCoupon(code);
    if (!key) return setError("Enter a coupon code");
    if (getCouponRate(key) === null) return setError("This coupon code isn't valid");
    setError(null);
    onChange(key);
  };

  return (
    <div className="rounded-[20px] border border-line bg-paper p-4">
      <label htmlFor="coupon" className="flex items-center gap-2 text-sm font-bold text-plum">
        <TicketPercent className="size-4 text-rose-deep" aria-hidden="true" />
        Have a coupon code?
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id="coupon"
          type="text"
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
          placeholder="Add coupon code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "coupon-error" : undefined}
          className={`min-w-0 flex-1 rounded-xl border bg-milk px-3 py-2.5 text-base uppercase tracking-wide text-plum placeholder:normal-case placeholder:tracking-normal placeholder:text-muted/70 focus:outline-2 focus:outline-plum sm:text-sm ${error ? "border-red-400" : "border-line"}`}
        />
        <button
          type="button"
          onClick={apply}
          className="shrink-0 rounded-xl bg-plum px-4 text-sm font-bold text-milk transition hover:bg-plum/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
        >
          Apply
        </button>
      </div>
      {error && (
        <p id="coupon-error" role="alert" className="mt-1.5 text-xs font-medium text-red-700">
          {error}
        </p>
      )}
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
