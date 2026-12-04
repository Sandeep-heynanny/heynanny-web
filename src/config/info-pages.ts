/**
 * Information and policy pages. Their text lives in src/content/pages/<slug>.md
 * (converted from the signed PDFs, Oct 2026): edit the .md file to change a page.
 */
export type InfoPage = {
  slug: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  metaTitle: string;
  metaDescription: string;
  /** Legal documents: show the effective date and a table of contents. */
  legal?: { effectiveDate: string };
  cta?: "book" | "apply" | "support";
};

export const COMPANY = {
  name: "Evernurture Care Technologies Pvt. Ltd.",
  address: "BHIVE Workspace, No.112, AKR Tech Park, B Block, 7th Mile Hosur Rd, Kudlu Gate, Hosapalaya, Bengaluru, Karnataka 560068",
  email: "help@heynanny.in",
};

/** Caregivers apply by phone / WhatsApp (same HeyNanny number as the website). */
export { CAREGIVER_NUMBER as CAREGIVER_PHONE } from "@/config/contact";

export const INFO_PAGES = {
  about: {
    slug: "about",
    eyebrow: "About us",
    title: "About HeyNanny",
    subtitle: "Because every family deserves care they can trust.",
    metaTitle: "About HeyNanny | Trusted Caregiving for Indian Families",
    metaDescription:
      "HeyNanny is a professional caregiving platform by Evernurture Care Technologies. Verified, trained nannies, Japa care and Flexi-Care for modern Indian families.",
    cta: "book",
  },
  safety: {
    slug: "safety",
    eyebrow: "Safety",
    title: "Your Family's Safety Is Our Priority",
    subtitle: "Thoughtful screening. Responsible caregiving. Greater peace of mind.",
    metaTitle: "Safety at HeyNanny | Caregiver Verification & Child Safety",
    metaDescription:
      "How HeyNanny screens, verifies and trains caregivers, the child safety standards we expect, and what to do if you have a concern.",
    cta: "support",
  },
  "become-a-caregiver": {
    slug: "become-a-caregiver",
    eyebrow: "Careers",
    title: "Become a Caregiver with HeyNanny",
    subtitle: "Your Care. Your Skills. Your Future.",
    metaTitle: "Become a Nanny with HeyNanny | Caregiver Jobs in Bangalore",
    metaDescription:
      "Join HeyNanny as a day nanny, live-in nanny or Japa nanny. Training, job matching to your preferences and support through joining.",
    cta: "apply",
  },
  terms: {
    slug: "terms",
    eyebrow: "Legal",
    title: "Terms & Conditions",
    subtitle: "HeyNanny — Evernurture Care Technologies Private Limited",
    metaTitle: "Terms & Conditions | HeyNanny",
    metaDescription:
      "Terms for HeyNanny bookings: plans and fees, caregiver matching, interviews, joining, salaries, replacements, plan validity and liability.",
    legal: { effectiveDate: "21 October 2026" },
  },
  "privacy-policy": {
    slug: "privacy-policy",
    eyebrow: "Legal",
    title: "Privacy Policy",
    subtitle: "HeyNanny — Evernurture Care Technologies Private Limited",
    metaTitle: "Privacy Policy | HeyNanny",
    metaDescription: "How HeyNanny collects, uses, shares and protects personal information of customers, caregivers and website visitors.",
    legal: { effectiveDate: "21 October 2026" },
  },
  "refund-policy": {
    slug: "refund-policy",
    eyebrow: "Legal",
    title: "Refund & Cancellation Policy",
    subtitle: "HeyNanny — Evernurture Care Technologies Private Limited",
    metaTitle: "Refund & Cancellation Policy | HeyNanny",
    metaDescription:
      "HeyNanny's refund and cancellation terms: enrollment fees, full refund eligibility, cancellations before and after caregiver joining, and replacements.",
    legal: { effectiveDate: "21 October 2026" },
  },
} satisfies Record<string, InfoPage>;

export type InfoSlug = keyof typeof INFO_PAGES;
