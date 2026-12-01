"use client";

import { Phone } from "lucide-react";
import { useState } from "react";

import { inputClasses } from "@/components/ui/FormField";
import { CARE_TYPES, WhatsAppIcon } from "@/components/whatsapp/WhatsAppLead";
import { WHATSAPP_NUMBER, whatsappUrl } from "@/config/contact";
import { track } from "@/lib/analytics";
import { prepareEnquiry, submitEnquiryThenOpenWhatsApp } from "@/lib/firebase/leads";

const cleanPhone = (raw: string) => {
  const d = raw.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(d) ? d : null;
};
const cleanEmail = (raw: string) => {
  const e = raw.trim().toLowerCase();
  if (!e) return "";
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120 ? e : null;
};

const CALL_DISPLAY = `+91 ${WHATSAPP_NUMBER.slice(2, 7)} ${WHATSAPP_NUMBER.slice(7)}`;

/**
 * "Contact us" on the Google landing page. Opens WhatsApp with the details
 * and sends the enquiry to /api/leads (Firestore + Kylas CRM).
 */
export function ContactSection({ tone = "dark" }: { tone?: "dark" | "light" }) {
  const dark = tone === "dark";
  const [name, setName] = useState("");
  const [careType, setCareType] = useState("");
  const [area, setArea] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [waText, setWaText] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const p = cleanPhone(phone);
    if (!name.trim()) return setError("Please enter your name.");
    if (!careType) return setError("Please choose the type of care.");
    if (!area.trim()) return setError("Please enter your area.");
    if (!p) return setError("Please enter a valid 10-digit mobile number.");
    const mail = cleanEmail(email);
    if (mail === null) return setError("Please check your email address.");
    setError(null);

    const lead = { name: name.trim().slice(0, 80), careType, when: "Not specified", area: area.trim().slice(0, 120), phone: p, email: mail };
    const text = [
      `Hi HeyNanny Team, I'm ${lead.name} and I'm looking for a caregiver.`,
      `Care type: ${lead.careType}`,
      `Area: ${lead.area}`,
      `Phone: ${lead.phone}`,
      ...(lead.email ? [`Email: ${lead.email}`] : []),
    ].join("\n");
    setSending(true);
    try {
      // Waits for the Firebase save (up to 10s), then always opens WhatsApp.
      await submitEnquiryThenOpenWhatsApp(lead, "contact_form", whatsappUrl(text));
      track("generate_lead", { method: "contact_form", care_type: lead.careType, page: "seo_landing" });
      setWaText(text);
      setSent(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  return (
    <section id="contact" aria-labelledby="contact-title" className={`scroll-mt-20 py-12 md:py-16 ${dark ? "bg-plum text-milk" : "bg-milk text-ink"}`}>
      <div className="mx-auto grid max-w-[1100px] gap-8 px-4 sm:px-6 md:grid-cols-[1fr_1.05fr] lg:px-8">
        <div>
          <p className={`text-xs font-bold uppercase tracking-[0.18em] ${dark ? "text-footstep" : "text-rose-deep"}`}>Contact us</p>
          <h2 id="contact-title" className={`mt-2 font-display text-[2rem] leading-tight sm:text-[2.4rem] ${dark ? "" : "text-plum"}`}>
            Talk to us about your family&apos;s needs
          </h2>
          <p className={`mt-3 max-w-md text-[0.98rem] leading-relaxed ${dark ? "text-milk/80" : "text-ink/80"}`}>
            Tell us what kind of help you need and where you live. The HeyNanny Team replies on WhatsApp, usually within a few hours, and
            shortlists caregivers for you to meet on a video call.
          </p>
          <ul className="mt-6 space-y-3 text-sm">
            <li>
              <a href={`tel:+${WHATSAPP_NUMBER}`} className={`inline-flex items-center gap-3 font-semibold ${dark ? "hover:text-blush" : "text-plum hover:text-rose-deep"}`} onClick={() => track("call_click", { from: "seo_landing" })}>
                <span className={`grid size-10 place-items-center rounded-full ${dark ? "bg-plum-soft" : "bg-plum text-milk"}`}>
                  <Phone className="size-4" aria-hidden="true" />
                </span>
                Call {CALL_DISPLAY}
              </a>
            </li>
            <li>
              <a
                href={whatsappUrl("Hi HeyNanny Team, I'm looking for a nanny.")}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-3 font-semibold ${dark ? "hover:text-blush" : "text-plum hover:text-rose-deep"}`}
                onClick={() => track("whatsapp_open", { from: "seo_landing_contact" })}
              >
                <span className="grid size-10 place-items-center rounded-full bg-[#25D366]">
                  <WhatsAppIcon className="size-5" />
                </span>
                WhatsApp {CALL_DISPLAY}
              </a>
            </li>
          </ul>
          <p className={`mt-6 text-xs ${dark ? "text-milk/60" : "text-muted"}`}>Serving Bengaluru, Hyderabad and Delhi NCR.</p>
        </div>

        <div className={`rounded-[26px] bg-paper p-5 text-ink sm:p-7 ${dark ? "shadow-lift" : "border border-line shadow-soft"}`}>
          {sent ? (
            <div className="py-6 text-center">
              <p className="font-display text-2xl text-plum">Thank you!</p>
              <p className="mt-2 text-sm text-muted">
                We&apos;ve received your details and opened WhatsApp. Press send there, and the HeyNanny Team will get back to you shortly.
              </p>
              <a
                href={whatsappUrl(waText)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track("whatsapp_open", { from: "seo_landing_thanks" })}
                className="mx-auto mt-5 flex h-12 max-w-xs items-center justify-center gap-2 rounded-full bg-[#25D366] font-bold text-white transition hover:bg-[#1fb957]"
              >
                <WhatsAppIcon className="size-5" />
                Open WhatsApp again
              </a>
              <button type="button" onClick={() => setSent(false)} className="mt-5 text-sm font-semibold text-plum underline decoration-rose underline-offset-4">
                Send another enquiry
              </button>
            </div>
          ) : (
            <form onSubmit={submit} onFocus={() => void prepareEnquiry().catch(() => undefined)} noValidate className="space-y-4">
              <p className="font-display text-xl text-plum">Request a call back</p>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">Your name</span>
                <input className={inputClasses} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya" autoComplete="name" maxLength={80} required />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">Type of care</span>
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
                <span className="mb-1.5 block text-sm font-semibold">Your area</span>
                <input className={inputClasses} value={area} onChange={(e) => setArea(e.target.value)} placeholder="e.g. HSR Layout" autoComplete="address-level3" maxLength={120} required />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">Mobile number</span>
                <input className={inputClasses} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="10-digit mobile number" maxLength={18} required />
              </label>
              <label className="block">
                <span className="mb-1.5 flex items-baseline justify-between text-sm font-semibold">
                  Email <span className="text-xs font-normal text-muted">Optional</span>
                </span>
                <input className={inputClasses} type="email" value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email" autoComplete="email" placeholder="you@example.com" maxLength={120} />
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
                {sending ? "Sending…" : "Send on WhatsApp"}
              </button>
              <p className="text-center text-xs text-muted">We only use your number to reply to your enquiry.</p>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
