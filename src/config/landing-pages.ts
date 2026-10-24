import type { BookableServiceId } from "@/types/service";

/**
 * SEO landing pages: one per service and one per Bengaluru area we focus on.
 * Each page has its own copy and FAQs (no copy-pasted text with only the
 * area name swapped, which search engines treat as thin content).
 * Add a page here and it is built, linked from the footer and added to the sitemap.
 */
export type LandingFaq = { q: string; a: string };

type Base = {
  slug: string;
  /** <title>, ~60 characters. */
  metaTitle: string;
  /** Meta description, ~150 characters. */
  metaDescription: string;
  h1: string;
  /** Short label for links, e.g. "Japa Nanny in Bangalore". */
  linkLabel: string;
  intro: string[];
  faqs: LandingFaq[];
};

export type ServicePage = Base & {
  kind: "service";
  serviceId: BookableServiceId;
  /** Key into SCOPE_OF_WORK. */
  scopeId: "japa" | "live-in" | "day";
  whoFor: string[];
};

export type AreaPage = Base & {
  kind: "area";
  area: string;
  /** Slugs of neighbouring area pages. */
  nearby: string[];
  localNotes: string[];
};

export type LandingPage = ServicePage | AreaPage;

export const SERVICE_PAGES: readonly ServicePage[] = [
  {
    kind: "service",
    slug: "japa-nanny-bangalore",
    serviceId: "japa",
    scopeId: "japa",
    linkLabel: "Japa Nanny in Bangalore",
    metaTitle: "Japa Nanny in Bangalore | Verified Newborn Care | HeyNanny",
    metaDescription:
      "Book a verified, trained Japa nanny in Bangalore for newborn and postpartum care. Video interviews, background checks and quick replacements. Plans from Rs. 16,999.",
    h1: "Japa nanny in Bangalore for you and your newborn",
    intro: [
      "The first months after delivery are when you need the most help and have the least time to find it. A HeyNanny Japa nanny looks after your baby's bathing, massage, feeding support and sleep routine, and helps the mother rest and recover.",
      "Every Japa caregiver is identity-verified, background-checked and trained in newborn care before she joins. You meet the shortlisted caregivers on a video call and choose the one you are comfortable with.",
    ],
    whoFor: [
      "Parents bringing a newborn home (0 to 6 months)",
      "Mothers recovering from a normal or C-section delivery",
      "Families without grandparents nearby to help in the first weeks",
      "Parents who want a live-in Japa nanny or daytime newborn help",
    ],
    faqs: [
      {
        q: "What does a Japa nanny do?",
        a: "She takes care of the newborn and supports the mother: baby bathing and oil massage, feeding support (breastfeeding positions, burping, bottle sterilisation), diaper changes, swaddling and sleep routines, the baby's and mother's laundry, and gentle postpartum support so the mother can rest.",
      },
      {
        q: "Does a Japa nanny cook for the family?",
        a: "No. A Japa nanny focuses on the mother and newborn. Cooking for the family, general household cleaning and care of other children are outside the scope, unless discussed and agreed separately.",
      },
      {
        q: "When should I book a Japa nanny?",
        a: "Ideally 3 to 4 weeks before your due date, so there is time for the shortlist, video interviews and joining. If your baby has already arrived, contact us and we will try to arrange care as quickly as possible.",
      },
      {
        q: "How much does a Japa nanny cost in Bangalore with HeyNanny?",
        a: "HeyNanny Japa Care plans are Comfort (3 months) at Rs. 16,999 and Complete (6 months) at Rs. 24,999, plus 18% GST. Need help for a single day? Flexi Care starts at Rs. 2,000 + GST per day.",
      },
      {
        q: "Can a Japa nanny give medicines or medical care?",
        a: "No. Japa nannies are not nurses. They do not give injections or medical treatment, and medicines are given only with the parents' clear instructions. Medical concerns should always go to your doctor.",
      },
    ],
  },
  {
    kind: "service",
    slug: "live-in-nanny-bangalore",
    serviceId: "live-in",
    scopeId: "live-in",
    linkLabel: "Live-In Nanny in Bangalore",
    metaTitle: "Live-In Nanny in Bangalore | Verified 24-Hour Nannies | HeyNanny",
    metaDescription:
      "Hire a verified live-in nanny in Bangalore for round-the-clock childcare. Background-checked, trained caregivers, video interviews and replacements. From Rs. 15,999.",
    h1: "Live-in nanny in Bangalore, verified and trained",
    intro: [
      "A live-in nanny stays with your family and takes care of your child through the day and night: meals, baths, naps, play, bedtime and overnight needs. It suits families with long or unpredictable working hours.",
      "HeyNanny checks every caregiver's identity, background, experience and references, and trains her in baby care before she is shortlisted. You interview her on video before she joins, and our team stays on call for support and replacements.",
    ],
    whoFor: [
      "Working parents with long hours or frequent travel",
      "Families with a baby from 2 months old or a young child",
      "Homes with space for the nanny to rest and sleep",
      "Parents who want one consistent caregiver for their child",
    ],
    faqs: [
      {
        q: "What does a live-in nanny do?",
        a: "She looks after your child's daily routine: feeding, bathing, dressing, naps and bedtime, simple meals for the child, play and learning activities, the child's laundry and keeping the child's room and feeding items clean, along with overnight care.",
      },
      {
        q: "Does a live-in nanny do household work?",
        a: "No. HeyNanny nannies focus on childcare. Cooking for the whole family, mopping, dishwashing and other household chores are outside the scope unless discussed and agreed separately, which may involve additional salary.",
      },
      {
        q: "What do I need to provide for a live-in nanny?",
        a: "A safe place to sleep, meals, and proper rest breaks through the day. Live-in care cannot mean working without adequate sleep and rest.",
      },
      {
        q: "How much do HeyNanny live-in plans cost?",
        a: "Live-In Nanny plans are Family (6 months) at Rs. 15,999 and Forever (12 months) at Rs. 29,999, plus 18% GST. Plans are for children from 2 months old.",
      },
      {
        q: "What if the nanny leaves or isn't the right fit?",
        a: "Tell our support team and we will arrange a replacement, as per your plan's policy.",
      },
    ],
  },
  {
    kind: "service",
    slug: "day-nanny-bangalore",
    serviceId: "day-nanny",
    scopeId: "day",
    linkLabel: "Day Nanny in Bangalore",
    metaTitle: "Day Nanny in Bangalore | Verified Daytime Nannies | HeyNanny",
    metaDescription:
      "Find a verified day nanny in Bangalore for reliable childcare during your working hours. Trained, background-checked caregivers with video interviews. From Rs. 7,999.",
    h1: "Day nanny in Bangalore for your working hours",
    intro: [
      "A day nanny comes to your home for agreed daytime hours and follows your child's routine: meals, naps, play, potty training and early learning. You get daily updates, and evenings stay with your family.",
      "Every HeyNanny caregiver is verified and trained before she is shortlisted. You interview her on a video call, and our team handles the joining and stays with you for support.",
    ],
    whoFor: [
      "Working parents who need care during office hours",
      "Families with a child from 3 months old",
      "Parents who want home care instead of a daycare",
      "Families who don't need overnight help",
    ],
    faqs: [
      {
        q: "What does a day nanny do?",
        a: "She feeds your child according to the schedule, handles bathing, diaper changes and potty training, manages naps, makes simple meals for the child, plays and reads with them, and shares daily updates on meals, naps and activities.",
      },
      {
        q: "How many hours does a day nanny work?",
        a: "She works the daytime shift you agree on, for example 8 to 10 hours. Staying beyond the agreed hours or overnight needs to be arranged in advance.",
      },
      {
        q: "From what age can my child have a day nanny?",
        a: "Day Nanny plans are for children from 3 months. For newborns, we recommend our Japa Care, which is designed for the first months.",
      },
      {
        q: "How much do HeyNanny day nanny plans cost?",
        a: "Day Nanny plans are Hello (1 month) at Rs. 7,999, Together (3 months) at Rs. 9,999, Family (6 months) at Rs. 15,999 and Forever (12 months) at Rs. 29,999, plus 18% GST. Flexi Care is available for single days from Rs. 2,000 + GST.",
      },
    ],
  },
];

