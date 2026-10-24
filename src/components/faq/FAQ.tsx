"use client";

import { useState } from "react";

import { FAQItem } from "@/components/faq/FAQItem";
import { FootstepTrail } from "@/components/ui/Footprints";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { FAQS } from "@/config/content";
import { WhatsAppButton } from "@/components/whatsapp/WhatsAppButton";

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 py-8 md:py-10">
      <div className="mx-auto grid max-w-[1200px] gap-6 px-4 sm:px-6 lg:grid-cols-[0.7fr_1.6fr] lg:gap-10 lg:px-8">
        <Reveal className="lg:sticky lg:top-28 lg:self-start">
          <SectionHeading
            id="faq-title"
            title="Frequently asked questions"
            subtitle="Everything you need to know before booking."
          />
          <div className="mt-4">
            <p className="text-sm text-muted">Still have a question?</p>
            <WhatsAppButton from="faq" size="sm" className="mt-2" />
          </div>
          <FootstepTrail size="md" className="mt-5 hidden lg:block" />
        </Reveal>
        <div className="space-y-1.5">
          {FAQS.map((f, i) => (
            <FAQItem
              key={f.q}
              id={`faq-${i}`}
              question={f.q}
              answer={f.a}
              open={openIndex === i}
              onToggle={() => setOpenIndex((cur) => (cur === i ? null : i))}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
