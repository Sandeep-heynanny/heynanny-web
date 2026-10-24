import { CircleCheck, CircleX, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { FinalCta } from "@/components/cta/FinalCta";
import { LandingBookButton } from "@/components/landing/LandingBookButton";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { MobileBookBar } from "@/components/layout/MobileBookBar";
import { WhatsAppButton } from "@/components/whatsapp/WhatsAppButton";
import { WhatsAppLead, type WhatsAppCareType } from "@/components/whatsapp/WhatsAppLead";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { SCOPE_OF_WORK, STEPS, VERIFICATION_CHECKS } from "@/config/content";
import { AREA_PAGES, getLandingPage, LANDING_PAGES, SERVICE_PAGES, type LandingPage } from "@/config/landing-pages";
import { SERVICES } from "@/config/services";
import { SITE_NAME, SITE_URL } from "@/config/site";
import { AppProviders } from "@/providers/AppProviders";
import type { BookableServiceId } from "@/types/service";

export const dynamicParams = false;

export function generateStaticParams() {
  return LANDING_PAGES.map((p) => ({ slug: p.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getLandingPage((await params).slug);
  if (!page) return {};
  const url = `/${page.slug}`;
  return {
    title: page.metaTitle,
    description: page.metaDescription,
    alternates: { canonical: url },
    openGraph: { type: "website", url, siteName: SITE_NAME, title: page.metaTitle, description: page.metaDescription, locale: "en_IN" },
    twitter: { card: "summary_large_image", title: page.metaTitle, description: page.metaDescription },
  };
}

const WA_CARE: Record<string, WhatsAppCareType> = { japa: "Japa Care (newborn)", "live-in": "Live-In Nanny", "day-nanny": "Day Nanny" };

const inr = (n: number) => `Rs. ${n.toLocaleString("en-IN")}`;

function structuredData(page: LandingPage) {
  const url = `${SITE_URL}/${page.slug}`;
  const service = page.kind === "service" ? SERVICES.find((s) => s.id === page.serviceId) : undefined;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: page.linkLabel, item: url },
        ],
      },
      {
        "@type": "Service",
        name: page.kind === "service" ? `${service?.name ?? page.linkLabel} in Bangalore` : `Nanny services in ${page.area}, Bangalore`,
        serviceType: page.kind === "service" ? service?.name : "Nanny service",
        url,
        provider: { "@id": `${SITE_URL}/#organization` },
        areaServed: page.kind === "area" ? { "@type": "Place", name: `${page.area}, Bengaluru` } : { "@type": "City", name: "Bengaluru" },
        ...(service?.plans.length
          ? {
              offers: service.plans.map((p) => ({
                "@type": "Offer",
                name: `${p.label} (${p.detail})`,
                price: p.price,
                priceCurrency: "INR",
                priceSpecification: { "@type": "PriceSpecification", price: p.price, priceCurrency: "INR", valueAddedTaxIncluded: false },
              })),
            }
          : {}),
      },
      {
        "@type": "FAQPage",
        mainEntity: page.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };
}

export default async function LandingPageRoute({ params }: Props) {
  const page = getLandingPage((await params).slug);
  if (!page) notFound();

  const plansFor = page.kind === "service" ? SERVICES.filter((s) => s.id === page.serviceId) : SERVICES.filter((s) => s.available && s.plans.length && !s.quoteOnly);
  const scope = page.kind === "service" ? SCOPE_OF_WORK.find((s) => s.id === page.scopeId) : undefined;
  const nearby = page.kind === "area" ? AREA_PAGES.filter((a) => page.nearby.includes(a.slug)) : AREA_PAGES;
  const otherServices = SERVICE_PAGES.filter((s) => s.slug !== page.slug);

  return (
    <AppProviders>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(page)) }} />
      <Header />
      <main className="mx-auto max-w-[1100px] px-4 sm:px-6 lg:px-8">
        {/* Hero */}
        <section className="pb-8 pt-8 md:pb-12 md:pt-14">
          <nav aria-label="Breadcrumb" className="text-xs text-muted">
            <ol className="flex items-center gap-1.5">
              <li>
                <Link href="/" className="hover:text-plum">Home</Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page" className="text-plum">{page.linkLabel}</li>
            </ol>
          </nav>
          <Eyebrow className="mt-6">
            {page.kind === "area" ? (
              <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" aria-hidden="true" /> {page.area}, Bengaluru</span>
            ) : (
              "Verified · Trained · Background-checked"
            )}
          </Eyebrow>
          <h1 className="mt-2 max-w-3xl font-display text-[2rem] leading-[1.08] text-plum sm:text-[2.6rem]">{page.h1}</h1>
          <div className="mt-4 max-w-2xl space-y-3 text-[0.98rem] leading-relaxed text-ink/80">
            {page.intro.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <LandingBookButton serviceId={page.kind === "service" ? page.serviceId : undefined} />
            <WhatsAppButton from="landing_hero" size="lg" careType={page.kind === "service" ? WA_CARE[page.serviceId] : undefined} />
            <a href="#plans" className="text-sm font-semibold text-plum underline decoration-rose underline-offset-4">See plans and prices</a>
          </div>
        </section>

        {/* Who it's for / local notes */}
        <section aria-labelledby="fit-title" className="rounded-[24px] border border-line bg-paper p-5 sm:p-7">
          <h2 id="fit-title" className="font-display text-xl text-plum sm:text-2xl">
            {page.kind === "service" ? "Who it's for" : `Childcare in ${page.area}`}
          </h2>
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {(page.kind === "service" ? page.whoFor : page.localNotes).map((t) => (
              <li key={t} className="flex gap-2.5 text-sm text-ink/80">
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </section>

        {/* Plans */}
        <section id="plans" aria-labelledby="plans-title" className="scroll-mt-24 py-10">
          <h2 id="plans-title" className="font-display text-xl text-plum sm:text-2xl">
            {page.kind === "service" ? `${plansFor[0]?.name ?? ""} plans` : `Plans for families in ${page.area}`}
          </h2>
          <p className="mt-1 text-sm text-muted">Prices are before 18% GST, which is added at checkout.</p>
          {page.kind === "service" ? (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {plansFor.flatMap((s) =>
                s.plans.map((p) => (
                  <article key={`${s.id}-${p.id}`} className="flex flex-col rounded-[20px] border border-line bg-white p-5">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-rose-deep">{s.name}</p>
                    <h3 className="mt-1 font-display text-lg text-plum">
                      {p.label} <span className="text-sm font-sans font-semibold text-muted">· {p.detail}</span>
                    </h3>
                    <p className="mt-2 text-2xl font-bold text-plum">
                      {inr(p.price)} <span className="text-xs font-semibold text-muted">+ GST</span>
                    </p>
                    <p className="mt-2 flex-1 text-sm text-ink/75">{p.blurb}</p>
                    <div className="mt-4">
                      <LandingBookButton serviceId={s.id as BookableServiceId} planId={p.id} size="sm" variant="secondary">
                        Choose {p.label}
                      </LandingBookButton>
                    </div>
                  </article>
                )),
              )}
            </div>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {plansFor.map((s) => (
                <article key={s.id} className="flex flex-col rounded-[20px] border border-line bg-white p-5">
                  <h3 className="font-display text-lg text-plum">{s.name}</h3>
                  <p className="mt-1 text-sm text-ink/75">{s.tagline}</p>
                  <ul className="mt-3 flex-1 space-y-1.5 border-t border-line pt-3 text-sm">
                    {s.plans.map((p) => (
                      <li key={p.id} className="flex items-baseline justify-between gap-3">
                        <span className="text-ink/80">
                          {p.label} <span className="text-muted">· {p.detail}</span>
                        </span>
                        <span className="font-bold text-plum">{inr(p.price)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4">
                    <LandingBookButton serviceId={s.id as BookableServiceId} size="sm" variant="secondary">
                      Book {s.name}
                    </LandingBookButton>
                  </div>
                </article>
              ))}
            </div>
          )}
          {page.kind === "area" && (
            <p className="mt-4 text-sm text-muted">
              Need help for just one day? Flexi Care is available from Rs. 2,000 + GST per day, depending on distance.
            </p>
          )}
        </section>

        {/* Scope of work (service pages) */}
        {scope && (
          <section aria-labelledby="scope-title" className="pb-10">
            <h2 id="scope-title" className="font-display text-xl text-plum sm:text-2xl">What a {scope.title} does</h2>
            <p className="mt-1 text-sm text-muted">{scope.subtitle}</p>
            <div className="mt-5 grid gap-4 md:grid-cols-[1.4fr_1fr]">
              <div className="rounded-[20px] border border-line bg-white p-5">
                <h3 className="text-sm font-bold text-plum">Included</h3>
                <ul className="mt-3 space-y-2">
                  {scope.included.map((t) => (
                    <li key={t} className="flex gap-2.5 text-sm text-ink/80">
                      <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-[20px] border border-line bg-white p-5">
                <h3 className="text-sm font-bold text-plum">Not included</h3>
                <ul className="mt-3 space-y-2">
                  {scope.excluded.map((t) => (
                    <li key={t} className="flex gap-2.5 text-sm text-ink/80">
                      <CircleX className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {/* Verification + process */}
        <section aria-labelledby="trust-title" className="grid gap-6 pb-10 md:grid-cols-2">
          <div className="rounded-[20px] bg-plum p-6 text-milk">
            <h2 id="trust-title" className="font-display text-xl">How we verify every caregiver</h2>
            <ul className="mt-4 space-y-3">
              {VERIFICATION_CHECKS.map((c) => (
                <li key={c.title}>
                  <p className="text-sm font-bold">{c.title}</p>
                  <p className="text-xs text-blush/85">{c.body}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[20px] border border-line bg-paper p-6">
            <h2 className="font-display text-xl text-plum">How it works</h2>
            <ol className="mt-4 space-y-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="flex gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-blush text-xs font-bold text-plum">{i + 1}</span>
                  <span>
                    <span className="block text-sm font-bold text-plum">{s.title}</span>
                    <span className="block text-xs text-muted">{s.body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* FAQs: native <details> so answers are in the HTML for search engines */}
        <section aria-labelledby="faq-title" className="pb-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="faq-title" className="font-display text-xl text-plum sm:text-2xl">Frequently asked questions</h2>
            <WhatsAppButton from="landing_faq" size="sm" label="Ask a question on WhatsApp" />
          </div>
          <div className="mt-4 divide-y divide-line rounded-[20px] border border-line bg-white">
            {page.faqs.map((f, i) => (
              <details key={f.q} className="group px-5 py-4" open={i === 0}>
                <summary className="cursor-pointer list-none text-[0.95rem] font-semibold text-plum marker:hidden">
                  <span className="flex items-start justify-between gap-4">
                    {f.q}
                    <span className="text-rose-deep transition group-open:rotate-45" aria-hidden="true">+</span>
                  </span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-ink/80">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Internal links */}
        <section aria-labelledby="more-title" className="grid gap-6 pb-12 sm:grid-cols-2">
          <nav aria-labelledby="more-title">
            <h2 id="more-title" className="text-xs font-bold uppercase tracking-[0.16em] text-rose-deep">
              {page.kind === "area" ? `Nannies near ${page.area}` : "Nannies across Bengaluru"}
            </h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {nearby.map((a) => (
                <li key={a.slug}>
                  <a href={`/${a.slug}`} className="inline-flex items-center gap-1 rounded-full border border-line bg-white px-3 py-1.5 text-sm text-plum hover:border-rose">
                    <MapPin className="size-3.5 text-rose-deep" aria-hidden="true" /> {a.area}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Services">
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-rose-deep">
              {page.kind === "service" ? "Other services" : "Services in Bengaluru"}
            </h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {otherServices.map((s) => (
                <li key={s.slug}>
                  <a href={`/${s.slug}`} className="inline-flex rounded-full border border-line bg-white px-3 py-1.5 text-sm text-plum hover:border-rose">
                    {s.linkLabel}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </section>
      </main>
      <FinalCta />
      <Footer />
      <MobileBookBar />
      <WhatsAppLead />
    </AppProviders>
  );
}
