"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { useBooking } from "@/providers/BookingProvider";

/**
 * Mobile-only sticky "Book a Nanny" bar, shown once the hero CTA has
 * scrolled out of view so booking is always one tap away.
 */
export function MobileBookBar() {
  const { openBooking, isOpen } = useBooking();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const target = document.getElementById("hero-cta");
    if (!target) return;
    const io = new IntersectionObserver(([entry]) => setVisible(!entry?.isIntersecting && (entry?.boundingClientRect.top ?? 0) < 0));
    io.observe(target);
    return () => io.disconnect();
  }, []);

  return (
    <AnimatePresence>
      {visible && !isOpen && (
        <motion.div
          initial={{ y: 100 }}
          animate={{ y: 0 }}
          exit={{ y: 100 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-milk/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:hidden"
        >
          <Button arrow size="lg" className="w-full" onClick={() => openBooking({ source: "mobile_bar" })}>
            Book a Nanny
          </Button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
