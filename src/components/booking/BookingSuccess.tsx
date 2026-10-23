"use client";

import { motion } from "framer-motion";
import { Check, CircleCheck } from "lucide-react";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/Button";
import { FootstepTrail } from "@/components/ui/Footprints";
import { getService } from "@/config/services";
import { formatDate, formatPhone, formatRs, formatTime } from "@/lib/format";
import type { Booking } from "@/types/booking";

export function BookingSuccess({
  booking,
  onDone,
  requestOnly = false,
}: {
  booking: Booking;
  onDone: () => void;
  /** Payments off: the booking is a request the team confirms by phone. */
  requestOnly?: boolean;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const d = booking.bookingDetails;
  const service = getService(booking.serviceId);
  const plan = service?.plans.find((p) => p.id === booking.planId);

  return (
    <div className="flex min-h-full flex-col items-center px-6 pb-10 pt-12 text-center">
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 240, damping: 16 }}
        className="grid size-16 place-items-center rounded-full bg-plum text-milk shadow-lift"
      >
        <Check className="size-8" strokeWidth={2.6} aria-hidden="true" />
      </motion.div>

      <h3 ref={headingRef} tabIndex={-1} className="mt-5 font-display text-3xl text-plum outline-none">
        {requestOnly ? "Request received!" : "Booking Confirmed!"}
      </h3>
      <FootstepTrail size="sm" animated className="mt-2" />

      <dl className="mt-6 w-full divide-y divide-line rounded-[20px] border border-line bg-paper text-left text-sm">
        <Row label={requestOnly ? "Request ID" : "Booking ID"} value={<span className="font-mono font-bold">{booking.id}</span>} />
        {service && <Row label="Service" value={service.name} />}
        {plan && <Row label="Plan" value={`${plan.label} · ${plan.detail}`} />}
        <Row label="Start date" value={formatDate(d.date)} />
        <Row label="Time" value={formatTime(d.startTime)} />
        <Row
          label={requestOnly ? (service?.quoteOnly ? "Starting price" : "Estimated total") : "Amount Paid"}
          value={<span className="font-bold">{formatRs(booking.pricing.totalAmount)}</span>}
        />
      </dl>

      {!requestOnly && (
        <ul className="mt-5 w-full space-y-2 text-left text-sm text-muted">
          <li className="flex gap-2">
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            <span>
              Payment received. Your GST invoice will be emailed to{" "}
              <span className="font-semibold text-plum">{booking.customer.email}</span>
            </span>
          </li>
          <li className="flex gap-2">
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            <span>
              Our team will call you on <span className="font-semibold text-plum">{formatPhone(booking.customer.phone)}</span> to set up nanny interviews
            </span>
          </li>
        </ul>
      )}

      <div className="mt-5 w-full rounded-[18px] bg-blush/60 p-4 text-left text-sm">
        <p className="font-bold text-plum">What happens next</p>
        <p className="mt-1 text-muted">
          {requestOnly && (
            <>
              Our team will call you on{" "}
              <span className="font-semibold text-plum">{formatPhone(booking.customer.phone)}</span> to confirm your booking and
              share payment details. Then we&apos;ll share
            </>
          )}
          {!requestOnly && <>We&apos;ll share</>} a shortlist of verified caregivers matched to your needs and set up video interviews, so you can
          choose the right fit before she joins.
        </p>
      </div>

      {!requestOnly && (
        <p className="mt-6 rounded-full bg-beige px-3 py-1 text-xs font-medium text-muted">Demo mode · no payment was taken</p>
      )}

      <Button size="lg" className="mt-8 w-full" onClick={onDone}>
        Done
      </Button>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-4 py-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right text-plum">{value}</dd>
    </div>
  );
}
