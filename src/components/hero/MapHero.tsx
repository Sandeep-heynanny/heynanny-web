"use client";

import { AnimatePresence, motion } from "framer-motion";
import { LocateFixed, Minus, Plus } from "lucide-react";
import Image from "next/image";
import { useMemo, useRef, useState } from "react";

import { MAP_HEIGHT, MAP_WIDTH } from "@/components/hero/map-geometry";
import { NannyCountCard } from "@/components/hero/NannyCountCard";
import { NannyMiniCard, NannyPreviewCard } from "@/components/hero/NannyPreviewCard";
import { NearbyNannyMap } from "@/components/hero/NearbyNannyMap";
import { Button } from "@/components/ui/Button";
import { WhatsAppButton } from "@/components/whatsapp/WhatsAppButton";
import { areaLabelsAround } from "@/config/areas";
import { FootstepTrail } from "@/components/ui/Footprints";
import { Eyebrow } from "@/components/ui/SectionHeading";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useBooking } from "@/providers/BookingProvider";
import { useDiscovery } from "@/providers/DiscoveryProvider";
import type { NannyMarkerData } from "@/types/nanny";

const ZOOM_STEPS = [0.8, 1, 1.25, 1.5] as const;

export function MapHero() {
  const { location, coords, stage, nannies, nannyCount } = useDiscovery();
  // With the visitor's GPS position, label the real areas around them (any city we serve).
  const areaLabels = useMemo(
    () =>
      coords
        ? areaLabelsAround(coords, location, { width: MAP_WIDTH, height: MAP_HEIGHT }, { currentName: location.name })
        : undefined,
    [coords, location],
  );
  const { openBooking } = useBooking();
  const isDesktop = useMediaQuery("(min-width: 1280px)");
  const isTablet = useMediaQuery("(min-width: 768px)");
  // Selection and zoom are remembered per area, so changing area resets them.
  const [selection, setSelection] = useState<{ area: string; id?: string }>({ area: location.id });
  const [zoomState, setZoomState] = useState<{ area: string; index: number }>({ area: location.id, index: 1 });
  const selectedId = selection.area === location.id ? selection.id : undefined;
  const zoomIndex = zoomState.area === location.id ? zoomState.index : 1;
  const setSelectedId = (id: string) => setSelection({ area: location.id, id });
  const setZoomIndex = (fn: (i: number) => number) => setZoomState({ area: location.id, index: fn(zoomIndex) });
  const cardsRef = useRef<HTMLDivElement>(null);

  const featured = nannies.find((n) => n.id === selectedId) ?? nannies[0]!;
  const others = nannies.filter((n) => n.id !== featured.id);
  const showCards = stage !== "finding";

  const viewProfile = (n: NannyMarkerData) => openBooking({ nannyId: n.id, source: "nanny_profile" });

  const viewNannies = () => {
    const el = cardsRef.current;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.focus({ preventScroll: true });
  };

  return (
    <section id="home" aria-labelledby="hero-title" className="relative scroll-mt-20">
      {/* ---------------- Map ---------------- */}
      <div className="relative h-[50svh] min-h-[340px] md:h-[clamp(520px,72vh,720px)]">
        <NearbyNannyMap
          className="absolute inset-0"
          selectedLocation={location}
          nannyMarkers={nannies}
          selectedNannyId={featured.id}
          onSelectNanny={setSelectedId}
          stage={stage}
          zoom={ZOOM_STEPS[zoomIndex]}
          focus={isDesktop ? { x: 0.47, y: 0.52 } : isTablet ? { x: 0.52, y: 0.56 } : { x: 0.5, y: 0.36 }}
          maxMarkers={isDesktop ? 8 : isTablet ? 7 : 5}
          areaLabels={areaLabels}
        />

        {/* Brand overlays keep text legible and blend map into the page */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-milk/90 to-transparent" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 hidden w-[62%] bg-gradient-to-r from-milk via-milk/85 to-transparent md:block xl:w-[48%]"
        />

        {/* Small decorative footstep trail on the map */}
        <FootstepTrail size="md" animated className="pointer-events-none absolute bottom-[22%] right-[30%] hidden opacity-80 lg:block" />

        {/* Zoom controls */}
        <div className="absolute bottom-24 right-4 hidden flex-col gap-2 md:flex lg:right-8">
          <MapControl label="Zoom in" onClick={() => setZoomIndex((z) => Math.min(z + 1, ZOOM_STEPS.length - 1))} disabled={zoomIndex === ZOOM_STEPS.length - 1}>
            <Plus className="size-4" />
          </MapControl>
          <MapControl label="Zoom out" onClick={() => setZoomIndex((z) => Math.max(z - 1, 0))} disabled={zoomIndex === 0}>
            <Minus className="size-4" />
          </MapControl>
          <MapControl label="Recenter map" onClick={() => setZoomIndex(() => 1)}>
            <LocateFixed className="size-4" />
          </MapControl>
        </div>

        <NannyCountCard
          stage={stage}
          count={nannyCount}
          nannies={nannies}
          areaName={location.name}
          onViewNannies={viewNannies}
          className="absolute inset-x-4 bottom-6 z-10 sm:inset-x-auto sm:left-6 sm:w-[310px] md:bottom-16 lg:left-10"
        />

        {/* Organic curved edge into the next section */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 60"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 -bottom-px h-6 w-full text-milk md:h-12"
        >
          <path d="M0 60V32C240 4 480 0 720 22s480 34 720 6v32z" fill="currentColor" />
        </svg>
      </div>

      {/* ---------------- Content (overlays map on tablet/desktop) ---------------- */}
      <div className="md:pointer-events-none md:absolute md:inset-x-0 md:top-0 md:h-[clamp(520px,72vh,720px)]">
        <div className="relative mx-auto h-full max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="pointer-events-auto relative pt-6 md:max-w-[400px] md:pt-12 lg:max-w-[480px] lg:pt-14">
            <Eyebrow>Always by your side</Eyebrow>
            <h1 id="hero-title" className="mt-3 font-display text-[1.9rem] leading-[1.04] tracking-[-0.02em] text-plum sm:text-[2.2rem] lg:text-[2.5rem] xl:text-[2.7rem]">
              Trusted <span className="text-rose-deep">nannies</span>{" "}
              <br />
              near you in Bengaluru
            </h1>
            <p className="mt-3 max-w-sm text-sm text-muted sm:text-base">
              Find trusted, verified nannies near you in Bengaluru, for live-in, day and japa care, and a safer, happier tomorrow.
            </p>
            <div id="hero-cta" className="mt-5 flex flex-wrap items-center gap-4">
              <Button size="lg" arrow onClick={() => openBooking({ source: "hero" })} className="min-w-36">
                Book Now
              </Button>
              <WhatsAppButton from="hero" size="lg" />
              <Image
                src="/assets/decorations/care-play-grow.svg"
                alt="HeyNanny: care, play and grow together"
                width={150}
                height={200}
                className="pointer-events-none ml-4 hidden h-auto w-20 -rotate-3 opacity-90 lg:block"
              />
            </div>
          </div>

          {/* Nanny preview cards: layered on desktop, swipe carousel on mobile */}
          <div
            id="nannies"
            ref={cardsRef}
            tabIndex={-1}
            aria-label="Nannies near you"
            role="region"
            className="pointer-events-auto scroll-mt-24 rounded-[28px] outline-none focus-visible:ring-4 focus-visible:ring-blush md:absolute md:right-6 md:top-1/2 md:-translate-y-1/2 lg:right-10"
          >
            <AnimatePresence mode="wait">
              {showCards && (
                <motion.div
                  key={location.id}
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                >
                  {/* Tablet / desktop: featured card + smaller cards behind */}
                  <div className="hidden items-center gap-3 md:flex">
                    <NannyPreviewCard nanny={featured} onViewProfile={viewProfile} className="w-44 lg:w-48" />
                    <div className="hidden w-28 xl:block">
                      {others[0] && <NannyMiniCard nanny={others[0]} onSelect={setSelectedId} />}
                    </div>
                    <div className="hidden w-24 opacity-90 xl:block">
                      {others[1] && <NannyMiniCard nanny={others[1]} onSelect={setSelectedId} />}
                    </div>
                  </div>

                  {/* Mobile: horizontal swipe carousel */}
                  <div className="-mx-4 mt-8 md:hidden">
                    <div className="flex items-baseline justify-between px-4">
                      <h2 className="font-display text-2xl text-plum">Nannies near you</h2>
                      <span className="text-xs text-muted">Swipe to see more</span>
                    </div>
                    <ul className="no-scrollbar mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4">
                      {nannies.slice(0, 6).map((n) => (
                        <li key={n.id} className="w-[46vw] max-w-[190px] shrink-0 snap-start">
                          <NannyPreviewCard nanny={n} onViewProfile={viewProfile} className="shadow-soft" />
                        </li>
                      ))}
                    </ul>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}

function MapControl({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-10 place-items-center rounded-full border border-line bg-paper text-plum shadow-soft transition hover:bg-white disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-plum"
    >
      {children}
    </button>
  );
}
