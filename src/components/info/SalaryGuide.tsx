import { Heart, House, Info, Sun, Users } from "lucide-react";

import { SALARY_GUIDE, SALARY_NOTE } from "@/config/salaries";

const ICONS = { day: Sun, "live-in": House, japa: Heart } as const;

/** Nanny salary guide (monthly, indicative). Used on the Become a Caregiver page. */
export function SalaryGuide() {
  // Wider than the 760px text column on desktop, so three cards fit side by side.
  return (
    <section aria-labelledby="salary-guide" className="mt-6 lg:w-[1036px] lg:max-w-[calc(100vw-4rem)]">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-rose-deep">Salary guide</p>
      <h3 id="salary-guide" className="mt-1 font-display text-[1.6rem] leading-tight text-plum">
        Nanny Salaries
      </h3>
      <p className="mt-1 text-sm text-muted">Indicative monthly salaries based on experience, location and requirements.</p>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        {SALARY_GUIDE.map((g) => {
          const Icon = ICONS[g.id];
          return (
            <article key={g.id} className="flex flex-col rounded-[22px] border border-line bg-paper p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-blush text-plum">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h4 className="font-display text-xl leading-tight text-plum">{g.title}</h4>
                  <p className="mt-0.5 text-xs leading-snug text-muted">{g.subtitle}</p>
                </div>
              </div>
              <dl className="mt-4 space-y-2">
                {g.rows.map((r) => (
                  <div
                    key={r.label}
                    className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 ${r.twins ? "bg-[#E6EBF5]" : "bg-blush/45"}`}
                  >
                    <dt className="flex items-center gap-2 text-sm">
                      {r.twins ? <Users className="size-4 shrink-0 text-plum" aria-hidden="true" /> : null}
                      <span>
                        <span className="block font-semibold text-plum">{r.label}</span>
                        {r.note ? <span className="block text-xs text-muted">{r.note}</span> : null}
                      </span>
                    </dt>
                    <dd className="text-right text-[0.95rem] font-bold leading-tight text-plum tabular-nums">{r.amount}</dd>
                  </div>
                ))}
              </dl>
            </article>
          );
        })}
      </div>

      <p className="mt-4 flex gap-2.5 rounded-2xl bg-blush/50 px-4 py-3 text-xs leading-relaxed text-ink/80">
        <Info className="mt-0.5 size-4 shrink-0 text-rose-deep" aria-hidden="true" />
        {SALARY_NOTE}
      </p>
    </section>
  );
}
