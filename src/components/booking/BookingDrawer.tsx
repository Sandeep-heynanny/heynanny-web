"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { isAgeGroupAllowed } from "@/config/content";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { FormProvider, useForm, useWatch } from "react-hook-form";

import { AuthStep } from "@/components/booking/AuthStep";
import { BOOKING_FORM_ID, BookingForm } from "@/components/booking/BookingForm";
import { BookingSuccess } from "@/components/booking/BookingSuccess";
import { PaymentStep } from "@/components/booking/PaymentStep";
import { Button } from "@/components/ui/Button";
import { CloseButton, Drawer } from "@/components/ui/Drawer";
import { FootstepLoader } from "@/components/ui/FootstepLoader";
import { DEFAULT_SERVICE_ID, defaultCareType, getBookableService, getPlan } from "@/config/services";
import { bookingSchema, defaultBookingValues, type BookingFormValues, type BookingInput } from "@/lib/booking-schema";
import {
  abandonBookingSession,
  completeBookingSession,
  DEMO_PAYMENTS,
  planParams,
  setBookingStep,
  checkFormSections,
  startBookingSession,
  track,
} from "@/lib/analytics";
import { createPendingBooking } from "@/lib/firebase/bookings";
import { updateProfileContact } from "@/lib/firebase/users";
import { formatRs } from "@/lib/format";
import { PAYMENTS_ENABLED, payWithCashfree } from "@/lib/payments";
import { priceFor } from "@/lib/pricing";
import { useAuth } from "@/providers/AuthProvider";
import { useDiscovery } from "@/providers/DiscoveryProvider";
import type { OpenRequest } from "@/providers/BookingProvider";
import type { Booking } from "@/types/booking";
import type { BookableServiceId } from "@/types/service";


type Step = "details" | "auth" | "payment" | "processing" | "success";

const DRAFT_KEY = "heynanny:booking-draft:v3";

const STEP_ORDER: Record<Step, number> = { details: 0, auth: 1, payment: 2, processing: 3, success: 4 };

/** Steps slide like pages: forward enters from the right, back enters from the left. */
const stepVariants = {
  enter: (dir: number) => ({ opacity: 0, x: 16 * dir }),
  center: { opacity: 1, x: 0 },
  exit: (dir: number) => ({ opacity: 0, x: -16 * dir }),
};

const processingCopy = (paying: boolean) => paying
  ? ["Confirming your payment…", "Securing your booking…", "Preparing your invoice…"]
  : ["Sending your request…", "Saving your details…", "Almost done…"];

