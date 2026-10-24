"use client";

import { motion } from "framer-motion";

import { Button } from "@/components/ui/Button";
import { WhatsAppButton } from "@/components/whatsapp/WhatsAppButton";
import { FootprintPairShape } from "@/components/ui/Footprints";
import { Reveal } from "@/components/ui/Reveal";
import { useBooking } from "@/providers/BookingProvider";

/** Footprint pairs that appear one after another along a dotted trail toward the CTA. */
function TrailToCta() {
  const pairs = [
    { x: 30, y: 44 },
    { x: 92, y: 18 },
    { x: 154, y: 36 },
  ];
  return (
    <svg viewBox="0 0 230 80" className="h-14 w-40 text-footstep sm:h-16 sm:w-52" aria-hidden="true" focusable="false">
      <motion.path
        d="M2 66 C 20 72, 30 62, 40 56 S 80 24, 104 26 S 150 52, 168 44 S 206 24, 228 30"
        fill="none"
        stroke="var(--color-footstep-trail)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeDasharray="4 9"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6 }}
      />
      {pairs.map((p, i) => (
        <motion.g
          key={i}
          initial={{ opacity: 0, scale: 0.6 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.3 + i * 0.35, duration: 0.3 }}
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
        >
          <g transform={`translate(${p.x} ${p.y - 14}) scale(0.32)`} fill="currentColor">
            <FootprintPairShape />
          </g>
        </motion.g>
      ))}
    </svg>
  );
}

export function FinalCta() {
  const { openBooking } = useBooking();
  return (
    <section aria-labelledby="final-cta-title" className="px-4 pb-10 sm:px-6 md:pb-14 lg:px-8">
      <Reveal className="relative mx-auto max-w-[1136px] overflow-hidden rounded-[24px] bg-plum px-6 py-9 text-center text-milk sm:px-12 md:py-11">
        <svg aria-hidden="true" viewBox="0 0 400 400" className="pointer-events-none absolute -left-24 -top-24 size-80 text-plum-soft/50">
          <circle cx="200" cy="200" r="200" fill="currentColor" />
        </svg>
        <svg aria-hidden="true" viewBox="0 0 400 400" className="pointer-events-none absolute -bottom-32 -right-20 size-96 text-plum-soft/40">
          <circle cx="200" cy="200" r="200" fill="currentColor" />
        </svg>
        <div className="relative">
          <h2 id="final-cta-title" className="font-display text-2xl leading-[1.1] sm:text-3xl md:text-4xl">
            Ready to find your nanny?
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-blush/90">Trusted childcare is just a few steps away.</p>
          <div className="mt-5 flex flex-col items-center justify-center gap-2 sm:flex-row sm:gap-0">
            <TrailToCta />
            <Button variant="milk" size="md" arrow onClick={() => openBooking({ source: "final_cta" })}>
              Find a Nanny
            </Button>
            <WhatsAppButton from="final_cta" tone="milk" className="sm:ml-3" />
          </div>
        </div>
      </Reveal>
    </section>
  );
}
