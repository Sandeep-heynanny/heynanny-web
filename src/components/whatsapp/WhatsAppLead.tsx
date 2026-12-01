"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { inputClasses } from "@/components/ui/FormField";
import { whatsappUrl } from "@/config/contact";
import { DEFAULT_LOCATION } from "@/config/nannies";
import { track } from "@/lib/analytics";
import { prepareEnquiry, submitEnquiryThenOpenWhatsApp } from "@/lib/firebase/leads";
import { useBooking } from "@/providers/BookingProvider";
import { useDiscovery } from "@/providers/DiscoveryProvider";

export const CARE_TYPES = [
  "Japa Care (newborn) - 24 hrs live-in",
  "Live-In Nanny - baby 2 months+",
  "Day Nanny - baby 3 months+",
  "Flexi Care (one day)",
] as const;
export type WhatsAppCareType = (typeof CARE_TYPES)[number];

const OPEN_EVENT = "heynanny:whatsapp-open";

/** Open the WhatsApp enquiry panel from any button on the page. */
export function openWhatsAppLead(opts: { careType?: WhatsAppCareType; from?: string } = {}) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: opts }));
}
const WHEN = ["Immediately", "Within 2 weeks", "Within a month", "Just exploring"] as const;

export function WhatsAppIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.48.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.57.94.95-3.48-.22-.36a9.38 9.38 0 0 1-1.44-5.01c0-5.19 4.23-9.42 9.43-9.42a9.37 9.37 0 0 1 6.67 2.77 9.36 9.36 0 0 1 2.76 6.66c0 5.2-4.23 9.42-9.43 9.42zm8.02-17.44A11.27 11.27 0 0 0 12.05.75C5.8.75.72 5.83.72 12.08c0 2 .52 3.95 1.52 5.66L.62 23.25l5.65-1.48a11.3 11.3 0 0 0 5.78 1.47h.01c6.24 0 11.33-5.08 11.33-11.33 0-3.03-1.18-5.87-3.32-8.01z" />
    </svg>
  );
}

/** Empty, or a plausible email address. */
function cleanEmail(raw: string) {
  const e = raw.trim().toLowerCase();
  if (!e) return "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120 ? e : null;
}

