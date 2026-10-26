import { ArrowRight, Baby, CircleCheck, GraduationCap, HeartHandshake, MapPin, Phone, RefreshCw, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { LandingBookButton } from "@/components/landing/LandingBookButton";
import { Footer } from "@/components/layout/Footer";
import { Logo } from "@/components/layout/Logo";
import { ContactSection } from "@/components/seo-landing/ContactSection";
import { TrainingSection } from "@/components/training/TrainingSection";
import { WhatsAppButton } from "@/components/whatsapp/WhatsAppButton";
import { WhatsAppLead } from "@/components/whatsapp/WhatsAppLead";
import { SCOPE_OF_WORK, VERIFICATION_CHECKS } from "@/config/content";
import { WHATSAPP_NUMBER } from "@/config/contact";
import { SERVICES } from "@/config/services";
import { SITE_NAME, SITE_URL } from "@/config/site";
import { AppProviders } from "@/providers/AppProviders";
import type { BookableServiceId } from "@/types/service";

/**
 * Landing page for Google (organic + ads): who we are, how caregivers are
 * trained, and how to contact us. Visitors can continue to the full site.
 */
const SLUG = "nanny-services-bangalore";
const TITLE = "Nanny Services in Bangalore | Trained & Verified Nannies | HeyNanny";
const DESCRIPTION =
  "Trusted nannies and babysitters in Bangalore: live-in nannies, day nannies and Japa care for newborns. Every caregiver is verified and trained in person by HeyNanny.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `/${SLUG}` },
  openGraph: { type: "website", url: `/${SLUG}`, siteName: SITE_NAME, title: TITLE, description: DESCRIPTION, locale: "en_IN", images: ["/assets/training/team-group.webp"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

const HIGHLIGHTS = [
  { icon: GraduationCap, label: "Trained in person" },
  { icon: ShieldCheck, label: "Background verified" },
  { icon: HeartHandshake, label: "Day & live-in nannies" },
  { icon: Baby, label: "Japa newborn care" },
  { icon: RefreshCw, label: "Quick replacements" },
] as const;

const FAQS = [
  {
    q: "How do I hire a nanny in Bangalore through HeyNanny?",
    a: "Tell us the type of care you need and your area on WhatsApp or through the form on this page. We shortlist verified, trained caregivers, you meet them on a video call, and choose the one you are comfortable with. Most families are matched within a few days.",
  },
  {
    q: "Are HeyNanny nannies verified?",
    a: "Yes. Every caregiver goes through identity (KYC) verification, a background check and reference checks before she joins, and attends HeyNanny's in-person training on child safety, hygiene and working with families.",
  },
  {
    q: "What types of nanny services do you offer?",
    a: "Live-In Nannies who stay with your family, Day Nannies for daytime care, Japa Care for newborns and new mothers, and Flexi Care when you need help for just one day.",
  },
  {
    q: "Which areas of Bangalore do you cover?",
    a: "We serve families across Bengaluru, including HSR Layout, Koramangala, Bellandur, BTM Layout, Electronic City, Sarjapur Road, Whitefield and Marathahalli. We also serve Hyderabad and Delhi NCR.",
  },
  {
    q: "What if my nanny takes leave?",
    a: "Tell us in advance and we arrange a replacement caregiver from our verified team, so your child's care continues.",
  },
];

function structuredData() {
  const url = `${SITE_URL}/${SLUG}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Nanny services in Bangalore", item: url },
        ],
      },
      {
        "@type": "Service",
        name: "Nanny services in Bangalore",
        serviceType: "Nanny and babysitting service",
        url,
        provider: { "@id": `${SITE_URL}/#organization` },
        areaServed: { "@type": "City", name: "Bengaluru" },
        availableChannel: { "@type": "ServiceChannel", servicePhone: { "@type": "ContactPoint", telephone: `+${WHATSAPP_NUMBER}`, contactType: "customer service" } },
      },
      { "@type": "FAQPage", mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    ],
  };
}

const AREAS = [
  "HSR Layout",
  "Koramangala",
  "Bellandur",
  "BTM Layout",
  "Electronic City",
  "Sarjapur Road",
  "Whitefield",
  "Marathahalli",
  "Indiranagar",
  "Jayanagar",
  "JP Nagar",
  "Hebbal",
  "Malleshwaram",
];

const inr = (n: number) => `Rs. ${n.toLocaleString("en-IN")}`;

export default function NannyServicesBangalore() {
  const services = SERVICES.filter((s) => s.available && s.plans.length);

  return (
    <AppProviders>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData()) }} />

      {/* Slim header: logo goes to the main site */}
      <header className="sticky top-0 z-30 border-b border-line/70 bg-milk/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label="HeyNanny home">
            <Logo className="h-11 w-auto" priority />
          </Link>
          <div className="flex items-center gap-2">
            <a href={`tel:+${WHATSAPP_NUMBER}`} className="hidden h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold text-plum ring-1 ring-line hover:bg-white sm:inline-flex">
              <Phone className="size-4" aria-hidden="true" /> Call us
            </a>
            <Link href="/" className="inline-flex h-10 items-center gap-1.5 rounded-full bg-plum px-4 text-sm font-semibold text-milk hover:bg-plum-soft">
              Go to Home <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden bg-plum text-milk">
          <div className="mx-auto grid max-w-[1200px] items-center gap-8 px-4 py-10 sm:px-6 md:py-14 lg:grid-cols-[1.1fr_1fr] lg:px-8">
            <div>
              <h1 className="font-display text-[2.3rem] leading-[1.06] sm:text-[3.1rem]">
                Trusted nannies &amp; babysitters in <span className="text-footstep">Bangalore</span>
              </h1>
              <p className="mt-4 inline-block rounded-md bg-milk px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-plum sm:text-sm">
                Because your baby deserves the best
              </p>
              <p className="mt-5 max-w-xl text-[1rem] leading-relaxed text-milk/80">
                Verified caregivers for your little one, trained in person by HeyNanny. Live-in nannies, day nannies and Japa care for
                newborns, matched to your family.
              </p>

              <ul className="mt-7 grid max-w-xl grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-5">
                {HIGHLIGHTS.map(({ icon: Icon, label }) => (
                  <li key={label} className="flex flex-col items-center text-center">
                    <span className="grid size-14 place-items-center rounded-full bg-milk text-plum shadow-soft">
                      <Icon className="size-6" aria-hidden="true" />
                    </span>
                    <span className="mt-2 text-xs font-semibold leading-tight text-milk/90">{label}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <WhatsAppButton from="seo_landing_hero" size="lg" tone="solid" label="Connect on WhatsApp" />
                <a href="#contact" className="inline-flex h-12 items-center rounded-full px-6 font-semibold text-milk ring-2 ring-milk/60 hover:bg-milk/10">
                  Request a call back
                </a>
              </div>
            </div>

            <figure className="relative aspect-[2/1] overflow-hidden rounded-[28px] ring-4 ring-milk/10">
              <Image
                src="/assets/training/team-group.webp"
                alt="HeyNanny caregivers in their HeyNanny uniforms with their trainer, Bengaluru"
                fill
                priority
                sizes="(min-width: 1024px) 540px, 100vw"
                className="object-cover"
              />
            </figure>
          </div>
        </section>

        <ContactSection tone="light" />

        {/* About us */}
        <section id="about" aria-labelledby="about-title" className="scroll-mt-20 pb-12 pt-2 md:pb-16 md:pt-4">
          <div className="mx-auto grid max-w-[1100px] items-center gap-8 px-4 sm:px-6 md:grid-cols-2 lg:px-8">
            <figure className="relative aspect-[4/3] overflow-hidden rounded-[24px] bg-beige">
              <Image
                src="/assets/training/training-02.webp"
                alt="Caregivers learning the Child Safety First module at HeyNanny training"
                fill
                sizes="(min-width: 768px) 520px, 100vw"
                className="object-cover"
              />
            </figure>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-rose-deep">About us</p>
              <h2 id="about-title" className="mt-2 font-display text-[2rem] leading-tight text-plum sm:text-[2.4rem]">
                Childcare you can rely on, in a busy city
              </h2>
              <div className="mt-4 space-y-3 text-[0.98rem] leading-relaxed text-ink/80">
                <p>
                  Balancing work, family and a little one in a fast-paced city like Bangalore is hard. Who do you trust to help?
                </p>
                <p>
                  <strong className="text-plum">HeyNanny</strong> provides <strong className="text-plum">professional nanny services in Bangalore</strong>{" "}
                  that combine warmth, experience and reliability. Whether you are looking for a <strong className="text-plum">nanny in Bangalore</strong>, a{" "}
                  <strong className="text-plum">babysitter near you</strong> or a <strong className="text-plum">Japa nanny for your newborn</strong>, we connect you
                  with caregivers who are verified and trained by us.
                </p>
                <p>
                  Choose a <strong className="text-plum">live-in nanny</strong> who stays with your family, a <strong className="text-plum">day nanny</strong>{" "}
                  for working hours, or Flexi Care for a single day, and focus on your work knowing your child is in safe hands.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Verification */}
        <section aria-labelledby="verify-title" className="pb-4">
          <div className="mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-8">
            <h2 id="verify-title" className="font-display text-2xl text-plum sm:text-[1.9rem]">
              How we verify every caregiver
            </h2>
            <ul className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
              {VERIFICATION_CHECKS.map((c) => (
                <li key={c.title} className="rounded-[20px] border border-line bg-paper p-4 sm:p-5">
                  <ShieldCheck className="size-6 text-success" aria-hidden="true" />
                  <p className="mt-3 text-sm font-bold text-plum">{c.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{c.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Training material */}
        <TrainingSection />

        {/* Services */}
        <section aria-labelledby="services-title" className="py-10">
          <div className="mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-8">
            <h2 id="services-title" className="font-display text-2xl text-plum sm:text-[1.9rem]">
              Our nanny services in Bangalore
            </h2>
            <p className="mt-1 text-sm text-muted">Prices are before 18% GST.</p>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {services.map((s) => (
                <li key={s.id} className="flex flex-col overflow-hidden rounded-[22px] border border-line bg-white">
                  <div className="relative aspect-[2/1] bg-beige sm:aspect-[3/2]">
                    <Image src={s.image.src} alt={s.image.alt} fill sizes="(min-width: 1024px) 260px, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="font-display text-lg text-plum">{s.name}</h3>
                    <p className="mt-1 flex-1 text-sm text-ink/75">{s.shortDescription}</p>
                    <p className="mt-3 text-sm font-bold text-plum">
                      {s.quoteOnly ? `${inr(s.plans[0]!.price)} – ${inr(s.plans[0]!.priceMax ?? s.plans[0]!.price)} / day` : `From ${inr(s.price ?? s.plans[0]!.price)}`}
                    </p>
                    <div className="mt-3">
                      <LandingBookButton serviceId={s.id as BookableServiceId} size="sm" variant="secondary">
                        Book {s.name}
                      </LandingBookButton>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* What each caregiver does (Japa / Live-In / Day) */}
        <section aria-labelledby="scope-title" className="pb-10">
          <div className="mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-8">
            <h2 id="scope-title" className="font-display text-2xl text-plum sm:text-[1.9rem]">
              Japa nanny, live-in nanny or day nanny: what each one does
            </h2>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {SCOPE_OF_WORK.map((sc) => (
                <article key={sc.id} className="rounded-[22px] border border-line bg-paper p-5">
                  <h3 className="font-display text-xl text-plum">{sc.title}</h3>
                  <p className="mt-1 text-xs text-muted">{sc.subtitle}</p>
                  <ul className="mt-4 space-y-2">
                    {sc.included.map((t) => (
                      <li key={t} className="flex gap-2.5 text-sm text-ink/80">
                        <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                        {t}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Areas */}
        <section aria-labelledby="areas-title" className="pb-12">
          <div className="mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-8">
            <h2 id="areas-title" className="font-display text-2xl text-plum sm:text-[1.9rem]">
              Nannies across Bangalore
            </h2>
            <p className="mt-1 text-sm text-muted">We match caregivers who live close to you, so travel is short and timings are reliable.</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {AREAS.map((a) => (
                <li key={a} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-sm text-plum">
                  <MapPin className="size-3.5 text-rose-deep" aria-hidden="true" /> {a}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-muted">Also serving Hyderabad and Delhi NCR.</p>
          </div>
        </section>


        {/* FAQs (native <details> so answers are in the HTML) */}
        <section aria-labelledby="faq-title" className="py-12">
          <div className="mx-auto max-w-[900px] px-4 sm:px-6 lg:px-8">
            <h2 id="faq-title" className="font-display text-2xl text-plum sm:text-[1.9rem]">
              Frequently asked questions
            </h2>
            <div className="mt-5 divide-y divide-line rounded-[20px] border border-line bg-white">
              {FAQS.map((f, i) => (
                <details key={f.q} className="group px-5 py-4" open={i === 0}>
                  <summary className="cursor-pointer list-none text-[0.95rem] font-semibold text-plum marker:hidden">
                    <span className="flex items-start justify-between gap-4">
                      {f.q}
                      <span className="text-rose-deep transition group-open:rotate-45" aria-hidden="true">
                        +
                      </span>
                    </span>
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-ink/80">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Continue to the full site */}
        <section className="pb-14">
          <div className="mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-start justify-between gap-5 rounded-[26px] border border-line bg-paper p-6 sm:flex-row sm:items-center sm:p-8">
              <div>
                <h2 className="font-display text-2xl text-plum">See plans, prices and nannies near you</h2>
                <p className="mt-1 text-sm text-muted">Explore HeyNanny: compare plans, see how it works and book online.</p>
              </div>
              <Link href="/" className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-plum px-6 font-semibold text-milk hover:bg-plum-soft">
                Go to HeyNanny home <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <WhatsAppLead />
    </AppProviders>
  );
}
