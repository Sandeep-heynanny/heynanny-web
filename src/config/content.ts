/**
 * Static page content: navigation, stats, safety, steps, testimonials, FAQs
 * and footer links. Keep copy here so sections stay presentational.
 */

export const NAV_LINKS = [
  { href: "#home", label: "Home" },
  { href: "#services", label: "Services" },
  { href: "#plans", label: "Plans" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#safety", label: "Safety" },
  { href: "#faq", label: "FAQ" },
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

/** TODO: replace with a real careers form or address. */
export const CAREGIVER_APPLY_HREF = "mailto:hello@heynanny.in?subject=Caregiver%20application";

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
    a: "Choose a Baby Care or Japa Care plan and tell us about your child, timings and preferences. We match you with verified caregivers, share a curated shortlist, and set up video interviews so you can pick the right fit. We then handle the documentation and joining, and stay with you for support.",
  },
  {
    q: "What plans do you offer?",
    a: "Baby Care: Hello (1 month) Rs. 7,999, Together (3 months) Rs. 9,999, Family (6 months) Rs. 15,999 and Forever (12 months) Rs. 29,999. Baby Care is for children from 2 months. Day Nanny is available on every Baby Care plan; Live-In Nanny on the Family and Forever plans. Japa Care for new mothers and newborns: Comfort (3 months) Rs. 16,999 and Complete (6 months) Rs. 24,999.",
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
    q: "Is Flexi Care or Elderly Care available?",
    a: "Not yet. Flexi Care (short-term and urgent support) and Elderly Care are coming soon. We'll announce them on this page.",
  },
  {
    q: "Which cities do you serve?",
    a: "We currently serve Bengaluru, Hyderabad and Delhi NCR, and are expanding to other metro cities soon. Not sure if we cover your area? Reach out and we'll let you know.",
  },
  {
    q: "How does payment work?",
    a: "Payments are processed securely by Razorpay using UPI, cards or net banking. We never store your card details, and an invoice is sent to your email and WhatsApp once payment is confirmed.",
  },
] as const;

export const FOOTER_COLUMNS = [
  {
    title: "Services",
    links: [
      { label: "Baby Care", href: "#plans" },
      { label: "Japa Care", href: "#plans" },
      { label: "Flexi Care — Coming Soon", href: "#services" },
      { label: "Elderly Care — Coming Soon", href: "#services" },
    ],
  },
  {
    title: "Company",
    // TODO: point to real pages once they exist.
    links: [
      { label: "About Us", href: "#" },
      { label: "Safety", href: "#safety" },
      { label: "Become a caregiver", href: "#caregivers" },
      { label: "Blog", href: "#" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Help Center", href: "#faq" },
      { label: "Contact Us", href: "mailto:hello@heynanny.in" },
      { label: "FAQ", href: "#faq" },
      { label: "Terms", href: "#" },
      { label: "Privacy", href: "#" },
    ],
  },
] as const;

/**
 * Child age groups, per service. Japa covers newborns from birth; Baby Care
 * (Day / Part-Time and Live-In nanny) starts at 2 months, so newborn families
 * are steered to Japa Care instead of booking a part-time nanny for japa work.
 */
export const CHILD_AGE_GROUPS = [
  { id: "0-6m", label: "0 - 6 months", services: ["japa"] },
  { id: "2-6m", label: "2 - 6 months", services: ["baby-care"] },
  { id: "6m-2y", label: "6 months - 2 years", services: ["baby-care"] },
  { id: "2y+", label: "2+ years", services: ["baby-care"] },
] as const;

export function ageGroupsFor(serviceId: string | undefined | null) {
  return CHILD_AGE_GROUPS.filter((g) => (g.services as readonly string[]).includes(serviceId ?? ""));
}

export function isAgeGroupAllowed(serviceId: string | undefined | null, ageGroup: string | undefined | null) {
  return ageGroupsFor(serviceId).some((g) => g.id === ageGroup);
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
    subtitle: "Care for the new mother and newborn (0 - 6 months)",
    included: [
      "Newborn bathing, oil massage and gentle grooming",
      "Feeding support: breastfeeding positions, burping, bottle prep and sterilising",
      "Diaper changes, hygiene and nappy-rash care",
      "Swaddling and settling baby into a healthy sleep routine",
      "Postpartum massage and help with the mother's bathing and rest",
      "Washing and folding baby's and mother's clothes",
      "Keeping the baby's room, cot and feeding items clean",
      "Tracking feeds, sleep and diapers and sharing updates with you",
    ],
    excluded: [
      "Cooking for the family or general house cleaning",
      "Medical or nursing procedures (medicines only as prescribed)",
      "Care of other children or elders in the home",
    ],
  },
  {
    id: "part-time",
    icon: "part-time",
    title: "Part-Time Nanny",
    subtitle: "Day care at home for children from 2 months, during agreed hours",
    included: [
      "Feeding meals and snacks on your child's schedule",
      "Bathing, dressing, diapering and potty training",
      "Nap time and following your daily routine",
      "Age-appropriate play, reading, rhymes and activities",
      "Supervised outdoor time at your park or play area",
      "Keeping the child's room, toys and feeding items tidy",
      "Washing and folding the child's clothes",
      "Daily updates on meals, naps and activities",
    ],
    excluded: [
      "Cooking for the family or general house cleaning",
      "Medical or nursing procedures (medicines only as prescribed)",
      "Care of other children or elders in the home",
      "Staying beyond the agreed hours without prior notice",
    ],
  },
] as const;
