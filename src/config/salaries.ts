/**
 * Indicative monthly caregiver salaries (HeyNanny salary guide, Oct 2026).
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
      { label: "8 Hours / Day", amount: "₹16,000" },
      { label: "9 Hours / Day", amount: "₹18,000" },
      { label: "10 Hours / Day", amount: "₹20,000" },
      { label: "Twin Children", note: "Additional", amount: "₹3,000", twins: true },
    ],
  },
  {
    id: "live-in",
    title: "Live-In Nanny",
    subtitle: "Dedicated childcare support while residing in your home",
    rows: [
      { label: "Standard", note: "Based on experience", amount: "₹24,000 – ₹26,000" },
      { label: "English Speaking", note: "Based on experience", amount: "₹30,000" },
      { label: "Twin Children", note: "Additional", amount: "₹4,000", twins: true },
    ],
  },
  {
    id: "japa",
    title: "Japa Nanny",
    subtitle: "Specialised care for new mothers and newborns (0 – 6 months)",
    rows: [
      { label: "Standard", note: "For single child", amount: "₹35,000" },
      { label: "Twin Children", note: "For newborn twins", amount: "₹40,000 – ₹42,000", twins: true },
    ],
  },
];

export const SALARY_NOTE =
  "These are indicative salary ranges and may vary based on experience, location, language preference and specific requirements. Final salary will be confirmed during the requirement discussion.";