/** 10-digit Indian mobile, with or without +91 / 0. */
function cleanPhone(raw: string) {
  const d = raw.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/**
 * Floating WhatsApp button with a short enquiry form. Submitting opens a
 * WhatsApp chat with the details pre-filled, saves the lead for ops, and
 * records a `generate_lead` conversion (method: whatsapp).
 */
export function WhatsAppLead() {
  const { isOpen: bookingOpen } = useBooking();
  const { location } = useDiscovery();
  const detectedArea = location.id === DEFAULT_LOCATION.id ? "" : location.name.replace(/^Near /, "");

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [careType, setCareType] = useState("");
  const [when, setWhen] = useState("");
  const [area, setArea] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [waText, setWaText] = useState<string | null>(null); // set once the enquiry is saved
  const id = useId();
  const areaValue = area ?? (detectedArea === "Your location" ? "" : detectedArea);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const { careType: preset, from } = (e as CustomEvent<{ careType?: string; from?: string }>).detail ?? {};
      if (preset) setCareType(preset);
      track("whatsapp_open", { from: from ?? "button" });
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = cleanPhone(phone);
    if (!name.trim()) return setError("Please enter your name.");
    if (!careType) return setError("Please choose the type of care.");
    if (!areaValue.trim()) return setError("Please enter your area.");
    if (!p) return setError("Please enter a valid 10-digit mobile number.");
    const mail = cleanEmail(email);
    if (mail === null) return setError("Please check your email address.");
    setError(null);

    const lead = { name: name.trim().slice(0, 80), careType, when: when || "Not specified", area: areaValue.trim().slice(0, 120), phone: p, email: mail };
    const text = [
      `Hi HeyNanny Team, I'm ${lead.name} and I'm looking for a caregiver.`,
      `Care type: ${lead.careType}`,
      `Needed: ${lead.when}`,
      `Area: ${lead.area}`,
      `Phone: ${lead.phone}`,
      ...(lead.email ? [`Email: ${lead.email}`] : []),
    ].join("\n");

    setSending(true);
    try {
      // Waits for the Firebase save (up to 10s), then always opens WhatsApp.
      await submitEnquiryThenOpenWhatsApp(lead, "whatsapp_form", whatsappUrl(text));
      track("generate_lead", { method: "whatsapp", care_type: lead.careType, needed: lead.when });
      setWaText(text);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  if (bookingOpen) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (!open) track("whatsapp_open", { from: "floating" });
          setOpen((o) => !o);
        }}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        aria-label={open ? "Close WhatsApp enquiry" : "Enquire on WhatsApp"}
        className="fixed bottom-24 right-4 z-40 grid size-14 place-items-center rounded-full bg-[#25D366] text-white shadow-lift transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum md:bottom-6 md:right-6"
      >
        {open ? <X className="size-6" aria-hidden="true" /> : <WhatsAppIcon className="size-7" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={`${id}-panel`}
            role="dialog"
            aria-label="WhatsApp enquiry"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-x-4 bottom-40 z-40 max-h-[calc(100dvh-12rem)] overflow-y-auto rounded-3xl border border-line bg-paper p-5 shadow-lift sm:inset-x-auto sm:right-6 sm:w-[340px] md:bottom-24"
          >
            {waText !== null ? (
              <div className="py-4 text-center">
                <p className="font-display text-xl text-plum">Thank you!</p>
                <p className="mt-1.5 text-sm text-muted">We&apos;ve received your details and opened WhatsApp. Press send there, and the HeyNanny Team will reply shortly.</p>
                <a
                  href={whatsappUrl(waText)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => track("whatsapp_open", { from: "lead_thanks" })}
                  className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#25D366] font-bold text-white transition hover:bg-[#1fb957]"
                >
                  <WhatsAppIcon className="size-5" />
                  Open WhatsApp again
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setWaText(null);
                  }}
                  className="mt-3 text-sm font-semibold text-plum underline decoration-rose underline-offset-4"
                >
                  Close
                </button>
              </div>
            ) : (
            <>
            <p className="font-display text-lg text-plum">Find a nanny on WhatsApp</p>
            <p className="mt-0.5 text-xs text-muted">Share a few details and the HeyNanny Team will reply on WhatsApp.</p>

            <form onSubmit={submit} onFocus={() => void prepareEnquiry().catch(() => undefined)} noValidate className="mt-4 space-y-3">
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-ink">Your name</span>
                <input
                  className={inputClasses}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Priya"
                  autoComplete="name"
                  maxLength={80}
                  required
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-ink">Type of care</span>
                <select className={inputClasses} value={careType} onChange={(e) => setCareType(e.target.value)} required>
                  <option value="" disabled>
                    Choose care type
                  </option>
                  {CARE_TYPES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-ink">When do you need care?</span>
                <select className={inputClasses} value={when} onChange={(e) => setWhen(e.target.value)}>
                  <option value="">Choose (optional)</option>
                  {WHEN.map((w) => (
                    <option key={w}>{w}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-ink">Your area</span>
                <input
                  className={inputClasses}
                  value={areaValue}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g. HSR Layout"
                  autoComplete="address-level3"
                  maxLength={120}
                  required
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-ink">Mobile number</span>
                <input
                  className={inputClasses}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="10-digit mobile number"
                  maxLength={18}
                  required
                />
              </label>
              <label className="block">
                <span className="mb-1.5 flex items-baseline justify-between text-sm font-semibold text-ink">
                  Email <span className="text-xs font-normal text-muted">Optional</span>
                </span>
                <input
                  className={inputClasses}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  inputMode="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  maxLength={120}
                />
              </label>
              {error && (
                <p role="alert" className="text-xs font-semibold text-red-600">
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={sending}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#25D366] font-bold text-white transition hover:bg-[#1fb957] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
              >
                <WhatsAppIcon className="size-5" />
                {sending ? "Sending…" : "Continue on WhatsApp"}
              </button>
            </form>
            </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
