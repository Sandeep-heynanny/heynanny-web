import Image from "next/image";

import { BehaviourSpecialist } from "@/components/training/BehaviourSpecialist";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { TRAINING_MODULES } from "@/config/content";

/** Real photos from HeyNanny's caregiver training (public/assets/training). */
export function TrainingSection() {
  return (
    <section id="training" aria-labelledby="training-title" className="scroll-mt-20 py-8 md:py-10">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-5 lg:grid-cols-[1fr_1.1fr] lg:gap-10">
          <Reveal>
            <SectionHeading
              id="training-title"
              eyebrow="Caregiver training"
              title="Trained by HeyNanny, before she joins you"
              subtitle="Every caregiver attends our in-person training on safety, hygiene and how to work with your family. These photos are from our latest session."
            />
          </Reveal>
          <figure className="relative aspect-[16/9] overflow-hidden rounded-[22px] bg-beige lg:aspect-[16/8]">
            <Image
              src="/assets/training/training-01.webp"
              alt="A HeyNanny trainer presenting to a group of caregivers seated around a conference table"
              fill
              sizes="(min-width: 1024px) 600px, 100vw"
              className="object-cover"
            />
            <figcaption className="absolute inset-x-3 bottom-3 rounded-2xl bg-plum/85 px-4 py-3 text-milk backdrop-blur-sm">
              <p className="text-sm font-bold">In-person, in a classroom</p>
              <p className="mt-0.5 text-xs text-blush/90">Led by our trainer, with real scenarios from family homes.</p>
            </figcaption>
          </figure>
        </div>

        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TRAINING_MODULES.map((m, i) => (
            <li key={m.title}>
              <article className="flex h-full overflow-hidden sm:flex-col rounded-[22px] border border-line bg-paper transition-[transform,box-shadow] duration-200 hover:-translate-y-[2px] hover:shadow-soft">
                <div className="relative w-[38%] shrink-0 bg-beige sm:aspect-[3/2] sm:w-auto">
                  <Image
                    src={m.photo}
                    alt={m.alt}
                    fill
                    sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 40vw"
                    className="object-cover"
                  />
                </div>
                <div className="flex gap-3 p-3.5 sm:p-4">
                  <span className="grid size-7 shrink-0 sm:size-8 place-items-center rounded-full bg-plum text-sm font-bold text-milk">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-plum">{m.title}</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">{m.body}</p>
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ul>

        <BehaviourSpecialist />
      </div>
    </section>
  );
}
