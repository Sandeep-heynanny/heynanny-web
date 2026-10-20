"use client";

import { motion, type HTMLMotionProps } from "framer-motion";

/**
 * Subtle fade + rise into view, once. Used for section headings and section
 * containers only (not every card), so fast scrollers never wait for content.
 * Respects reduced motion via <MotionConfig>.
 */
export function Reveal({
  delay = 0,
  y = 10,
  children,
  ...props
}: HTMLMotionProps<"div"> & { delay?: number; y?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px 5% 0px" }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1], delay }}
      {...props}
    >
      {children}
    </motion.div>
  );
}
