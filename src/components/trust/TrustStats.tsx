import { Heart, ShieldCheck, Star, Users } from "lucide-react";

import { FootstepTrail } from "@/components/ui/Footprints";
import { Reveal } from "@/components/ui/Reveal";
import { TRUST_STATS } from "@/config/content";

const ICONS = { users: Users, heart: Heart, star: Star, shield: ShieldCheck } as const;

export function TrustStats() {
  return (
    <section aria-labelledby="trust-title" className="relative bg-plum text-milk">
      {/* soft curved top edge */}
      <svg aria-hidden="true" viewBox="0 0 1440 48" preserveAspectRatio="none" className="absolute inset-x-0 -top-px h-8 w-full text-milk md:h-12">
        <path d="M0 0h1440v14c-240 30-480 34-720 14S240 0 0 30z" fill="currentColor" />
      </svg>

      <div className="relative mx-auto max-w-[1200px] px-4 pb-14 pt-10 sm:px-6 md:pb-16 md:pt-12 lg:px-8">
        <Reveal className="relative mx-auto max-w-3xl text-center">
          <h2 id="trust-title" className="font-display text-2xl leading-[1.1] sm:text-[1.75rem]">
            Trusted by families across the city
          </h2>
          <FootstepTrail size="sm" className="absolute -right-2 -top-8 hidden sm:block" />
        </Reveal>

        <div className="mx-auto mt-7 grid max-w-3xl grid-cols-2 gap-x-6 gap-y-7 lg:grid-cols-4">
          {TRUST_STATS.map((s) => {
            const Icon = ICONS[s.icon];
            return (
              <div key={s.label} className="flex flex-col items-center text-center">
                <Icon className="size-6 text-rose" strokeWidth={1.4} aria-hidden="true" />
                <p className="mt-2 font-display text-2xl sm:text-3xl">{s.value}</p>
                <p className="mt-1 text-xs text-blush/85">{s.label}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* organic curved bottom edge */}
      <svg aria-hidden="true" viewBox="0 0 1440 80" preserveAspectRatio="none" className="absolute inset-x-0 -bottom-px h-12 w-full text-milk md:h-20">
        <path d="M0 80V46c160-34 360-46 560-18s420 44 620 10c100-17 180-24 260-20v62z" fill="currentColor" />
      </svg>
    </section>
  );
}
