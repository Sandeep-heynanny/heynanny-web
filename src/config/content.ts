/**
 * Static page content: navigation, stats, safety, steps, testimonials, FAQs
 * and footer links. Keep copy here so sections stay presentational.
 */

export const NAV_LINKS = [
  { href: "/#home", label: "Home" },
  { href: "/#services", label: "Services" },
  { href: "/#plans", label: "Plans" },
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#safety", label: "Safety" },
  { href: "/#faq", label: "FAQ" },
] as const;

/** TODO: confirm these figures are accurate before launch. */
export const TRUST_STATS = [
  { icon: "users", value: "50K+", label: "Verified nannies" },
  { icon: "heart", value: "1K+", label: "Happy families" },
  { icon: "star", value: "4.9★", label: "Parent rating" },
  { icon: "shield", value: "100%", label: "Safety focused" },
] as const;

/** Caregiver verification checks (deck: "Caregiver Profile — Verified. Trained. Trusted."). */
export const VERIFICATION_CHECKS = [
  { icon: "id", title: "KYC and identity verification", body: "Government ID and address checked for every caregiver." },
  { icon: "shield", title: "Background checks", body: "Completed before anyone joins the HeyNanny network." },
  { icon: "references", title: "Experience and references", body: "Past childcare work and references are validated." },
  { icon: "training", title: "Training and skill validation", body: "Baby care and newborn care modules, assessed by our team." },
  { icon: "star", title: "Ratings and availability history", body: "Family feedback and reliability tracked over time." },
] as const;

/** Our process: from your need to the right care (deck slide 3). */
export const STEPS = [
  { icon: "chat", title: "Requirement", body: "Share your child's age, care type, location, timings and preferences." },
  { icon: "match", title: "Matching", body: "AI + human matching builds a curated shortlist from our verified pool." },
  { icon: "verify", title: "Verification", body: "Identity, background, experience and references are all checked." },
  { icon: "video", title: "Interview", body: "Meet shortlisted caregivers on a secure video call to find the right fit." },
  { icon: "joining", title: "Joining", body: "We handle contract, documentation and an on-time, smooth joining." },
  { icon: "support", title: "Support", body: "A dedicated team for replacements, queries and ongoing needs." },
] as const;

/** Why HeyNanny: problem → solution (deck slide 2). */
export const WHY_PROBLEMS = [
  { title: "Hard to find the right match", body: "Skills, experience, language and availability rarely line up." },
  { title: "Little trust or verification", body: "Families can't see how a caregiver was checked." },
  { title: "Caregivers leave without notice", body: "High attrition and no help with replacements." },
  { title: "Unclear pricing and terms", body: "No standard plans, contracts or service levels." },
] as const;

export const WHY_SOLUTIONS = [
  { icon: "shield", title: "Verified and trained caregivers", body: "Rigorous screening, training and background checks." },
  { icon: "target", title: "Right match, faster", body: "Smart matching based on your needs and preferences." },
  { icon: "phone", title: "Simple, convenient platform", body: "Book, manage and get support in one place." },
  { icon: "refresh", title: "Reliable, ongoing support", body: "Quick replacements and a dedicated support team." },
] as const;

/** Empowering women (deck slide 8: the care marketplace flywheel). */
export const CAREGIVER_BENEFITS = [
  { icon: "training", title: "Skill training", body: "Professional baby care and newborn care training." },
  { icon: "shield", title: "Safe, verified jobs", body: "Work with families who are verified too." },
  { icon: "growth", title: "Better earnings", body: "Higher earning potential and a path to grow." },
  { icon: "star", title: "Respect for the profession", body: "Recognition for caregiving as a real career." },
] as const;

/** Caregiver information + application PDF (opens in a new tab). */
export const CAREGIVER_APPLY_HREF = "/caregivers/HeyNanny-Become-a-Caregiver.pdf";

/**
 * PLACEHOLDER testimonials from the design. Replace with real, consented
 * parent reviews before launch.
 */
export const TESTIMONIALS = [
  {
    quote: "The video interviews made it so easy to choose the right caregiver for our baby.",
    name: "Sneha M.",
    location: "Koramangala, Bangalore",
    photo: "/assets/testimonials/parent-01.svg",
    rating: 5,
  },
  {
    quote: "Having someone reliable makes such a difference to our routine.",
    name: "Rahul M.",
    location: "HSR Layout, Bangalore",
    photo: "/assets/testimonials/parent-02.svg",
    rating: 5,
  },
  {
    quote: "The verification process gave us the confidence to book.",
    name: "Kavya N.",
    location: "Indiranagar, Bangalore",
    photo: "/assets/testimonials/parent-03.svg",
    rating: 5,
  },
] as const;

