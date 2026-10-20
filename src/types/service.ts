export type ServiceId = "baby-care" | "japa" | "flexi" | "elderly";

/** Services that can currently be booked (Flexi and Elderly Care are "coming soon"). */
export type BookableServiceId = Exclude<ServiceId, "elderly" | "flexi">;

export type ServicePlan = {
  id: string;
  label: string;
  /** Duration line under the plan label, e.g. "3 months". */
  detail: string;
  /** One-line promise from the price list, shown on plan cards. */
  blurb: string;
  price: number; // INR, EXCLUSIVE of GST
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
};
