"use client";

import Image from "next/image";

import { Button } from "@/components/ui/Button";
import { FootstepTrail } from "@/components/ui/Footprints";
import { Reveal } from "@/components/ui/Reveal";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { useBooking } from "@/providers/BookingProvider";

export function FamilyReassurance() {
  const { openBooking } = useBooking();

  return (
    <section aria-labelledby="reassurance-title" className="py-8 md:py-10">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <Reveal className="relative grid items-center gap-6 overflow-hidden rounded-[24px] bg-beige p-5 sm:grid-cols-[200px_1fr] sm:p-6 lg:grid-cols-[240px_1fr_auto] lg:gap-8">
          {/* organic milk shape */}
          <svg aria-hidden="true" viewBox="0 0 600 600" className="pointer-events-none absolute -right-24 -top-32 size-80 text-milk/70">
            <path d="M420 60c90 50 150 160 120 270s-150 220-270 210S40 420 50 300 170 70 270 50s60-40 150 10z" fill="currentColor" />
          </svg>

          <div className="relative max-w-[220px] overflow-hidden rounded-[64px_16px_64px_16px] shadow-soft sm:max-w-none">
            {/* PLACEHOLDER illustration (same as Baby Care); swap for a real family photo when available. */}
            <Image
              src="/assets/services/baby-care.svg"
              alt="Illustration of a HeyNanny nanny and child playing together at home"
              width={480}
              height={400}
              className="aspect-[4/3] w-full object-cover"
            />
          </div>

          <div className="relative">
            <Eyebrow>Care today. Brighter tomorrows.</Eyebrow>
            <h2 id="reassurance-title" className="mt-2 font-display text-2xl leading-[1.1] text-plum sm:text-[1.75rem]">
              Give your child a brighter tomorrow
            </h2>
            <p className="mt-2 max-w-md text-sm text-muted">
              When care is there, life moves forward: you can pursue your dreams while your child grows with trusted care.
            </p>
            <div className="mt-4 flex items-center gap-3">
              <Button size="md" arrow onClick={() => openBooking({ source: "reassurance" })}>
                Book a Nanny
              </Button>
              <FootstepTrail size="sm" animated className="hidden sm:block" />
            </div>
          </div>

          <Image
            src="/assets/decorations/care-play-grow.svg"
            alt="Care, Play, Grow, Together"
            width={150}
            height={200}
            className="relative hidden h-auto w-20 lg:block"
          />
        </Reveal>
      </div>
    </section>
  );
}
