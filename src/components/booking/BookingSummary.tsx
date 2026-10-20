import { CircleCheck } from "lucide-react";

import { formatRs } from "@/lib/format";
import type { PriceBreakdown } from "@/types/booking";

export function PriceDetails({ price, planLabel }: { price: PriceBreakdown | null; planLabel?: string }) {
  return (
    <div className="rounded-[20px] border border-line bg-paper p-5 text-sm">
      <h3 className="font-bold text-plum">Price details</h3>
      {price ? (
        <dl className="mt-3 space-y-2">
          <Row label={`Plan price${planLabel ? ` (${planLabel})` : ""}`} value={formatRs(price.serviceFee)} />
          <Row label={`GST (${Math.round(price.gstRate * 100)}%)`} value={formatRs(price.gst)} />
          <div className="flex items-baseline justify-between border-t border-line pt-3 text-base font-bold text-plum">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatRs(price.total)}</dd>
          </div>
        </dl>
      ) : (
        <p className="mt-2 text-muted">Choose a plan to see your price.</p>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular-nums text-plum">{value}</dd>
    </div>
  );
}

export function TrustChecks() {
  return (
    <ul className="space-y-2 text-sm text-muted">
      {["Secure payment with Razorpay", "Verified and trained caregivers", "Quick replacements if needed"].map((t) => (
        <li key={t} className="flex items-center gap-2">
          <CircleCheck className="size-4 text-rose-deep" aria-hidden="true" />
          {t}
        </li>
      ))}
    </ul>
  );
}