/** TODO: review answers (especially cancellation and replacement terms) against real policies. */
export const FAQS = [
  {
    q: "How does HeyNanny work?",
    a: "Choose a Live-In Nanny, Day Nanny or Japa Care plan and tell us about your child, timings and preferences. We match you with verified caregivers, share a curated shortlist, and set up video interviews so you can pick the right fit. We then handle the documentation and joining, and stay with you for support.",
  },
  {
    q: "What plans do you offer?",
    a: "Live-In Nanny: Family (6 months) Rs. 15,999 and Forever (12 months) Rs. 29,999, for children from 2 months. Day Nanny: Hello (1 month) Rs. 7,999, Together (3 months) Rs. 9,999, Family (6 months) Rs. 15,999 and Forever (12 months) Rs. 29,999, for children from 3 months. Japa Care for new mothers and newborns: Comfort (3 months) Rs. 16,999 and Complete (6 months) Rs. 24,999. Flexi Care (one day of Day, Live-In or Japa care): Rs. 2,000 - 3,500 + GST depending on distance, confirmed before booking.",
  },
  {
    q: "Are prices inclusive of GST?",
    a: "No. Plan prices are shown before tax, and 18% GST is added at checkout. You'll see the full breakdown before you pay, and it's on your invoice.",
  },
  {
    q: "How are caregivers verified?",
    a: "Every caregiver completes KYC and identity verification, background checks, and experience and reference validation, plus HeyNanny training and skill checks. Ratings and availability history are tracked over time.",
  },
  {
    q: "Can I meet the caregiver before she joins?",
    a: "Yes. You'll interview shortlisted caregivers over a secure video call and choose the one who feels right for your family.",
  },
  {
    q: "What if a caregiver leaves or isn't the right fit?",
    a: "Our support doesn't end at joining. Contact our team and we'll arrange a quick replacement, as per your plan's policy.",
  },
  {
    q: "What is Flexi Care?",
    a: "Flexi Care is single-day childcare when you need a helping hand for just one day, with no long-term plan. Choose a Day Nanny, Live-In Nanny or Japa Nanny for the day. It starts at Rs. 2,000 + GST per day and ranges from Rs. 2,000 to Rs. 3,500 + GST depending on distance and service location. Request a day online and our team confirms the final price with you before booking.",
  },
  {
    q: "Is Elderly Care available?",
    a: "Not yet. Elderly Care is coming soon. We'll announce it on this page.",
  },
  {
    q: "Which cities do you serve?",
    a: "We currently serve Bengaluru, Hyderabad and Delhi NCR, and are expanding to other metro cities soon. Not sure if we cover your area? Reach out and we'll let you know.",
  },
  {
    q: "How does payment work?",
    a: "Payments are processed securely by Cashfree using UPI, cards or net banking. We never see or store your card details. Prices include 18% GST, and a GST invoice is emailed to you once payment is confirmed.",
  },
] as const;