export const AREA_PAGES: readonly AreaPage[] = [
  {
    kind: "area",
    slug: "nanny-in-hsr-layout",
    area: "HSR Layout",
    nearby: ["nanny-in-koramangala", "nanny-in-bellandur", "nanny-in-btm-layout", "nanny-in-sarjapur-road"],
    linkLabel: "Nanny in HSR Layout",
    metaTitle: "Nanny in HSR Layout, Bangalore | Japa & Live-In Nannies | HeyNanny",
    metaDescription:
      "Verified nannies in HSR Layout for Japa, live-in and day care. Background-checked, trained caregivers, video interviews and local support from HeyNanny.",
    h1: "Verified nannies in HSR Layout",
    intro: [
      "HeyNanny is based close to HSR Layout, near Kudlu Gate on Hosur Road, so HSR is one of the neighbourhoods we know best. Whether you are in Sector 1 or Sector 7, we match you with verified caregivers who can reach your home or live with your family.",
      "Many HSR families are working parents on the Outer Ring Road, so Japa care after delivery and live-in nannies for long workdays are common needs here.",
    ],
    localNotes: [
      "Caregivers for all HSR sectors, Agara and Parangi Palya",
      "Japa nannies for families delivering at hospitals around HSR, Koramangala and Sarjapur Road",
      "Day nannies who can work around ORR office hours",
    ],
    faqs: [
      {
        q: "Do you have nannies available in HSR Layout?",
        a: "Yes. HSR Layout is one of our main areas. Share your requirement and we will send you a shortlist of verified caregivers who can work in HSR.",
      },
      {
        q: "How quickly can a nanny start in HSR Layout?",
        a: "It depends on the type of care and your preferences. After you share your requirement, we shortlist caregivers, set up video interviews, and handle the joining once you choose.",
      },
      {
        q: "Can I get a Japa nanny in HSR Layout?",
        a: "Yes. Japa Care plans start at Rs. 16,999 + GST for 3 months. Booking 3 to 4 weeks before your due date gives the most choice.",
      },
    ],
  },
  {
    kind: "area",
    slug: "nanny-in-koramangala",
    area: "Koramangala",
    nearby: ["nanny-in-hsr-layout", "nanny-in-btm-layout", "nanny-in-bellandur"],
    linkLabel: "Nanny in Koramangala",
    metaTitle: "Nanny in Koramangala, Bangalore | Verified Nannies | HeyNanny",
    metaDescription:
      "Book a verified nanny in Koramangala for live-in, day or Japa care. Background-checked, trained caregivers, video interviews and replacements from HeyNanny.",
    h1: "Verified nannies in Koramangala",
    intro: [
      "From 1st Block to 8th Block, Koramangala families often juggle demanding jobs, busy roads and small children. HeyNanny helps you find a caregiver you can trust, without the uncertainty of informal referrals.",
      "Every caregiver we shortlist is identity-verified, background-checked and trained, and you interview her on video before she joins. Live-in, day and Japa care are all available in Koramangala.",
    ],
    localNotes: [
      "Caregivers for all Koramangala blocks, Ejipura and ST Bed",
      "Live-in nannies for families who need help day and night",
      "Day nannies for parents working from home who need focused childcare",
    ],
    faqs: [
      {
        q: "Do you provide nannies in Koramangala?",
        a: "Yes. We match families across Koramangala with verified caregivers for live-in, day and Japa care.",
      },
      {
        q: "Can a nanny help while I work from home in Koramangala?",
        a: "Yes. A day nanny handles your child's meals, naps and play during your work hours, so you can focus while staying close by. Day Nanny plans start at Rs. 7,999 + GST.",
      },
      {
        q: "Are HeyNanny nannies background-checked?",
        a: "Yes. Every caregiver completes KYC and identity verification, background checks, and experience and reference validation, along with HeyNanny training.",
      },
    ],
  },
  {
    kind: "area",
    slug: "nanny-in-bellandur",
    area: "Bellandur",
    nearby: ["nanny-in-hsr-layout", "nanny-in-sarjapur-road", "nanny-in-koramangala"],
    linkLabel: "Nanny in Bellandur",
    metaTitle: "Nanny in Bellandur, Bangalore | Japa & Live-In Care | HeyNanny",
    metaDescription:
      "Verified nannies in Bellandur and the Outer Ring Road for Japa, live-in and day care. Trained, background-checked caregivers with video interviews. HeyNanny.",
    h1: "Verified nannies in Bellandur",
    intro: [
      "Bellandur sits at the centre of the Outer Ring Road tech corridor, and many families here are two working parents in large apartment communities. A reliable nanny makes the difference between managing and struggling.",
      "HeyNanny matches you with verified, trained caregivers for live-in, day or Japa care, sets up video interviews, and stays with you for support and replacements.",
    ],
    localNotes: [
      "Caregivers for Bellandur, Kadubeesanahalli, Devarabisanahalli and Green Glen Layout",
      "Live-in nannies who can stay in apartment communities",
      "Japa nannies for new parents along the ORR",
    ],
    faqs: [
      {
        q: "Do you have nannies near Bellandur and the ORR?",
        a: "Yes. We match families in Bellandur and the surrounding ORR neighbourhoods with verified live-in, day and Japa caregivers.",
      },
      {
        q: "Can a live-in nanny stay in my apartment?",
        a: "Yes, as long as she has a safe place to sleep, meals and proper rest breaks. Many apartment communities also ask for staff registration, so plan for that before she joins.",
      },
      {
        q: "What does a nanny cost in Bellandur?",
        a: "HeyNanny plans are the same across Bangalore: Live-In from Rs. 15,999, Day Nanny from Rs. 7,999 and Japa Care from Rs. 16,999, plus 18% GST.",
      },
    ],
  },
  {
    kind: "area",
    slug: "nanny-in-btm-layout",
    area: "BTM Layout",
    nearby: ["nanny-in-hsr-layout", "nanny-in-koramangala", "nanny-in-electronic-city"],
    linkLabel: "Nanny in BTM Layout",
    metaTitle: "Nanny in BTM Layout, Bangalore | Verified Nannies | HeyNanny",
    metaDescription:
      "Find a verified nanny in BTM Layout for day, live-in or Japa care. Trained, background-checked caregivers, video interviews and ongoing support. HeyNanny.",
    h1: "Verified nannies in BTM Layout",
    intro: [
      "BTM Layout's 1st and 2nd Stage are home to many young families who need dependable childcare close to home. HeyNanny takes the guesswork out of finding a nanny by verifying and training every caregiver before you meet her.",
      "Tell us your child's age, the hours you need and your language preference, and we will shortlist caregivers for you to interview on video.",
    ],
    localNotes: [
      "Caregivers for BTM 1st and 2nd Stage, Madiwala and Tavarekere",
      "Day nannies for regular office hours",
      "Kannada, Hindi and other language preferences on request",
    ],
    faqs: [
      {
        q: "Are nannies available in BTM Layout?",
        a: "Yes. We match families in both stages of BTM Layout and nearby areas with verified caregivers.",
      },
      {
        q: "Can I choose a nanny who speaks my language?",
        a: "Yes. Tell us your language preference when you share your requirement, and we will shortlist caregivers who speak it where possible.",
      },
      {
        q: "Is Flexi Care available in BTM Layout?",
        a: "Yes. Flexi Care gives you a Day, Live-In or Japa nanny for a single day, from Rs. 2,000 to Rs. 3,500 + GST depending on distance. We confirm the final price before booking.",
      },
    ],
  },
  {
    kind: "area",
    slug: "nanny-in-electronic-city",
    area: "Electronic City",
    nearby: ["nanny-in-btm-layout", "nanny-in-hsr-layout", "nanny-in-sarjapur-road"],
    linkLabel: "Nanny in Electronic City",
    metaTitle: "Nanny in Electronic City, Bangalore | Verified Nannies | HeyNanny",
    metaDescription:
      "Book a verified nanny in Electronic City for live-in, day or Japa care. Background-checked, trained caregivers, video interviews and replacements. HeyNanny.",
    h1: "Verified nannies in Electronic City",
    intro: [
      "Electronic City families are often far from relatives and work long shifts at the tech campuses in Phase 1 and Phase 2. A live-in or day nanny gives your child steady care while you work.",
      "HeyNanny is based on Hosur Road, a short drive away, and matches you with verified caregivers who can live with your family or work your daytime hours.",
    ],
    localNotes: [
      "Caregivers for Electronic City Phase 1 and 2, Hosa Road, Bommasandra and Neeladri Nagar",
      "Live-in nannies for long or shift-based work hours",
      "Japa nannies for families who have just had a baby",
    ],
    faqs: [
      {
        q: "Do you have nannies in Electronic City?",
        a: "Yes. We match families in Electronic City and along Hosur Road with verified live-in, day and Japa caregivers.",
      },
      {
        q: "Can a nanny work around shift timings?",
        a: "Yes. Tell us your timings when you share your requirement. For long or changing shifts, a live-in nanny is usually the better fit.",
      },
      {
        q: "How are caregivers verified?",
        a: "KYC and identity checks, background checks, experience and reference validation, plus HeyNanny training and skill checks.",
      },
    ],
  },
  {
    kind: "area",
    slug: "nanny-in-sarjapur-road",
    area: "Sarjapur Road",
    nearby: ["nanny-in-bellandur", "nanny-in-hsr-layout", "nanny-in-electronic-city"],
    linkLabel: "Nanny on Sarjapur Road",
    metaTitle: "Nanny on Sarjapur Road, Bangalore | Japa & Live-In | HeyNanny",
    metaDescription:
      "Verified nannies on Sarjapur Road for Japa, live-in and day care. Trained, background-checked caregivers with video interviews and replacements. HeyNanny.",
    h1: "Verified nannies on Sarjapur Road",
    intro: [
      "Sarjapur Road has grown into one of Bangalore's busiest family neighbourhoods, with large gated communities from Kaikondrahalli to Dommasandra. Finding a trustworthy nanny here usually means relying on word of mouth. HeyNanny gives you verified options instead.",
      "We shortlist caregivers who are identity-verified, background-checked and trained, set up video interviews, and support you after joining.",
    ],
    localNotes: [
      "Caregivers for Kaikondrahalli, Kasavanahalli, Doddakannelli, Carmelaram and Dommasandra",
      "Live-in nannies for gated communities",
      "Japa nannies for newborn families",
    ],
    faqs: [
      {
        q: "Do you cover Sarjapur Road?",
        a: "Yes. We match families along Sarjapur Road and nearby areas with verified live-in, day and Japa caregivers.",
      },
      {
        q: "Can a nanny be registered with my gated community?",
        a: "Yes. Most gated communities register household staff at the gate. Your nanny can complete it with you when she joins.",
      },
      {
        q: "What plans are available?",
        a: "Live-In Nanny from Rs. 15,999, Day Nanny from Rs. 7,999, Japa Care from Rs. 16,999 and Flexi Care from Rs. 2,000 per day, all plus 18% GST.",
      },
    ],
  },
];

export const LANDING_PAGES: readonly LandingPage[] = [...SERVICE_PAGES, ...AREA_PAGES];

export function getLandingPage(slug: string): LandingPage | undefined {
  return LANDING_PAGES.find((p) => p.slug === slug);
}
