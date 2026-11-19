"use client";

import type { Analytics } from "firebase/analytics";

import { getBookableService, getPlan } from "@/config/services";
import { initAnalytics } from "@/lib/firebase/client";

/**
 * Google Analytics (via Firebase) event helpers.
 *
 * RULE: never send personal data (names, phones, emails, addresses, child
 * details) to Analytics — only IDs of services/plans, steps and sources.
 *
 * Funnel:
 *   view_plans → select_plan → begin_booking → form_progress (×5 sections)
 *   → begin_checkout → add_payment_info → purchase | payment_failed
 *   booking_abandoned fires when the booking drawer closes (or the page is
 *   left) before a booking is confirmed.
 *
 * Lead source: share links with ?lead=<name> (e.g. ?lead=instagram,
 * ?lead=whatsapp_group_hsr). It's remembered on the device for 30 days and
 * attached to every event as `lead_source` (and saved on bookings), so you
 * can see which channel brings visitors, leads and bookings. A newer ?lead=
 * replaces the old one. Standard utm_source links are used as a fallback.
 *
 * While payments are in DEMO mode the success event is `demo_purchase`, so
 * fake bookings never show up as revenue. Switch DEMO_PAYMENTS off when
 * Razorpay is live and it becomes the standard `purchase` event.
 */
export const DEMO_PAYMENTS = false;

export type BookingSource =
  | "app"
  | "hero"
  | "header"
  | "mobile_bar"
  | "mobile_menu"
  | "service_card"
  | "plan_card"
  | "nanny_profile"
  | "reassurance"
  | "final_cta"
  | "landing_page";

/** Form sections, in order. (The plan itself is covered by select_plan / begin_booking.) */
export type FormSection = "schedule" | "child" | "contact" | "address";
export const FORM_SECTIONS: readonly FormSection[] = ["schedule", "child", "contact", "address"];

type Params = Record<string, string | number | boolean | undefined | Record<string, unknown>[]>;

/* ---------------- lead source (?lead=instagram) ---------------- */

const LEAD_KEY = "heynanny:lead";
const LEAD_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function cleanLead(value: string | null) {
  if (!value) return null;
  const v = value.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "_").slice(0, 40);
  return v || null;
}

/** Reads ?lead= (or utm_source) from the current URL and remembers it. Returns the value from the URL, if any. */
export function captureLeadSource(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const fromUrl = cleanLead(params.get("lead")) ?? cleanLead(params.get("utm_source"));
  if (fromUrl) {
    try {
      window.localStorage.setItem(LEAD_KEY, JSON.stringify({ v: fromUrl, t: Date.now() }));
    } catch {
      /* storage blocked: still used for this page view below */
    }
    memoLead = fromUrl;
  }
  return fromUrl;
}

let memoLead: string | null = null;

/** The visitor's lead source, e.g. "instagram", or null if they came without one. */
export function getLeadSource(): string | null {
  if (memoLead) return memoLead;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LEAD_KEY);
    if (!raw) return null;
    const { v, t } = JSON.parse(raw) as { v?: string; t?: number };
    if (!v || !t || Date.now() - t > LEAD_TTL_MS) return null;
    memoLead = v;
    return v;
  } catch {
    return null;
  }
}

let analyticsPromise: Promise<Analytics | null> | null = null;
function analytics() {
  analyticsPromise ??= initAnalytics()
    .then(async (a) => {
      // User-scoped too, so every GA report can be split by lead source.
      const lead = getLeadSource();
      if (a && lead) (await import("firebase/analytics")).setUserProperties(a, { lead_source: lead });
      return a;
    })
    .catch(() => null);
  return analyticsPromise;
}

/** Send to GA DebugView in development, or on any page opened with ?ga_debug=1. */
function debugMode() {
  if (typeof window === "undefined") return false;
  return process.env.NODE_ENV !== "production" || new URLSearchParams(window.location.search).has("ga_debug");
}

