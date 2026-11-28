import { useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

/** Rolling year wheel: neighbouring years slide past; the chosen year sits large in the centre. */
export function YearWheel({ year }: { year: number }) {
  const reduce = useReducedMotion();
  const prev = useRef(year);
  const dir = year >= prev.current ? 1 : -1;
  prev.current = year;
  const years = [-3, -2, -1, 0, 1, 2, 3].map((d) => year + d);
  return (
    <div aria-hidden="true" className="relative h-28 overflow-hidden rounded-2xl border bg-background/60 [mask-image:linear-gradient(90deg,transparent,#000_20%,#000_80%,transparent)]">
      <div className="pointer-events-none absolute inset-y-3 left-1/2 w-36 -translate-x-1/2 rounded-xl bg-sky/10 ring-1 ring-sky/50" />
      <div className="flex h-full items-center justify-center">
        <AnimatePresence initial={false} mode="popLayout" custom={dir}>
          {years.map((y) => {
            const d = Math.abs(y - year);
            return (
              <motion.span
                key={y}
                layout={!reduce}
                custom={dir}
                initial={reduce ? false : { opacity: 0, x: dir * 60 }}
                animate={{ opacity: d === 0 ? 1 : Math.max(0.18, 0.62 - d * 0.18), x: 0, scale: d === 0 ? 1.7 : 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, x: -dir * 60 }}
                transition={{ type: "spring", stiffness: 380, damping: 34 }}
                className="w-28 shrink-0 text-center font-heading text-3xl tabular-nums text-foreground"
              >
                {y}
              </motion.span>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}
