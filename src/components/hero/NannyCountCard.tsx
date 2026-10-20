"use client";

import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";

import { ButtonArrow } from "@/components/ui/Button";
import { FootstepLoader } from "@/components/ui/FootstepLoader";
import type { SearchStage } from "@/providers/DiscoveryProvider";
import type { NannyMarkerData } from "@/types/nanny";

const STAGE_COPY: Record<Exclude<SearchStage, "done">, string> = {
  finding: "Finding nannies…",
  checking: "Checking availability…",
};

export function NannyCountCard({
  stage,
  count,
  nannies,
  areaName,
  onViewNannies,
  className = "",
}: {
  stage: SearchStage;
  count: number | null;
  nannies: NannyMarkerData[];
  areaName: string;
  onViewNannies: () => void;
  className?: string;
}) {
  const done = stage === "done" && count !== null;
  const shown = nannies.slice(0, 4);
  const extra = done ? Math.max(0, count - shown.length) : 0;

  return (
    <div className={`rounded-[22px] border border-line bg-paper/95 p-3.5 shadow-lift backdrop-blur sm:p-4 ${className}`}>
      <div className="flex items-center gap-3" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {done ? (
            <motion.p
              key="done"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2 text-sm font-bold text-plum"
            >
              <span className="relative flex size-2.5" aria-hidden="true">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-50" />
                <span className="relative inline-flex size-2.5 rounded-full bg-success" />
              </span>
              {count} nannies around you
            </motion.p>
          ) : (
            <motion.div key={stage} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <FootstepLoader label={STAGE_COPY[stage as "finding" | "checking"]} className="text-sm font-semibold text-plum" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <p className="mt-1 hidden text-xs text-muted sm:block">
        Trusted, verified and available near {areaName === "Bangalore" ? "your location" : areaName}.
      </p>
      <p className="mt-0.5 text-[0.68rem] text-muted/80">Demo data: live availability arrives with the backend.</p>
      <div className="mt-2 flex items-center justify-between gap-3 sm:mt-3">
        <div className="flex items-center">
          <div className="flex -space-x-2.5">
            {shown.map((n) => (
              <Image key={n.id} src={n.photo} alt={`${n.name}, nanny near you`} width={36} height={36} className="size-8 rounded-full ring-2 ring-paper" />
            ))}
          </div>
          {extra > 0 && (
            <span className="ml-1.5 rounded-full bg-blush px-2 py-1 text-xs font-bold text-plum">+{extra}</span>
          )}
        </div>
        <button
          type="button"
          onClick={onViewNannies}
          className="group/btn inline-flex items-center gap-1 rounded-full px-2 py-1.5 text-sm font-bold text-plum transition hover:bg-blush/60 focus-visible:outline-2 focus-visible:outline-plum"
        >
          View Nannies <ButtonArrow />
        </button>
      </div>
    </div>
  );
}
