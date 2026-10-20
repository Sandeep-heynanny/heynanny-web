import { BadgeCheck, CircleCheck, FileCheck2, GraduationCap, IdCard, Languages, ShieldCheck, Star } from "lucide-react";
import Image from "next/image";

import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { VERIFICATION_CHECKS } from "@/config/content";
import { MOCK_NANNIES } from "@/config/nannies";

const ICONS = { id: IdCard, shield: ShieldCheck, references: FileCheck2, training: GraduationCap, star: Star } as const;

/** DEMO sample profile: illustrative only, built from the mock nanny data. */
const SAMPLE = MOCK_NANNIES[0]!;
const SAMPLE_BADGES = ["ID verified", "Background checked", "Trained by HeyNanny", `Experience: ${SAMPLE.experienceYears}+ years`];

export function SafetySection() {
  return (
    <section id="safety" aria-labelledby="safety-title" className="scroll-mt-20 py-8 md:py-10">
      <div className="mx-auto grid max-w-[1200px] items-center gap-6 px-4 sm:px-6 lg:grid-cols-[1.5fr_1fr] lg:gap-10 lg:px-8">
        <div>
          <Reveal>
            <SectionHeading
              id="safety-title"
              eyebrow="Caregiver verification"
              title="Verified. Trained. Trusted."
              subtitle="Every caregiver goes through our checks before she can be matched with your family."
            />
          </Reveal>

          <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {VERIFICATION_CHECKS.map((c, i) => {
              const Icon = ICONS[c.icon];
              return (
                <li key={c.title} className={i === VERIFICATION_CHECKS.length - 1 ? "sm:col-span-2" : undefined}>
                  <div
                    className="flex h-full gap-3 rounded-[18px] border border-line bg-paper p-3.5 transition-[transform,box-shadow] duration-200 hover:-translate-y-[2px] hover:shadow-soft"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blush text-plum">
                      <Icon className="size-4" strokeWidth={1.6} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-plum">{c.title}</h3>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">{c.body}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Sample verified profile */}
        <div className="mx-auto w-full max-w-[320px]">
          <figure className="relative rounded-[26px] border border-line bg-paper p-4 shadow-lift">
            <span className="absolute -top-3 left-4 rounded-full bg-plum px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-milk">
              Sample profile
            </span>
            <div className="flex items-center gap-3 pt-1">
              <Image src={SAMPLE.photo} alt="Sample verified HeyNanny caregiver profile photo" width={64} height={64} className="size-16 rounded-2xl bg-blush" />
              <div>
                <p className="flex items-center gap-1.5 font-bold text-plum">
                  {SAMPLE.name}
                  <BadgeCheck className="size-4 text-success" aria-label="Verified" />
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                  <Star className="size-3.5 fill-[#e3a64a] text-[#e3a64a]" aria-hidden="true" />
                  {SAMPLE.rating} · {SAMPLE.reviews} reviews
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                  <Languages className="size-3.5" aria-hidden="true" />
                  {SAMPLE.languages.join(", ")}
                </p>
              </div>
            </div>
            <ul className="mt-4 space-y-2 border-t border-line pt-3">
              {SAMPLE_BADGES.map((b) => (
                <li key={b} className="flex items-center gap-2 text-xs font-medium text-plum">
                  <CircleCheck className="size-4 text-success" aria-hidden="true" />
                  {b}
                </li>
              ))}
            </ul>
            <figcaption className="mt-3 text-[0.68rem] text-muted">Illustrative example of a verified caregiver profile.</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
