"use client";

import { motion } from "framer-motion";
import Image from "next/image";

import type { NannyMarkerData } from "@/types/nanny";

/** Circular profile pin with a small location tail and availability dot. */
export function NannyMarker({
  nanny,
  index,
  selected,
  onSelect,
  inverseScale,
}: {
  nanny: NannyMarkerData;
  index: number;
  selected: boolean;
  onSelect: (id: string) => void;
  inverseScale: number;
}) {
  return (
    <motion.button
      type="button"
      onClick={() => onSelect(nanny.id)}
      aria-pressed={selected}
      aria-label={`${nanny.name}, ${nanny.distanceKm} km away${nanny.availableToday ? ", available today" : ""}`}
      initial={{ opacity: 0, scale: inverseScale * 0.6 }}
      animate={{ opacity: 1, scale: inverseScale }}
      exit={{ opacity: 0, scale: 0 }}
      // Critically damped: pins arrive calmly (no overshoot); bounce is reserved for thrown objects.
      transition={{ type: "spring", bounce: 0, duration: 0.35, delay: Math.min(index, 10) * 0.04 }}
      style={{ originX: 0.5, originY: 1 }}
      className="group absolute -translate-x-1/2 -translate-y-full focus-visible:outline-none"
    >
      <span
        className={`relative block size-12 rounded-full bg-white p-[3px] shadow-[0_10px_22px_-10px_rgb(33_40_66/0.55)] ring-2 transition-transform duration-200 group-hover:-translate-y-0.5 group-focus-visible:ring-plum sm:size-14 ${
          selected ? "ring-plum" : "ring-white"
        }`}
      >
        <Image src={nanny.photo} alt={`${nanny.name}, HeyNanny caregiver`} width={56} height={56} className="size-full rounded-full" />
        {nanny.availableToday && (
          <span className="absolute bottom-0 right-0 size-3 rounded-full bg-success ring-2 ring-white" aria-hidden="true" />
        )}
      </span>
      <svg viewBox="0 0 16 12" className="mx-auto -mt-0.5 block h-2.5 w-3.5 text-rose" aria-hidden="true">
        <path d="M0 0h16L8 12z" fill="currentColor" />
      </svg>
    </motion.button>
  );
}
