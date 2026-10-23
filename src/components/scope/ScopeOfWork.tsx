import { CircleCheck, CircleX, HeartHandshake, Info, MoonStar, Sun } from "lucide-react";

import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { SCOPE_NOTES, SCOPE_OF_WORK } from "@/config/content";

const ICONS = { japa: HeartHandshake, day: Sun, "live-in": MoonStar } as const;

export function ScopeOfWork() {
  return (
    <section id="scope" aria-labelledby="scope-title" className="scroll-mt-20 py-8 md:py-10">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            id="scope-title"
            eyebrow="Scope of work"
            title="What your nanny will do"
            subtitle="Clear duties from day one, so everyone knows what to expect."
          />
        </Reveal>

        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {SCOPE_OF_WORK.map((role) => {
            const Icon = ICONS[role.icon];
            return (
              <article
                key={role.id}
                aria-labelledby={`scope-${role.id}`}
                className="flex flex-col rounded-[24px] border border-line bg-paper p-4 sm:p-5"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-blush text-plum">
                    <Icon className="size-5" strokeWidth={1.6} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 id={`scope-${role.id}`} className="font-display text-lg leading-tight text-plum">
                      {role.title}
                    </h3>
                    <p className="text-xs text-muted">{role.subtitle}</p>
                  </div>
                </div>

                <p className="mt-4 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-plum">Included</p>
                <ul className="mt-2 space-y-2">
                  {role.included.map((item) => (
                    <li key={item} className="flex gap-2 text-xs leading-snug text-plum">
                      <CircleCheck className="mt-px size-4 shrink-0 text-success" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>

                <p className="mt-4 border-t border-line pt-3 text-[0.68rem] font-bold uppercase tracking-[0.14em] text-rose-deep">
                  Not included
                </p>
                <ul className="mt-2 space-y-2">
                  {role.excluded.map((item) => (
                    <li key={item} className="flex gap-2 text-xs leading-snug text-muted">
                      <CircleX className="mt-px size-4 shrink-0 text-rose-deep/70" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>

        <div className="mt-4 rounded-[20px] border border-line bg-beige/50 p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-plum">
            <Info className="size-4 text-rose-deep" aria-hidden="true" />
            Important information
          </h3>
          <ul className="mt-3 grid gap-x-6 gap-y-2.5 md:grid-cols-2">
            {SCOPE_NOTES.map((n) => (
              <li key={n.title} className="text-xs leading-relaxed text-muted">
                <span className="font-bold text-plum">{n.title}:</span> {n.body}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
