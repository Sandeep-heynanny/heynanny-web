import type { Metadata } from "next";
import { Suspense } from "react";

import { PaymentStatus } from "./PaymentStatus";

export const metadata: Metadata = { title: "Payment status | HeyNanny", robots: { index: false } };

/** Cashfree sends customers here after some payment methods (return_url). */
export default function PaymentStatusPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-milk px-4 py-10">
      <Suspense fallback={null}>
        <PaymentStatus />
      </Suspense>
    </main>
  );
}