export const FOOTER_COLUMNS = [
  {
    title: "Nannies in Bengaluru",
    links: [
      { label: "HSR Layout", href: "/nanny-in-hsr-layout" },
      { label: "Koramangala", href: "/nanny-in-koramangala" },
      { label: "Bellandur", href: "/nanny-in-bellandur" },
      { label: "BTM Layout", href: "/nanny-in-btm-layout" },
      { label: "Electronic City", href: "/nanny-in-electronic-city" },
      { label: "Sarjapur Road", href: "/nanny-in-sarjapur-road" },
    ],
  },
  {
    title: "Services",
    links: [
      { label: "Live-In Nanny", href: "/live-in-nanny-bangalore" },
      { label: "Day Nanny", href: "/day-nanny-bangalore" },
      { label: "Japa Care", href: "/japa-nanny-bangalore" },
      { label: "Flexi Care", href: "/#plans" },
      { label: "Elderly Care — Coming Soon", href: "/#services" },
    ],
  },
  {
    title: "Company",
    // TODO: point to real pages once they exist.
    links: [
      { label: "About Us", href: "#" },
      { label: "Safety", href: "/#safety" },
      { label: "Become a caregiver", href: "/#caregivers" },
      { label: "Blog", href: "#" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Help Center", href: "/#faq" },
      { label: "WhatsApp: +91 72049 51999", href: "https://wa.me/917204951999" },
      { label: "Contact Us", href: "mailto:help@heynanny.in" },
      { label: "FAQ", href: "/#faq" },
      { label: "Terms & Conditions", href: "/terms" },
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Refund & Cancellation", href: "/refund-policy" },
    ],
  },
] as const;

/**
 * Child age groups, per service. Japa covers newborns from birth; Baby Care
 * starts at 2 months for Live-In and 3 months for Day (Part-Time) Nanny, so
 * newborn families are steered to Japa Care instead of booking a part-time
 * nanny for japa work. `careTypes` limits a group to those Baby Care care types.
 */
export const CHILD_AGE_GROUPS = [
  { id: "0-6m", label: "0 - 6 months", services: ["japa", "flexi"], careTypes: ["japa"] },
  { id: "2-6m", label: "2 - 6 months", services: ["baby-care", "flexi"], careTypes: ["live-in"] },
  { id: "3-6m", label: "3 - 6 months", services: ["baby-care", "flexi"], careTypes: ["day"] },
  { id: "6m-2y", label: "6 months - 2 years", services: ["baby-care", "flexi"], careTypes: ["day", "live-in"] },
  { id: "2y+", label: "2+ years", services: ["baby-care", "flexi"], careTypes: ["day", "live-in"] },
] as const;

export function ageGroupsFor(rawServiceId: string | undefined | null, rawCareType?: string | null) {
  // Day Nanny / Live-In Nanny follow the Baby Care age rules for their care type.
  const serviceId = rawServiceId === "day-nanny" || rawServiceId === "live-in" ? "baby-care" : rawServiceId;
  const careType = rawServiceId === "day-nanny" ? "day" : rawServiceId === "live-in" ? "live-in" : rawCareType;
  return CHILD_AGE_GROUPS.filter((g) => {
    if (!(g.services as readonly string[]).includes(serviceId ?? "")) return false;
    // Care-type limits apply where the customer picks a care type (Baby Care, Flexi Care).
    const limit = (serviceId === "baby-care" || serviceId === "flexi") ? (g.careTypes as readonly string[]) : undefined;
    return !limit || limit.includes(careType ?? "");
  });
}

export function isAgeGroupAllowed(
  serviceId: string | undefined | null,
  ageGroup: string | undefined | null,
  careType?: string | null,
) {
  return ageGroupsFor(serviceId, careType).some((g) => g.id === ageGroup);
}

/** Caregiver training modules, from the slides used in the training session (photos in public/assets/training). */
export const TRAINING_MODULES = [
  {
    title: "Child safety first",
    body: "Keeping your child in sight and out of harm's way, every minute she is on duty.",
    photo: "/assets/training/training-02.webp",
    alt: "Trainer presenting the Child Safety First module to caregivers",
  },
  {
    title: "Feeding & hygiene",
    body: "Clean hands and bottles, and feeding only what you have approved, on your schedule.",
    photo: "/assets/training/training-03.webp",
    alt: "Trainer explaining feeding and hygiene do's and don'ts",
  },
  {
    title: "Phones & personal time",
    body: "Phone away and full attention on your child. No photos or videos without your permission.",
    photo: "/assets/training/training-04.webp",
    alt: "Caregivers in the Mobile Phones and Personal Activities session",
  },
  {
    title: "Behaviour & emotional care",
    body: "Speaking gently, comforting an upset child, and never shouting, shaming or comparing.",
    photo: "/assets/training/training-07.webp",
    alt: "Trainer presenting the Behaviour and Emotional Care module",
  },
  {
    title: "Professional behaviour at home",
    body: "Respecting your family's privacy, house rules and belongings.",
    photo: "/assets/training/training-05.webp",
    alt: "Trainer presenting Professional Behaviour at the Family's Home",
  },
  {
    title: "Communication with parents",
    body: "Honest updates through the day, and never hiding an accident or a concern.",
    photo: "/assets/training/training-06.webp",
    alt: "Trainer presenting the Communication With Parents module",
  },
] as const;

/**
 * Scope of work: what each caregiver does (and doesn't do) on the job.
 * Shown in the "What's included" section under Plans. Exact duties are
 * confirmed with the family at matching.
 */
export const SCOPE_OF_WORK = [
  {
    id: "japa",
    icon: "japa",
    title: "Japa Nanny",
    subtitle: "Specialised care for new mothers and newborns (0 - 6 months)",
    included: [
      "Newborn bathing, gentle oil massage and grooming",
      "Feeding support, including breastfeeding positions, burping and bottle sterilisation",
      "Diaper changes, hygiene and prevention of diaper rashes",
      "Swaddling and helping establish a safe, comfortable sleep routine",
      "Postpartum support, including gentle massage and assistance with the mother's rest and recovery",
      "Washing and folding the baby's and mother's clothes",
      "Keeping the baby's room, cot and feeding essentials clean",
      "Monitoring feeding, sleeping and diaper routines and sharing daily updates",
      "Supporting the mother with newborn handling and basic baby care guidance",
    ],
    excluded: [
      "Cooking for the family or general household cleaning",
      "Medical treatments, injections or nursing procedures",
      "Care of other children or elderly family members",
      "Heavy household work, laundry for the entire family or grocery shopping",
      "Administering medicines without appropriate parental authorisation and instructions",
    ],
  },
  {
    id: "live-in",
    icon: "live-in",
    title: "Live-In Nanny",
    subtitle: "Dedicated childcare support while residing in your home (24-hour live-in arrangement)",
    included: [
      "Feeding the child according to the parents' instructions and daily schedule",
      "Bathing, dressing, diaper changes and personal hygiene",
      "Supporting daytime naps, bedtime routines and overnight childcare needs",
      "Preparing simple meals and snacks specifically for the child",
      "Engaging the child in age-appropriate play, storytelling and learning activities",
      "Washing and folding the child's clothes",
      "Keeping the child's room, toys, bottles and feeding essentials clean",
      "Accompanying the child for walks and outdoor activities with parental approval",
      "Supporting the child's daily routine, including meals, sleep and activities",
      "Sharing regular updates about the child's well-being and development",
    ],
    excluded: [
      "Cooking for the entire family or general household cleaning",
      "Deep cleaning, mopping, dishwashing or other domestic chores",
      "Care of additional children or elderly family members unless specifically agreed",
      "Medical or nursing procedures",
      "Continuous work without adequate sleep, meals and rest breaks",
      "Travelling outside the agreed location without prior discussion",
    ],
  },
  {
    id: "day",
    icon: "day",
    title: "Day Nanny",
    subtitle: "Reliable childcare at home during your selected daytime working hours",
    included: [
      "Feeding meals, milk and snacks according to the child's schedule",
      "Bathing, dressing, diaper changes and potty-training assistance",
      "Managing nap times and following the child's daily routine",
      "Preparing simple meals and snacks specifically for the child",
      "Engaging the child in age-appropriate games, reading, rhymes and activities",
      "Supervising indoor and outdoor play in approved areas",
      "Washing and folding the child's clothes",
      "Keeping the child's room, toys and feeding items tidy",
      "Supporting early learning, basic communication and daily habits",
      "Providing daily updates on meals, naps, activities and overall well-being",
    ],
    excluded: [
      "Cooking for the family or general household cleaning",
      "Washing clothes or utensils for the entire household",
      "Care of other children or elderly family members unless specifically agreed",
      "Medical treatments or nursing procedures",
      "Staying beyond the agreed working hours without prior approval",
      "Overnight childcare unless separately arranged",
    ],
  },
] as const;

/** "Important information" notes shown under the scope-of-work cards. */
export const SCOPE_NOTES = [
  { title: "Childcare first", body: "All nanny responsibilities primarily focus on the child's safety, hygiene, comfort and development." },
  { title: "Working arrangements", body: "Day Nannies work during agreed shifts, while Live-In Nannies reside with the family and require appropriate rest and sleeping arrangements." },
  { title: "Additional responsibilities", body: "Any work outside the agreed scope must be discussed and approved beforehand and may involve additional salary." },
  { title: "Safety", body: "All care must follow age-appropriate safety practices and the parents' instructions. Medical concerns must be referred to qualified healthcare professionals." },
  { title: "Individual requirements", body: "Specific responsibilities may vary depending on the child's age, family's needs and the mutually agreed job description." },
] as const;
