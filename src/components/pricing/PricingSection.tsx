"use client";

import { WhatsAppButton } from "@/components/whatsapp/WhatsAppButton";
import { ArrowRight, Baby, BadgeCheck, CalendarClock, HeartHandshake, IndianRupee, MoonStar, ShieldCheck } from "lucide-react";
import { useEffect, useRef } from "react";

import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { BOOKABLE_SERVICES, careTypesForPlan } from "@/config/services";
import { planParams, track } from "@/lib/analytics";
import { formatInr, formatRs, withGst } from "@/lib/format";
import { useBooking } from "@/providers/BookingProvider";
import type { BookableServiceId, Service, ServicePlan } from "@/types/service";

const SERVICE_ICONS: Record<BookableServiceId, typeof Baby> = { "live-in": MoonStar, "day-nanny": Baby, japa: HeartHandshake, flexi: CalendarClock };

const ASSURANCES = [
  { icon: ShieldCheck, title: "Transparent pricing", body: "No hidden costs" },
  { icon: IndianRupee, title: "Flexible options", body: "Plans for every need" },
  { icon: BadgeCheck, title: "Verified caregivers", body: "Trained and experienced" },
] as const;

function PlanCard({ service, plan, onBook }: { service: Service; plan: ServicePlan; onBook: () => void }) {
  return (
    <li className="flex h-full flex-col rounded-[18px] border border-line bg-paper p-3.5 text-center">
      <p className="text-sm font-bold text-plum">{plan.label}</p>
      <p className="mx-auto mt-1 rounded-full bg-blush px-2.5 py-0.5 text-[0.68rem] font-semibold text-plum">Valid {plan.detail}</p>
      {/* Two costs, two payments (Sandeep, 2026-11-29): who you pay and how
          often, before the number, so the fee doesn't read as the whole price. */}
      <p className="mt-3 text-[0.68rem] font-semibold text-muted">You pay HeyNanny (one-time)</p>
      <p className="mt-0.5 font-display text-[1.35rem] leading-none text-plum">
        {formatRs(plan.price, false)}
        <span className="ml-1 font-sans text-[0.68rem] font-semibold text-muted">+ GST</span>
      </p>
      {service.nannySalaryFrom && (
        <>
          <p className="mt-3 text-[0.68rem] font-semibold text-muted">You pay your nanny (every month)</p>
          <p className="mt-0.5 font-display text-[1.2rem] leading-none text-plum">
            {service.nannySalary?.startsWith("from") && <span className="mr-1 font-sans text-[0.68rem] font-semibold text-muted">from</span>}
            {formatInr(service.nannySalaryFrom)}
            <span className="font-sans text-[0.68rem] font-semibold text-muted">/month</span>
          </p>
        </>
      )}
      <p className="mt-3 flex-1 text-xs leading-snug text-muted">{plan.blurb}</p>
      {service.careTypes && (
        <p className="mt-2 text-[0.68rem] font-semibold text-rose-deep">
          {careTypesForPlan(service, plan.id)
            .map((c) => c.label)
            .join(" · ")}
        </p>
      )}
      <button
        type="button"
        onClick={onBook}
        aria-label={`Book ${service.name} ${plan.label} plan, ${plan.detail}`}
        className="mt-3 rounded-full border border-plum/20 px-3 py-1.5 text-xs font-bold text-plum transition hover:bg-plum hover:text-milk focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
      >
        Choose {plan.label}
      </button>
      {service.nannySalaryFrom && (
        <p className="mt-2 text-[0.66rem] leading-snug text-muted">
          First month total: about{" "}
          <span className="font-semibold text-plum">{formatInr(withGst(plan.price) + service.nannySalaryFrom)}</span> ({formatInr(withGst(plan.price))} fee incl.
          GST + {formatInr(service.nannySalaryFrom)} salary)
        </p>
      )}
    </li>
  );
}

