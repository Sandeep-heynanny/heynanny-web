"use client";

import { CircleAlert, CircleCheck, Clock } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { formatRs } from "@/lib/format";

type Result = { status: "paid" | "pending" | "failed"; bookingRef?: string; amount?: number };

export function PaymentStatus() {
  const orderId = useSearchParams().get("order_id");
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!orderId) return;
    let cancelled = false;
    let tries = 0;
    const check = async () => {
      try {
        const res = await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ orderId }),
        });
        const r = (await res.json()) as Result;
        if (cancelled) return;
        setResult(r);
        // Banks sometimes take a few seconds to confirm: re-check a few times.
        if (r.status === "pending" && ++tries < 5) window.setTimeout(check, 3000);
      } catch {
        if (!cancelled) setResult({ status: "pending" });
      }
    };
    check();
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const status = !orderId ? "failed" : result?.status;

  const view =
    status === "paid"
      ? { icon: CircleCheck, tone: "text-success", title: "Booking confirmed!", body: "Payment received. Our team will call you shortly to set up nanny interviews, and your GST invoice will be emailed to you." }
      : status === "failed"
        ? { icon: CircleAlert, tone: "text-red-700", title: "Payment not completed", body: "No money was taken for this attempt, or it will be refunded automatically by your bank. You can try booking again." }
        : { icon: Clock, tone: "text-rose-deep", title: result ? "Confirming your payment…" : "Checking your payment…", body: "This usually takes a few seconds. If money was deducted, your booking will be confirmed automatically and we'll call you." };

  const Icon = view.icon;
  return (
    <div className="w-full max-w-md rounded-[24px] border border-line bg-paper p-6 text-center shadow-lift" aria-live="polite">
      <Icon className={`mx-auto size-12 ${view.tone}`} strokeWidth={1.6} aria-hidden="true" />
      <h1 className="mt-4 font-display text-2xl text-plum">{view.title}</h1>
      <p className="mt-2 text-sm text-muted">{view.body}</p>
      {result?.bookingRef && (
        <dl className="mt-5 divide-y divide-line rounded-[16px] border border-line text-left text-sm">
          <div className="flex justify-between px-4 py-2.5">
            <dt className="text-muted">Booking ID</dt>
            <dd className="font-mono font-bold text-plum">{result.bookingRef}</dd>
          </div>
          {status === "paid" && result.amount ? (
            <div className="flex justify-between px-4 py-2.5">
              <dt className="text-muted">Amount paid</dt>
              <dd className="font-bold text-plum">{formatRs(result.amount)}</dd>
            </div>
          ) : null}
        </dl>
      )}
      <Link
        href="/"
        className="mt-6 inline-block rounded-full bg-plum px-5 py-2.5 text-sm font-bold text-milk transition hover:bg-plum/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
      >
        Back to HeyNanny
      </Link>
    </div>
  );
}
