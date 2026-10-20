import { Headphones, MessageSquareText, ShieldCheck, UserSearch, UserRoundCheck, Video } from "lucide-react";

import { FootstepTrail } from "@/components/ui/Footprints";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { STEPS } from "@/config/content";

const ICONS = {
  chat: MessageSquareText,
  match: UserSearch,
  verify: ShieldCheck,
  video: Video,
  joining: UserRoundCheck,
  support: Headphones,
} as const;

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="scroll-mt-20 py-8 md:py-10">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <Reveal className="rounded-[24px] border border-line bg-paper p-5 sm:p-6 lg:p-7">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionHeading
              id="how-title"
              eyebrow="Our process"
              title="From your need to the right care"
              subtitle="A simple, transparent and trusted process, in six steps."
            />
            <FootstepTrail size="sm" animated className="hidden sm:block" />
          </div>

          <ol className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            {STEPS.map((step, i) => {
              const Icon = ICONS[step.icon];
              return (
                <li key={step.title} className="relative rounded-[18px] bg-milk/70 p-3.5">
                  <div className="flex items-center gap-2">
                    <span className="grid size-10 place-items-center rounded-full bg-blush text-plum">
                      <Icon className="size-[18px]" strokeWidth={1.6} aria-hidden="true" />
                    </span>
                    <span className="font-display text-lg text-rose-deep" aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold text-plum">
                    <span className="sr-only">Step {i + 1}: </span>
                    {step.title}
                  </h3>
                  <p className="mt-1 text-xs leading-snug text-muted">{step.body}</p>
                </li>
              );
            })}
          </ol>
        </Reveal>
      </div>
    </section>
  );
}
