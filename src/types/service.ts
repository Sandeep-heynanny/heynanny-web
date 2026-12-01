export type ServiceId = "day-nanny" | "live-in" | "japa" | "flexi" | "elderly";

/**
 * How a booking is saved in Firestore. Day Nanny and Live-In Nanny are shown as
 * separate services but are stored as "baby-care" + careType ("day" / "live-in"),
 * exactly as before, so pricing checks and the ops dashboard are unchanged.
 */
export type StoredServiceId = Exclude<ServiceId, "day-nanny" | "live-in" | "elderly"> | "baby-care";

/** Services that can currently be booked (Elderly Care is "coming soon"). */
export type BookableServiceId = Exclude<ServiceId, "elderly">;

export type ServicePlan = {
  id: string;
  label: string;
  /** Duration line under the plan label, e.g. "3 months". */
  detail: string;
  /** One-line promise from the price list, shown on plan cards. */
  blurb: string;
  price: number; // INR, EXCLUSIVE of GST
  /** Upper end when the price varies (e.g. Flexi Care by distance). */
  priceMax?: number;
};

export type CareTypeOption = {
  id: string;
  label: string;
  /** Plans this care type can be booked with. Omit = every plan. */
  planIds?: string[];
};

export type Service = {
  id: ServiceId;
  name: string;
  shortDescription: string;
  image: { src: string; alt: string };
  /** Longer description used on plan cards. */
  tagline: string;
  /** Headline card price (lowest plan), EXCLUSIVE of GST. Absent for coming-soon services. */
  price?: number;
  /** Show "From" before the price when several plans exist. */
  priceFrom: boolean;
  badge?: "Coming Soon";
  available: boolean;
  plans: ServicePlan[];
  /** Label for the plan picker in the booking drawer. */
  planLabel: string;
  /** Optional care-type preference picker (Baby Care). Doesn't change the price. */
  careTypes?: CareTypeOption[];
  /**
   * Price depends on distance/location: the starting price is paid online and
   * the team confirms any difference afterwards.
   */
  quoteOnly?: boolean;
  /** Short note under the price for quote-only services. */
  priceNote?: string;
  /** Each plan is a type of care (Flexi Care: Day / Live-In / Japa); careType = planId. */
  planIsCareType?: boolean;
  /** Fixed care type for this service (Day Nanny → "day", Live-In Nanny → "live-in"). */
  fixedCareType?: string;
  /**
   * Nanny's monthly salary, shown beside the plan fee so families don't read the
   * plan price as the salary (e.g. "from ₹26,000/month"). Paid by the family
   * directly to the nanny; figures from the salary guide (src/config/salaries.ts).
   */
  nannySalary?: string;
  /** The lowest monthly salary in `nannySalary`, for the "first month total" line. */
  nannySalaryFrom?: number;
  /** Firestore service id when it differs from `id` (Day/Live-In → "baby-care"). */
  storedAs?: StoredServiceId;
};
