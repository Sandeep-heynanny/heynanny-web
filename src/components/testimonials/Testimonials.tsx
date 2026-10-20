import { Quote, Star } from "lucide-react";
import Image from "next/image";

import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { TESTIMONIALS } from "@/config/content";

type Testimonial = (typeof TESTIMONIALS)[number];

function TestimonialCard({ t }: { t: Testimonial }) {
  return (
    <figure className="flex h-full flex-col rounded-[22px] border border-line bg-paper p-4 shadow-soft">
      <Quote className="size-5 text-rose" aria-hidden="true" />
      <blockquote className="mt-3 flex-1 text-sm leading-relaxed text-plum">“{t.quote}”</blockquote>
      <figcaption className="mt-4 flex items-center gap-3">
        <Image src={t.photo} alt={`Photo of ${t.name}`} width={48} height={48} className="size-9 rounded-full" />
        <div className="flex-1">
          <p className="text-sm font-bold text-plum">{t.name}</p>
          <p className="text-xs text-muted">{t.location}</p>
        </div>
        <span className="flex gap-0.5" role="img" aria-label={`Rated ${t.rating} out of 5`}>
          {Array.from({ length: 5 }, (_, i) => (
            <Star key={i} className={`size-3.5 ${i < t.rating ? "fill-[#e3a64a] text-[#e3a64a]" : "text-line"}`} aria-hidden="true" />
          ))}
        </span>
      </figcaption>
    </figure>
  );
}

export function Testimonials() {
  return (
    <section aria-labelledby="testimonials-title" className="bg-beige/60 py-8 md:py-10">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading id="testimonials-title" eyebrow="Real families, real experiences" title="Parents love Hey Nanny" />
        </Reveal>
        {/* Swipe on mobile/tablet, 3-up grid on desktop */}
        <ul className="no-scrollbar -mx-4 mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:mt-5 lg:grid lg:grid-cols-3 lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0">
          {TESTIMONIALS.map((t) => (
            <li key={t.name} className="w-[82vw] max-w-[380px] shrink-0 snap-center lg:w-auto lg:max-w-none">
              <div className="h-full">
                <TestimonialCard t={t} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