export function BookingDrawer({ open, onClose, request }: { open: boolean; onClose: () => void; request: OpenRequest }) {
  const { user, signOut, getRequestUid } = useAuth();
  const { coords, location: detected } = useDiscovery();
  const form = useForm<BookingFormValues, unknown, BookingInput>({
    resolver: zodResolver(bookingSchema),
    defaultValues: defaultBookingValues(DEFAULT_SERVICE_ID),
    mode: "onTouched",
  });
  const { handleSubmit, reset, setValue, getValues, control, formState } = form;

  const [nav, setNav] = useState<{ step: Step; dir: 1 | -1 }>({ step: "details", dir: 1 });
  const step = nav.step;
  const setStep = (next: Step) => {
    setBookingStep(next);
    setNav((prev) => ({ step: next, dir: STEP_ORDER[next] >= STEP_ORDER[prev.step] ? 1 : -1 }));
  };
  const [validated, setValidated] = useState<BookingInput | null>(null);
  const [confirmed, setConfirmed] = useState<Booking | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [showErrorSummary, setShowErrorSummary] = useState(false);
  const [processingIndex, setProcessingIndex] = useState(0);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  /** "The nanny's salary is paid separately" ticked (plans with a salary; Sandeep, 2026-11-29). */
  const [salaryAck, setSalaryAck] = useState(false);
  const [salaryAckError, setSalaryAckError] = useState(false);
  /** Plans with a nanny salary need the box ticked before paying or requesting. */
  const salaryAckMissing = () => {
    if (!service?.nannySalary || salaryAck) return false;
    setSalaryAckError(true);
    return true;
  };
  const restored = useRef(false);
  const pendingBooking = useRef<{ key: string; id: string } | null>(null);

  // Restore a draft from this browser session.
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const draft = readDraft();
    if (draft?.serviceId && getBookableService(draft.serviceId)) {
      reset({ ...defaultBookingValues(draft.serviceId as BookableServiceId), ...draft });
    }
  }, [reset]);

  useEffect(
    () =>
      form.subscribe({
        formState: { values: true },
        callback: ({ values }) => writeDraft(values),
      }),
    [form],
  );

  // Apply the service / nanny from the button that opened the drawer.
  useEffect(() => {
    if (request.nonce === 0) return;
    if (request.serviceId && getValues("serviceId") !== request.serviceId) {
      const next = getBookableService(request.serviceId);
      setValue("serviceId", request.serviceId, { shouldDirty: true });
      setValue("planId", next?.plans[0]?.id ?? "", { shouldDirty: true });
      setValue("careType", defaultCareType(next), { shouldDirty: true });
      getValues("children").forEach((c, i) => {
        if (request.serviceId === "japa") setValue(`children.${i}.ageGroup`, "0-6m");
        else if (!isAgeGroupAllowed(request.serviceId, c.ageGroup, defaultCareType(next))) setValue(`children.${i}.ageGroup`, "");
      });
    }
    if (request.planId && getPlan(getBookableService(getValues("serviceId")), request.planId)) {
      setValue("planId", request.planId, { shouldDirty: true });
    }
    if (request.nannyId) setValue("preferredNannyId", request.nannyId, { shouldDirty: true });
    // GPS position detected on the home page (only if the customer allowed it).
    if (coords && !getValues("location")) setValue("location", coords, { shouldDirty: true });
    // Analytics: booking started, with the service/plan the drawer actually shows.
    startBookingSession(request.source, planParams(getValues("serviceId"), getValues("planId"), getValues("careType")));
    checkFormSections(getValues()); // count sections already filled from a saved draft
  }, [request, getValues, setValue, coords]);

  // Prefill the city from the detected location while the field still has the default.
  useEffect(() => {
    if (!request || !detected.city) return;
    const city = getValues("city")?.trim();
    if (!city || city === "Bangalore") setValue("city", detected.city, { shouldDirty: true });
  }, [request, detected.city, getValues, setValue]);

  // Rotate processing copy.
  useEffect(() => {
    if (step !== "processing") return;
    const t = window.setInterval(() => setProcessingIndex((i) => (i + 1) % 3), 800);
    return () => window.clearInterval(t);
  }, [step]);

  const [serviceId, planId] = useWatch({ control, name: ["serviceId", "planId"] });
  const service = getBookableService(serviceId);
  const plan = getPlan(service, planId);
  const couponCode = useWatch({ control, name: "couponCode" });
  const price = plan ? priceFor(service, plan, couponCode) : null;
  // Flexi Care pays its starting price online too; any distance difference is settled by the team.
  const payOnline = PAYMENTS_ENABLED;
  const PROCESSING_COPY = processingCopy(payOnline);
  const errorCount = Object.keys(formState.errors).filter((k) => k !== "root").length;

  const onValid = (data: BookingInput) => {
    track("begin_checkout", planParams(data.serviceId, data.planId, data.careType));
    setValidated(data);
    setShowErrorSummary(false);
    // No sign-in step: requests and payments use a silent (anonymous) account.
    setStep("payment");
  };

  /** Payments on: save the booking, then pay with Cashfree (amount set by the server). */
  const pay = async () => {
    if (!validated || salaryAckMissing()) return;
    setPayError(null);
    setProcessingIndex(0);
    setStep("processing");
    const params = planParams(validated.serviceId, validated.planId, validated.careType);
    track("add_payment_info", { ...params, payment_type: "cashfree" });

    // 1) Save the booking as "pending" in Firestore (reused if the payment is retried).
    let uid: string;
    let bookingId: string;
    try {
      uid = await getRequestUid();
      const key = `${uid}:${JSON.stringify(validated)}`;
      if (pendingBooking.current?.key === key) {
        bookingId = pendingBooking.current.id;
      } else {
        bookingId = await createPendingBooking(validated, uid);
        pendingBooking.current = { key, id: bookingId };
        if (user) updateProfileContact(user.uid, { name: validated.name, phone: validated.phone }).catch(() => undefined);
      }
    } catch {
      setPayError("We couldn't save your booking. Please check your connection and try again.");
      track("payment_failed", { ...params, reason: "booking_save_failed" });
      setStep("payment");
      return;
    }

    // 2) Cashfree checkout (popup) + server-side verification.
    try {
      const outcome = await payWithCashfree(bookingId, {
        onCheckoutOpen: () => setCheckoutOpen(true),
        onCheckoutClose: () => setCheckoutOpen(false),
      });
      if (outcome.status === "cancelled" || outcome.status === "failed") {
        setPayError(outcome.message);
        track("payment_failed", { ...params, reason: outcome.status });
        setStep("payment");
        return;
      }
      const paid = outcome.status === "paid";
      const booking = toRequestedBooking(validated, uid, bookingId, paid ? outcome.amount : price?.total ?? 0, paid);
      pendingBooking.current = null;
      if (paid) {
        track(DEMO_PAYMENTS ? "demo_purchase" : "purchase", {
          ...params,
          transaction_id: booking.id,
          value: booking.pricing.subtotal - booking.pricing.discount,
          tax: booking.pricing.taxes,
          coupon: booking.pricing.couponCode ?? undefined,
        });
      }
      completeBookingSession();
      setConfirmed(booking);
      setStep("success");
      clearDraft();
      const v = getValues();
      reset({
        ...defaultBookingValues(DEFAULT_SERVICE_ID),
        name: v.name,
        phone: v.phone,
        email: v.email,
        addressLine1: v.addressLine1,
        city: v.city,
        pincode: v.pincode,
      });
    } catch {
      setPayError("Payment failed. Please try again.");
      track("payment_failed", { ...params, reason: "payment_error" });
      setStep("payment");
    }
  };

  /** Payments off: save the request to Firestore and show the confirmation. */
  const requestBooking = async () => {
    if (!validated || salaryAckMissing()) return;
    setPayError(null);
    setProcessingIndex(0);
    setStep("processing");
    const params = planParams(validated.serviceId, validated.planId, validated.careType);
    try {
      const uid = await getRequestUid();
      const bookingId = await createPendingBooking(validated, uid);
      // Only signed-in customers have a users/{uid} profile to update.
      if (user) updateProfileContact(user.uid, { name: validated.name, phone: validated.phone }).catch(() => undefined);
      const total = price?.total ?? 0;
      track("generate_lead", { ...params, transaction_id: bookingId, value: price ? price.serviceFee - price.discount : 0, currency: "INR", coupon: price?.couponCode ?? undefined });
      completeBookingSession();
      setConfirmed(toRequestedBooking(validated, uid, bookingId, total, false));
      setStep("success");
      clearDraft();
      const v = getValues();
      reset({
        ...defaultBookingValues(DEFAULT_SERVICE_ID),
        name: v.name,
        phone: v.phone,
        email: v.email,
        addressLine1: v.addressLine1,
        city: v.city,
        pincode: v.pincode,
      });
    } catch {
      setPayError("We couldn't send your request. Please check your connection and try again.");
      track("payment_failed", { ...params, reason: "request_save_failed" });
      setStep("payment");
    }
  };

  const handleClose = () => {
    if (step === "processing") return; // don't interrupt a payment
    if (step !== "success") abandonBookingSession("closed");
    onClose();
    setSalaryAck(false);
    setSalaryAckError(false);
    if (step === "success") {
      window.setTimeout(() => {
        setConfirmed(null);
        setStep("details");
      }, 260);
    } else if (step !== "details") {
      window.setTimeout(() => setStep("details"), 260);
    }
  };

  const title =
    step === "success" ? (confirmed?.payment.status === "paid" ? "Booking confirmed" : "Request received") : step === "auth" ? "Sign in to continue" : `Book ${service?.name ?? "a Nanny"}`;

  const header = (
    <div className="px-6 pb-3 pt-5">
      <div className="flex items-center gap-2">
        {(step === "auth" || step === "payment") && (
          <button
            type="button"
            onClick={() => setStep("details")}
            aria-label="Back to booking details"
            className="-ml-2 grid size-10 place-items-center rounded-full text-plum hover:bg-plum/5 focus-visible:outline-2 focus-visible:outline-plum"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </button>
        )}
        <p aria-hidden="true" className="flex-1 truncate font-display text-[1.45rem] leading-tight text-plum">
          {step === "success" ? "" : step === "auth" ? "Sign in" : step === "payment" ? (payOnline ? "Payment" : "Review") : `Book ${service?.name ?? "a Nanny"}`}
        </p>
        {step !== "processing" && <CloseButton onClick={handleClose} label="Close booking" />}
      </div>
      {step === "details" && service && (
        <div className="mt-3 flex items-center gap-4">
          <Image src={service.image.src} alt={service.image.alt} width={96} height={96} className="size-16 rounded-2xl bg-blush object-cover sm:size-20" />
          <div>
            <p className="font-bold text-plum">{service.name}</p>
            <p className="mt-0.5 text-xs text-muted">{service.tagline}</p>
            {service.price !== undefined && (
              <p className="mt-1 text-base font-bold text-plum">
                {service.priceFrom ? "From " : ""}
                {formatRs(service.price, false)}
                <span className="ml-1 text-xs font-medium text-muted">+ 18% GST</span>
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );

  let footer: React.ReactNode = undefined;
  if (step === "details") {
    footer = (
      <div className="space-y-3">
        {showErrorSummary && errorCount > 0 && (
          <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
            Please fix {errorCount} highlighted {errorCount === 1 ? "field" : "fields"}.
          </p>
        )}
        <div className="flex items-center justify-between gap-4">
          <div aria-live="polite" aria-atomic="true">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{service?.quoteOnly ? "Starts at" : "Total"}</p>
            <p className="whitespace-nowrap text-lg font-bold tabular-nums text-plum sm:text-xl">{price ? formatRs(price.total) : "—"}</p>
          </div>
          <Button type="submit" form={BOOKING_FORM_ID} size="lg" arrow className="h-12 px-5 text-[0.95rem] sm:h-14 sm:px-6">
            {payOnline ? "Proceed to Payment" : "Continue"}
          </Button>
        </div>
      </div>
    );
  } else if (step === "payment" && price) {
    footer = payOnline ? (
      <Button size="lg" arrow className="w-full" onClick={pay}>
        Pay {formatRs(price.total)} securely
      </Button>
    ) : (
      <Button size="lg" arrow className="w-full" onClick={requestBooking}>
        Request booking
      </Button>
    );
  }

  return (
    <FormProvider {...form}>
      <Drawer open={open} onClose={handleClose} title={title} header={header} footer={footer} dismissible={step !== "processing"} suspended={checkoutOpen}>
        <AnimatePresence mode="wait" initial={false} custom={nav.dir}>
          <motion.div
            key={step}
            custom={nav.dir}
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: "spring", bounce: 0, duration: 0.3 }}
            className="min-h-full"
          >
            {step === "details" && <BookingForm onSubmit={handleSubmit(onValid, () => setShowErrorSummary(true))} />}

            {step === "auth" && (
              <AuthStep
                defaultEmail={validated?.email ?? ""}
                defaultName={validated?.name ?? ""}
                onAuthenticated={() => setStep("payment")}
              />
            )}

            {step === "payment" && service && plan && price && (
              <PaymentStep
                values={getValues()}
                service={service}
                plan={plan}
                price={price}
                userEmail={user?.email ?? ""}
                error={payError}
                requestOnly={!payOnline}
                salaryAck={salaryAck}
                salaryAckError={salaryAckError}
                onSalaryAck={(v) => {
                  setSalaryAck(v);
                  if (v) setSalaryAckError(false);
                }}
                onCouponChange={(code) => {
                  setValue("couponCode", code ?? "", { shouldDirty: true });
                  setValidated((v) => (v ? { ...v, couponCode: code ?? undefined } : v));
                }}
                onSignOut={async () => {
                  await signOut();
                  setStep("auth");
                }}
              />
            )}

            {step === "processing" && (
              <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
                <FootstepLoader size="md" />
                <p aria-live="polite" className="font-display text-xl text-plum">
                  {PROCESSING_COPY[processingIndex]}
                </p>
                <p className="text-sm text-muted">Please don&apos;t close this window.</p>
              </div>
            )}

            {step === "success" && confirmed && (
              <BookingSuccess booking={confirmed} onDone={handleClose} requestOnly={confirmed.payment.status !== "paid"} />
            )}
          </motion.div>
        </AnimatePresence>
      </Drawer>
    </FormProvider>
  );
}

function readDraft(): Partial<BookingFormValues> | null {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Partial<BookingFormValues>) : null;
  } catch {
    return null;
  }
}

