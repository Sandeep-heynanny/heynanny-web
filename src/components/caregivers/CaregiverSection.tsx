import { GraduationCap, ShieldCheck, Star, TrendingUp } from "lucide-react";
import Image from "next/image";

import { LinkButton } from "@/components/ui/Button";
import { FootstepTrail } from "@/components/ui/Footprints";
import { Reveal } from "@/components/ui/Reveal";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { CAREGIVER_APPLY_HREF, CAREGIVER_BENEFITS } from "@/config/content";
import { MOCK_NANNIES } from "@/config/nannies";

const ICONS = { training: GraduationCap, shield: ShieldCheck, growth: TrendingUp, star: Star } as const;
const FACES = MOCK_NANNIES.slice(0, 3);

export function CaregiverSection() {
  return (
    <section id="caregivers" aria-labelledby="caregivers-title" className="scroll-mt-20 py-8 md:py-10">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <Reveal className="relative grid items-center gap-6 overflow-hidden rounded-[24px] bg-plum p-5 text-milk sm:p-7 lg:grid-cols-[1fr_1.25fr] lg:gap-10">
          <svg aria-hidden="true" viewBox="0 0 600 600" className="pointer-events-none absolute -left-24 -top-28 size-80 text-milk/[0.05]">
            <circle cx="300" cy="300" r="300" fill="currentColor" />
          </svg>

          <div className="relative">
            <Eyebrow className="!text-blush">Empowering women, changing lives</Eyebrow>
            <h2 id="caregivers-title" className="mt-2 font-display text-2xl leading-[1.1] sm:text-[1.75rem]">
              Stronger caregivers. Stronger families.
            </h2>
            <p className="mt-2 max-w-md text-sm text-blush/90">
              We train and enable women with professional caregiving skills, helping them build sustainable livelihoods with
              dignity. Better opportunities for caregivers mean better care for your family.
            </p>

            <div className="mt-5 flex items-center gap-4">
              <div className="flex -space-x-3">
                {FACES.map((n) => (
                  <Image key={n.id} src={n.photo} alt={`${n.name}, HeyNanny caregiver`} width={48} height={48} className="size-11 rounded-full bg-blush ring-2 ring-plum" />
                ))}
              </div>
              <LinkButton href={CAREGIVER_APPLY_HREF} target="_blank" rel="noopener noreferrer" variant="milk" size="md" arrow>
                Become a caregiver
              </LinkButton>
            </div>
          </div>

          <ul className="relative grid gap-3 sm:grid-cols-2">
            {CAREGIVER_BENEFITS.map((b) => {
              const Icon = ICONS[b.icon];
              return (
                <li key={b.title}>
                  <div className="flex h-full gap-3 rounded-2xl bg-milk/[0.07] p-3.5">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blush text-plum">
                      <Icon className="size-4" strokeWidth={1.6} aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold">{b.title}</h3>
                      <p className="mt-0.5 text-xs text-blush/85">{b.body}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <FootstepTrail size="sm" className="absolute bottom-4 right-6 hidden opacity-60 lg:block" />
        </Reveal>
      </div>
    </section>
  );
}
