import type { BookableServiceId, Service, ServiceId } from "@/types/service";

/**
 * Service catalogue. ORDER MATTERS: this is the order shown on the site.
 *
 * Prices come from the HeyNanny price list (investor deck, Oct 2026) and are
 * EXCLUSIVE of 18% GST, which is added at checkout (see lib/pricing.ts).
 * The server must recalculate the amount before creating a Razorpay order;
 * these values are display-only on the client.
 */
export const GST_RATE = 0.18;

export const SERVICES: readonly Service[] = [
  {
    id: "baby-care",
    name: "Baby Care",
    shortDescription: "Reliable and loving care for your little one, so you can focus on what matters most.",
    tagline: "Reliable care for your little one, at every step.",
    // PLACEHOLDER illustration — replace with a real Baby Care photo before launch.
    image: { src: "/assets/services/baby-care.svg", alt: "Illustration of a caregiver playing with a toddler" },
    price: 7999,
    priceFrom: true,
    available: true,
    planLabel: "Choose your plan",
    plans: [
      { id: "hello", label: "Hello", detail: "1 month", blurb: "A great way to get started with trusted care.", price: 7999 },
      { id: "together", label: "Together", detail: "3 months", blurb: "More time for stronger bonds and greater comfort.", price: 9999 },
      { id: "family", label: "Family", detail: "6 months", blurb: "Consistent care for your baby's development.", price: 15999 },
      { id: "forever", label: "Forever", detail: "12 months", blurb: "Long-term care for a happier, healthier tomorrow.", price: 29999 },
    ],
    // Day Nanny works with every plan; Live-In Nanny only with the 6- and 12-month plans.
    careTypes: [
      { id: "day", label: "Day Nanny" },
      { id: "live-in", label: "Live-In Nanny", planIds: ["family", "forever"] },
    ],
  },
  {
    id: "japa",
    name: "Japa Care",
    shortDescription: "Specialised care for new mothers and newborns during the most important early days.",
    tagline: "Specialised care for new mothers and newborns.",
    // PLACEHOLDER illustration — replace with a real Japa Care photo before launch.
    image: { src: "/assets/services/japa-care.svg", alt: "Illustration of a caregiver cradling a swaddled newborn" },
    price: 16999,
    priceFrom: true,
    available: true,
    planLabel: "Choose your plan",
    plans: [
      { id: "comfort", label: "Comfort", detail: "3 months", blurb: "Expert support during your most important days.", price: 16999 },
      { id: "complete", label: "Complete", detail: "6 months", blurb: "Extended support for a confident postpartum journey.", price: 24999 },
    ],
  },
  {
    id: "flexi",
    name: "Flexi Care",
    shortDescription:
      "Need a helping hand for just one day? Convenient, short-duration childcare support without a long-term service plan.",
    tagline: "Flexible childcare, whenever you need it.",
        image: { src: "/assets/services/on-demand.svg", alt: "Illustration of a calendar and clock for flexible care" },
    price: 2000,
    priceFrom: true,
    available: true,
    quoteOnly: true,
    planIsCareType: true,
    priceNote: "Rs. 2,000 - 3,500 + GST per day, depending on distance and service location. The final price is confirmed before booking.",
    planLabel: "Choose type of care for the day",
    plans: [
      { id: "day", label: "Day Nanny", detail: "1 day · daytime hours", blurb: "Daytime childcare at your home.", price: 2000, priceMax: 3500 },
      { id: "live-in", label: "Live-In Nanny", detail: "1 day · stays with your family", blurb: "Round-the-clock care for the day.", price: 2000, priceMax: 3500 },
      { id: "japa", label: "Japa Nanny", detail: "1 day · mother & newborn", blurb: "Newborn and postnatal support for the day.", price: 2000, priceMax: 3500 },
    ],
  },
  {
    id: "elderly",
    name: "Elderly Care",
    shortDescription: "Compassionate, professional care helping your loved ones live with dignity and joy.",
    tagline: "Compassionate care for your loved ones.",
    image: { src: "/assets/services/elderly-care.svg", alt: "Illustration of a caregiver bringing tea to an elderly woman in an armchair" },
    priceFrom: false,
    badge: "Coming Soon",
    available: false,
    planLabel: "Plan",
    plans: [],
  },
] as const;

export const BOOKABLE_SERVICES = SERVICES.filter(
  (s): s is Service & { id: BookableServiceId } => s.available && s.plans.length > 0,
);

export const BOOKABLE_SERVICE_IDS = BOOKABLE_SERVICES.map((s) => s.id) as [
  BookableServiceId,
  ...BookableServiceId[],
];

export const DEFAULT_SERVICE_ID: BookableServiceId = "baby-care";

export function getService(id: ServiceId | string | undefined | null): Service | undefined {
  return SERVICES.find((s) => s.id === id);
}

export function getBookableService(id: string | undefined | null) {
  return BOOKABLE_SERVICES.find((s) => s.id === id);
}

export function isCareTypeAllowed(
  service: Service | undefined,
  careTypeId: string | undefined | null,
  planId: string | undefined | null,
): boolean {
  const care = service?.careTypes?.find((c) => c.id === careTypeId);
  if (!care) return false;
  return !care.planIds || (planId != null && care.planIds.includes(planId));
}

/** The care type a service + plan starts with (Flexi Care: the plan itself). */
export function defaultCareType(service: Service | undefined, planId?: string | null): string {
  if (!service) return "";
  if (service.planIsCareType) return planId ?? service.plans[0]?.id ?? "";
  return service.careTypes?.[0]?.id ?? "";
}

/** Care types available for a plan, e.g. ["Day Nanny", "Live-In Nanny"]. */
export function careTypesForPlan(service: Service, planId: string) {
  return (service.careTypes ?? []).filter((c) => !c.planIds || c.planIds.includes(planId));
}

export function getPlan(service: Service | undefined, planId: string | undefined | null) {
  return service?.plans.find((p) => p.id === planId);
}
