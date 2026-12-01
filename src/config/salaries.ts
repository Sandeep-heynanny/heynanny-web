/**
 * Indicative monthly caregiver salaries (HeyNanny salary guide, Nov 2026).
 * Paid by the family directly to the caregiver; separate from HeyNanny's plan fees.
 */
export type SalaryRow = { label: string; note?: string; amount: string; twins?: boolean };
export type SalaryGroup = { id: "day" | "live-in" | "japa"; title: string; subtitle: string; rows: SalaryRow[] };

export const SALARY_GUIDE: SalaryGroup[] = [
  {
    id: "day",
    title: "Day Nanny",
    subtitle: "Reliable childcare at home during your preferred hours",
    rows: [
      { label: "7 Hours / Day", amount: "₹15,000" },
      { label: "8 Hours / Day", amount: "₹17,000" },
      { label: "9 Hours / Day", amount: "₹19,000" },
      { label: "10 Hours / Day", amount: "₹21,000" },
      { label: "Twin Children", note: "Additional", amount: "₹4,000", twins: true },
    ],
  },
  {
    id: "live-in",
    title: "Live-In Nanny",
    subtitle: "Dedicated childcare support while residing in your home",
    rows: [
      { label: "Standard", amount: "₹26,000" },
      { label: "English Speaking", amount: "₹32,000" },
      { label: "Twin Children", note: "For twins", amount: "₹30,000", twins: true },
    ],
  },
  {
    id: "japa",
    title: "Japa Nanny",
    subtitle: "Specialised care for new mothers and newborns (0 – 6 months)",
    rows: [
      { label: "Standard", note: "For single child", amount: "₹37,000" },
      { label: "Twin Children", note: "For newborn twins", amount: "₹41,000", twins: true },
    ],
  },
];

export const SALARY_NOTE =
  "These are indicative monthly salaries and may vary with experience, location, language preference and specific requirements. The final salary is confirmed during the requirement discussion.";