function writeDraft(values: BookingFormValues) {
  try {
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(values));
  } catch {
    /* storage unavailable — in-memory state still works */
  }
}

function clearDraft() {
  try {
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

/** The confirmation-screen shape for a booking request (no payment taken). */
function toRequestedBooking(input: BookingInput, userId: string, firestoreId: string, total: number, paid: boolean): Booking {
  const now = new Date().toISOString();
  const plan = getPlan(getBookableService(input.serviceId), input.planId);
  const price = plan ? priceFor(getBookableService(input.serviceId), plan, input.couponCode) : null;
  return {
    id: `NAN-${input.date.slice(0, 4)}-${firestoreId.slice(0, 6).toUpperCase()}`,
    userId,
    customer: { name: input.name, email: input.email, phone: input.phone },
    serviceId: input.serviceId,
    planId: input.planId,
    nannyId: input.preferredNannyId || undefined,
    bookingDetails: {
      date: input.date,
      startTime: input.startTime,
      careType: input.careType || undefined,
      children: input.children,
      address: { line1: input.addressLine1, city: input.city, pincode: input.pincode },
      notes: input.notes,
    },
    pricing: { subtotal: price?.serviceFee ?? 0, taxes: price?.gst ?? 0, discount: price?.discount ?? 0, couponCode: price?.couponCode ?? null, totalAmount: total, currency: "INR" },
    payment: { provider: "cashfree", status: paid ? "paid" : "pending" },
    invoice: { emailStatus: "pending", whatsappStatus: "pending" },
    status: paid ? "confirmed" : "pending",
    createdAt: now,
    updatedAt: now,
  };
}
