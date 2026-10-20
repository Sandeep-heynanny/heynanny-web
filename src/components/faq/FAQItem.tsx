"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { useId } from "react";

import { FootA, FootB } from "@/components/ui/Footprints";

/**
 * Signature FAQ control: a tiny footprint pair with a dotted trail.
 * Opening makes the feet take two small steps while the trail draws,
 * then the answer expands. Closing reverses.
 */
function FootstepControl({ open }: { open: boolean }) {
  const maskId = useId();
  const reduce = useReducedMotion();
  const step = (delay: number) =>
    open && !reduce
      ? { y: [0, -9, 0], rotate: [0, -6, 0], transition: { duration: 0.32, delay } }
      : { y: 0, rotate: 0, transition: { duration: 0.2 } };

  return (
    <svg viewBox="0 0 80 40" className="h-6 w-12 shrink-0 text-footstep" aria-hidden="true" focusable="false">
      <defs>
        <mask id={maskId}>
          <motion.path
            d="M2 34 C 12 36, 20 26, 34 26"
            fill="none"
            stroke="white"
            strokeWidth="6"
            initial={false}
            animate={{ pathLength: open ? 1 : 0.35 }}
            transition={{ duration: 0.35 }}
          />
        </mask>
      </defs>
      <path
        d="M2 34 C 12 36, 20 26, 34 26"
        fill="none"
        stroke="var(--color-footstep-trail)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeDasharray="3 5"
        mask={`url(#${maskId})`}
      />
      <g fill="currentColor" transform="translate(36 2) scale(0.36)">
        <motion.g initial={false} animate={step(0)} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
          <FootA />
        </motion.g>
        <motion.g initial={false} animate={step(0.14)} style={{ transformBox: "fill-box", transformOrigin: "center" }}>
          <FootB />
        </motion.g>
      </g>
    </svg>
  );
}

export function FAQItem({
  id,
  question,
  answer,
  open,
  onToggle,
}: {
  id: string;
  question: string;
  answer: string;
  open: boolean;
  onToggle: () => void;
}) {
  const buttonId = `${id}-button`;
  const panelId = `${id}-panel`;

  return (
    <div className={`rounded-[16px] border transition-colors duration-200 ${open ? "border-line bg-paper shadow-soft" : "border-transparent bg-paper/60 hover:bg-paper"}`}>
      <h3>
        <button
          id={buttonId}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex w-full items-center gap-4 rounded-[20px] px-4 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum "
        >
          <span aria-hidden="true" className="size-2 shrink-0 rotate-45 rounded-[2px] bg-plum" />
          <span className="flex-1 text-sm font-semibold text-plum">{question}</span>
          <FootstepControl open={open} />
          <ChevronDown
            className={`size-4 shrink-0 text-muted transition-transform duration-200 ease-out ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            role="region"
            aria-labelledby={buttonId}
            key="panel"
            initial={{ height: 0, opacity: 0 }}
            // Opens immediately on tap; the footsteps animate alongside, not before.
            animate={{
              height: "auto",
              opacity: 1,
              transition: { height: { type: "spring", bounce: 0, duration: 0.3 }, opacity: { duration: 0.2 } },
            }}
            exit={{ height: 0, opacity: 0, transition: { height: { type: "spring", bounce: 0, duration: 0.25 }, opacity: { duration: 0.12 } } }}
            className="overflow-hidden"
          >
            <motion.p
              initial={{ y: 5 }}
              animate={{ y: 0, transition: { type: "spring", bounce: 0, duration: 0.3 } }}
              exit={{ y: 5 }}
              className="px-4 pb-4 pl-10 text-xs leading-relaxed text-muted sm:pl-10"
            >
              {answer}
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
