import { Activity, Hand, HeartHandshake, Lightbulb } from "lucide-react";
import Image from "next/image";

/**
 * In-house trainee counsellor (child development and caregiver educator) block,
 * shown under the caregiver training photos. Photos and wording are from her
 * training sessions (Oct 2026).
 */
const LEARN = [
  { icon: Lightbulb, label: "Age-appropriate developmental activities" },
  { icon: Hand, label: "Motor skills and sensory play" },
  { icon: HeartHandshake, label: "Emotional and social development" },
  { icon: Activity, label: "Recognising developmental milestones" },
] as const;

const METHOD = [
  { step: "Pause", body: "Stay calm. Never shout, hit, threaten or frighten the child." },
  { step: "Understand", body: "Check what might be wrong: hungry, sleepy, uncomfortable, scared or hurt?" },
  { step: "Respond", body: "Speak softly, comfort the child and offer the right help." },
] as const;

export function BehaviourSpecialist() {
  return (
    <section aria-labelledby="specialist-title" className="mt-10 overflow-hidden rounded-[26px] border border-line bg-paper">
      <div className="grid lg:grid-cols-[0.8fr_1.2fr]">
        <figure className="relative aspect-[16/10] bg-beige lg:aspect-auto lg:min-h-[340px]">
          <Image
            src="/assets/training/specialist-01.webp"
            alt="Anokha, HeyNanny's in-house trainee counsellor, presenting to caregivers"
            fill
            sizes="(min-width: 1024px) 440px, 100vw"
            className="object-cover object-left-top"
          />
        </figure>

        <div className="p-5 sm:p-7">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-rose-deep">Behaviour &amp; child development</p>
          <h3 id="specialist-title" className="mt-2 font-display text-[1.7rem] leading-tight text-plum sm:text-[2rem]">
            Our in-house trainee counsellor
          </h3>
          <p className="mt-1 text-sm font-semibold text-muted">Anokha · In-house Trainee Counsellor | Child Development &amp; Caregiver Educator</p>
          <p className="mt-4 text-[0.95rem] leading-relaxed text-ink/80">
            Great childcare goes beyond meeting a child&apos;s daily needs. Anokha trains every HeyNanny caregiver to understand
            developmental milestones, encourage learning through play, and support each child&apos;s physical, cognitive and emotional
            growth.
          </p>

          <p className="mt-5 text-sm font-bold text-plum">What our caregivers learn</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {LEARN.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2.5 text-sm text-ink/80 ring-1 ring-line">
                <Icon className="size-4 shrink-0 text-rose-deep" aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>

          <p className="mt-5 text-sm font-bold text-plum">When a child cries or has a tantrum</p>
          <ol className="mt-2 grid gap-2 sm:grid-cols-3">
            {METHOD.map((m, i) => (
              <li key={m.step} className="rounded-xl bg-blush/50 p-3">
                <p className="flex items-center gap-2 text-sm font-bold text-plum">
                  <span className="grid size-6 place-items-center rounded-full bg-plum text-xs text-milk">{i + 1}</span>
                  {m.step}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-ink/75">{m.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px border-t border-line bg-line">
        {[
          { src: "/assets/training/specialist-02.webp", alt: "Caregivers discussing why children cry during a behaviour session" },
          { src: "/assets/training/specialist-04.webp", alt: "HeyNanny trainers explaining how to handle crying and tantrums" },
        ].map((p) => (
          <div key={p.src} className="relative h-28 bg-beige sm:h-40 lg:h-44">
            <Image src={p.src} alt={p.alt} fill sizes="(min-width: 1024px) 560px, 50vw" className="object-cover object-[50%_35%]" />
          </div>
        ))}
      </div>
    </section>
  );
}
