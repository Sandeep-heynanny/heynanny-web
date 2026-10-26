import { readFileSync } from "node:fs";
import path from "node:path";

import { Mail, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ApplyButtons } from "@/components/info/ApplyButtons";
import { headings, Markdown } from "@/components/info/Markdown";
import { LandingBookButton } from "@/components/landing/LandingBookButton";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { WhatsAppButton } from "@/components/whatsapp/WhatsAppButton";
import { WhatsAppLead } from "@/components/whatsapp/WhatsAppLead";
import { COMPANY, INFO_PAGES, type InfoSlug } from "@/config/info-pages";
import { SITE_NAME, SITE_URL } from "@/config/site";
import { AppProviders } from "@/providers/AppProviders";

const read = (slug: string) => readFileSync(path.join(process.cwd(), "src/content/pages", `${slug}.md`), "utf8");

export function infoMetadata(slug: InfoSlug): Metadata {
  const p = INFO_PAGES[slug];
  const url = `/${p.slug}`;
  return {
    title: p.metaTitle,
    description: p.metaDescription,
    alternates: { canonical: url },
    openGraph: { type: "article", url, siteName: SITE_NAME, title: p.metaTitle, description: p.metaDescription, locale: "en_IN" },
    twitter: { card: "summary", title: p.metaTitle, description: p.metaDescription },
  };
}

export function InfoPageView({ slug }: { slug: InfoSlug }) {
  const page = INFO_PAGES[slug];
  const legal = "legal" in page ? page.legal : undefined;
  const cta = "cta" in page ? page.cta : undefined;
  const source = read(page.slug);
  const toc = legal ? headings(source) : [];
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: page.title, item: `${SITE_URL}/${page.slug}` },
    ],
  };

  return (
    <AppProviders>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }} />
      <Header />
      <main>
        <section className="border-b border-line bg-paper">
          <div className="mx-auto max-w-[1100px] px-4 pb-10 pt-8 sm:px-6 md:pb-14 md:pt-12 lg:px-8">
            <nav aria-label="Breadcrumb" className="text-xs text-muted">
              <ol className="flex items-center gap-1.5">
                <li>
                  <Link href="/" className="hover:text-plum">
                    Home
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="text-plum">
                  {page.title}
                </li>
              </ol>
            </nav>
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-rose-deep">{page.eyebrow}</p>
            <h1 className="mt-2 max-w-3xl font-display text-[2.2rem] leading-[1.08] text-plum sm:text-[3rem]">{page.title}</h1>
            <p className="mt-3 max-w-2xl text-[1.05rem] text-ink/75">{page.subtitle}</p>
            {legal ? <p className="mt-4 text-sm font-semibold text-muted">Effective date: {legal.effectiveDate}</p> : null}
            {cta === "apply" ? (
              <div className="mt-6">
                <ApplyButtons />
              </div>
            ) : null}
          </div>
        </section>

        <div className={`mx-auto max-w-[1100px] px-4 py-10 sm:px-6 md:py-14 lg:px-8 ${toc.length ? "lg:grid lg:grid-cols-[240px_1fr] lg:gap-12" : ""}`}>
          {toc.length ? (
            <nav aria-label="On this page" className="mb-8 lg:mb-0">
              <div className="rounded-2xl border border-line bg-paper p-4 lg:sticky lg:top-24">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-rose-deep">On this page</p>
                <ol className="mt-3 space-y-1.5 text-sm">
                  {toc.map((h) => (
                    <li key={h.id}>
                      <a href={`#${h.id}`} className="text-muted hover:text-plum">
                        {h.text}
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            </nav>
          ) : null}

          <article className="max-w-[760px]">
            <Markdown source={source} />

            {cta === "book" ? (
              <div className="mt-12 flex flex-col items-start gap-4 rounded-[24px] bg-plum p-6 text-milk sm:flex-row sm:items-center sm:justify-between sm:p-8">
                <div>
                  <p className="font-display text-2xl">Find the right caregiver for your family</p>
                  <p className="mt-1 text-sm text-milk/75">Verified, trained nannies and Japa care, matched to your needs.</p>
                </div>
                <LandingBookButton variant="milk" />
              </div>
            ) : null}
            {cta === "support" ? (
              <div className="mt-10 flex flex-wrap items-center gap-3">
                <a href={`mailto:${COMPANY.email}`} className="inline-flex h-12 items-center gap-2 rounded-full bg-plum px-6 font-semibold text-milk hover:bg-plum-soft">
                  <Mail className="size-4" aria-hidden="true" /> Email {COMPANY.email}
                </a>
                <WhatsAppButton from={`info_${page.slug}`} size="lg" />
              </div>
            ) : null}

            <address className="mt-12 flex gap-3 border-t border-line pt-6 text-xs not-italic leading-relaxed text-muted">
              <MapPin className="mt-0.5 size-4 shrink-0 text-rose-deep" aria-hidden="true" />
              <span>
                <span className="font-semibold text-plum">{COMPANY.name}</span>
                <br />
                {COMPANY.address}
              </span>
            </address>
          </article>
        </div>
      </main>
      <Footer />
      <WhatsAppLead />
    </AppProviders>
  );
}