export function track(event: string, params: Params = {}) {
  if (typeof window === "undefined") return;
  const clean: Params = Object.fromEntries(
    Object.entries({ lead_source: getLeadSource() ?? "none", ...params } as Params).filter(([, v]) => v !== undefined && v !== ""),
  );
  if (debugMode()) clean.debug_mode = true;
  void analytics().then(async (a) => {
    if (!a) return;
    const { logEvent } = await import("firebase/analytics");
    logEvent(a, event, clean);
  });
}

/** Service/plan fields shared by booking events, plus GA4 ecommerce `items`. */
export function planParams(serviceId?: string, planId?: string, careType?: string): Params {
  const service = getBookableService(serviceId);
  const plan = getPlan(service, planId);
  if (!service) return {};
  return {
    service_id: service.id,
    plan_id: plan?.id,
    care_type: careType || undefined,
    currency: "INR",
    value: plan?.price,
    items: plan
      ? [
          {
            item_id: `${service.id}:${plan.id}`,
            item_name: `${service.name} – ${plan.label}`,
            item_category: service.name,
            item_variant: careType || undefined,
            price: plan.price,
            quantity: 1,
          },
        ]
      : undefined,
  };
}

/* ---------------- booking session (form progress + abandonment) ---------------- */

type BookingSession = {
  active: boolean;
  completed: boolean;
  sections: Set<FormSection>;
  step: string; // details | auth | payment | processing | success
  context: Params; // service/plan of the booking, for abandonment reports
};

const session: BookingSession = { active: false, completed: false, sections: new Set(), step: "details", context: {} };

function furthestSection() {
  let last: FormSection | "none" = "none";
  for (const s of FORM_SECTIONS) if (session.sections.has(s)) last = s;
  return last;
}

/** Called when the booking drawer opens. */
export function startBookingSession(source: BookingSource | undefined, context: Params) {
  // Re-opening after an abandoned attempt starts a fresh session.
  session.active = true;
  session.completed = false;
  session.sections = new Set();
  session.step = "details";
  session.context = context;
  track("begin_booking", { source: source ?? "unknown", ...context, items: undefined });
}

export function updateBookingContext(context: Params) {
  session.context = context;
}

export function setBookingStep(step: string) {
  session.step = step;
}

/** Fires form_progress once per section per booking session. */
export function markSectionComplete(section: FormSection) {
  if (!session.active || session.sections.has(section)) return;
  session.sections.add(section);
  track("form_progress", {
    section,
    section_index: FORM_SECTIONS.indexOf(section) + 1,
    ...session.context,
    items: undefined,
  });
}

/** Marks every section that the current form values already complete (e.g. a restored draft). */
export function checkFormSections(v: {
  date?: string;
  children?: { ageGroup?: string }[];
  name?: string;
  phone?: string;
  email?: string;
  addressLine1?: string;
  pincode?: string;
}) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(v.date ?? "")) markSectionComplete("schedule");
  if (v.children?.length && v.children.every((c) => c?.ageGroup)) markSectionComplete("child");
  const digits = (v.phone ?? "").replace(/[\s-]/g, "").replace(/^(\+91|0)/, "");
  if ((v.name ?? "").trim() && /^[6-9]\d{9}$/.test(digits) && /^\S+@\S+\.\S+$/.test(v.email ?? "")) markSectionComplete("contact");
  if ((v.addressLine1 ?? "").trim() && /^[1-9]\d{5}$/.test((v.pincode ?? "").trim())) markSectionComplete("address");
}

export function completeBookingSession() {
  session.completed = true;
  session.active = false;
}

/** Drawer closed (or page left) before the booking was confirmed. */
export function abandonBookingSession(exit: "closed" | "page_left") {
  if (!session.active || session.completed) return;
  session.active = false;
  track("booking_abandoned", {
    exit,
    last_step: session.step,
    furthest_section: furthestSection(),
    sections_completed: session.sections.size,
    ...session.context,
    items: undefined,
  });
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => abandonBookingSession("page_left"));
}
