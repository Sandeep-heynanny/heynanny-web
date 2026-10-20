import { ArrowRight, CircleAlert, RefreshCw, ShieldCheck, Smartphone, Target } from "lucide-react";

import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { WHY_PROBLEMS, WHY_SOLUTIONS } from "@/config/content";

const ICONS = { shield: ShieldCheck, target: Target, phone: Smartphone, refresh: RefreshCw } as const;

export function WhyHeyNanny() {
  return (
    <section id="why" aria-labelledby="why-title" className="scroll-mt-20 py-8 md:py-10">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            id="why-title"
            eyebrow="Why HeyNanny"
            title="Finding reliable care shouldn't be this hard"
            subtitle="Indian families need safe, dependable care, but the search is still slow and uncertain. We're changing that."
          />
        </Reveal>

        <div className="mt-5 grid items-stretch gap-4 lg:grid-cols-[1fr_auto_1.35fr]">
          <Reveal className="rounded-[22px] border border-line bg-paper p-4 sm:p-5">
            <h3 className="text-sm font-bold text-plum">What families face today</h3>
            <ul className="mt-3 space-y-3">
              {WHY_PROBLEMS.map((p) => (
                <li key={p.title} className="flex gap-2.5">
                  <CircleAlert className="mt-0.5 size-4 shrink-0 text-rose-deep" strokeWidth={1.8} aria-hidden="true" />
                  <p className="text-xs">
                    <span className="block font-semibold text-plum">{p.title}</span>
                    <span className="text-muted">{p.body}</span>
                  </p>
                </li>
              ))}
            </ul>
          </Reveal>

          <div aria-hidden="true" className="hidden items-center lg:flex">
            <span className="grid size-9 place-items-center rounded-full bg-plum text-milk">
              <ArrowRight className="size-4" />
            </span>
          </div>

          <div className="rounded-[22px] bg-plum p-4 text-milk sm:p-5">
            <h3 className="text-sm font-bold">How HeyNanny helps</h3>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {WHY_SOLUTIONS.map((s) => {
                const Icon = ICONS[s.icon];
                return (
                  <li key={s.title} className="flex gap-3 rounded-2xl bg-milk/[0.07] p-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blush text-plum">
                      <Icon className="size-4" strokeWidth={1.7} aria-hidden="true" />
                    </span>
                    <p className="text-xs">
                      <span className="block font-semibold text-milk">{s.title}</span>
                      <span className="text-blush/85">{s.body}</span>
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