export function PricingSection() {
  const { openBooking } = useBooking();
  const sectionRef = useRef<HTMLElement>(null);

  // Analytics: log once per page view when the plans are actually seen.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          track("view_plans");
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={sectionRef} id="plans" aria-labelledby="plans-title" className="scroll-mt-20 py-8 md:py-10">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            id="plans-title"
            eyebrow="Plans & pricing"
            title="Simple plans for every stage"
            subtitle="Two costs, two payments."
          />
        </Reveal>

        <ol aria-label="How pricing works" className="mx-auto mt-4 grid max-w-3xl gap-2.5 sm:grid-cols-2">
          <li className="flex gap-3 rounded-[18px] border border-line bg-paper px-4 py-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-plum text-xs font-bold text-milk">1</span>
            <p className="text-xs leading-relaxed text-muted">
              <span className="block text-sm font-bold text-plum">One-time HeyNanny fee</span>
              Pays for matching, verification and replacements. Paid to us, plus 18% GST.
            </p>
          </li>
          <li className="flex gap-3 rounded-[18px] border border-line bg-paper px-4 py-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-plum text-xs font-bold text-milk">2</span>
            <p className="text-xs leading-relaxed text-muted">
              <span className="block text-sm font-bold text-plum">Monthly nanny salary</span>
              Paid directly to your nanny each month. HeyNanny doesn&apos;t take any of it.
            </p>
          </li>
        </ol>

        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {BOOKABLE_SERVICES.filter((s) => !s.quoteOnly).map((service) => {
            const Icon = SERVICE_ICONS[service.id];
            return (
              <div key={service.id} className="rounded-[24px] border border-line bg-beige/50 p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-blush text-plum">
                    <Icon className="size-5" strokeWidth={1.6} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-display text-lg leading-tight text-plum">{service.name} plans</h3>
                    <p className="text-xs text-muted">{service.tagline}</p>
                  </div>
                </div>
                <ul
                  className="mt-4 grid grid-cols-2 gap-2.5"
                >
                  {service.plans.map((plan) => (
                    <PlanCard
                      key={plan.id}
                      service={service}
                      plan={plan}
                      onBook={() => {
                        track("select_plan", { source: "plan_card", ...planParams(service.id, plan.id) });
                        openBooking({ serviceId: service.id, source: "plan_card" });
                      }}
                    />
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {BOOKABLE_SERVICES.filter((s) => s.quoteOnly).map((service) => {
          const plan = service.plans[0];
          if (!plan) return null;
          const Icon = SERVICE_ICONS[service.id];
          return (
            <div
              key={service.id}
              className="mt-4 flex flex-col gap-4 rounded-[24px] border border-line bg-beige/50 p-4 sm:p-5 md:flex-row md:items-center md:justify-between"
            >
              <div className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-blush text-plum">
                  <Icon className="size-5" strokeWidth={1.6} aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-display text-lg leading-tight text-plum">{service.name}</h3>
                  <p className="text-xs text-muted">{service.tagline}</p>
                  <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-muted">{service.shortDescription}</p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-4 md:justify-end">
                <div className="md:text-right">
                  <p className="text-[0.68rem] font-semibold uppercase tracking-wide text-rose-deep">{service.plans.map((p) => p.label.replace(" Nanny", "")).join(", ")} · starting at</p>
                  <p className="font-display text-[1.45rem] leading-none text-plum">
                    {formatRs(plan.price, false)}
                    <span className="ml-1 font-sans text-[0.68rem] text-muted">+ GST / day</span>
                  </p>
                  {plan.priceMax && (
                    <p className="mt-1 text-[0.68rem] text-muted">
                      {formatRs(plan.price, false)} - {formatRs(plan.priceMax, false)} by distance · confirmed before booking
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    track("select_plan", { source: "plan_card", ...planParams(service.id, plan.id) });
                    openBooking({ serviceId: service.id, planId: plan.id, source: "plan_card" });
                  }}
                  aria-label={`Book ${service.name}, ${plan.label}`}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-plum px-4 py-2 text-xs font-bold text-milk transition hover:bg-plum/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum"
                >
                  Book a day
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}

        <ul className="mt-4 grid gap-3 rounded-[20px] border border-line bg-paper px-4 py-3 sm:grid-cols-3">
          {ASSURANCES.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex items-center gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-blush text-plum">
                <Icon className="size-4" strokeWidth={1.6} aria-hidden="true" />
              </span>
              <p className="text-xs">
                <span className="block font-bold text-plum">{title}</span>
                <span className="text-muted">{body}</span>
              </p>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-col items-center justify-center gap-3 text-center sm:flex-row">
          <p className="text-sm text-muted">Not sure which plan suits your family?</p>
          <WhatsAppButton from="pricing" size="sm" label="Ask us on WhatsApp" />
        </div>
      </div>
    </section>
  );
}
