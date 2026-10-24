"use client";

import { ServiceCard } from "@/components/services/ServiceCard";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { SERVICES } from "@/config/services";
import { useBooking } from "@/providers/BookingProvider";
import type { BookableServiceId } from "@/types/service";

export function ServicesSection() {
  const { openBooking } = useBooking();

  return (
    <section id="services" aria-labelledby="services-title" className="scroll-mt-20 py-8 md:py-10">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <Reveal>
          <SectionHeading
            id="services-title"
            title="Our Services"
            subtitle="Right care. Right people. Right support. For every stage of life."
          />
        </Reveal>

        {/* Mobile: swipe carousel. Tablet: 2 columns. Desktop: 4 across. */}
        <ul
          aria-label="Services"
          className="no-scrollbar -mx-4 mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 md:mx-0 md:mt-5 md:grid md:grid-cols-3 md:gap-3 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-5"
        >
          {SERVICES.map((service) => (
            <li key={service.id} className="w-[62vw] max-w-[250px] shrink-0 snap-center md:w-auto md:max-w-none">
              <div className="h-full">
                <ServiceCard
                  service={service}
                  onBook={(s) => openBooking({ serviceId: s.id as BookableServiceId, source: "service_card" })}
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
