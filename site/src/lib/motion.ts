import { useReducedMotion } from "motion/react";

export const EASE = [0.2, 0.7, 0.2, 1] as const;

/** Gentle rise on scroll into view. Content is never hidden: only position animates,
 *  so if the observer never fires (fast scroll, screenshots) everything is still readable. */
export function useReveal(delay = 0) {
  const reduce = useReducedMotion();
  if (reduce) return {};
  return {
    initial: { y: 18 },
    whileInView: { y: 0 },
    viewport: { once: true, amount: 0.15 },
    transition: { duration: 0.7, ease: EASE, delay },
  };
}
