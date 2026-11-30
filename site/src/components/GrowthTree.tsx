// The Roots tree: seven illustrated growth frames (seed -> fruit tree, with roots), cut from
// assets/growth/source.png by scripts/cut_growth_frames.py. Every frame shares one anchor
// (trunk centre, ground line at 395/525), so cross-fading + scaling between them reads as growth.
// `value` is a frame position 0..6: a MotionValue (scroll-linked, landing) or a number (room stage).
// Story words float in around the canopy as the tree grows.
import { useEffect } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";
import type { Stage } from "@/api";
import f0 from "@/assets/growth/stage0.png";
import f1 from "@/assets/growth/stage1.png";
import f2 from "@/assets/growth/stage2.png";
import f3 from "@/assets/growth/stage3.png";
import f4 from "@/assets/growth/stage4.png";
import f5 from "@/assets/growth/stage5.png";
import f6 from "@/assets/growth/stage6.png";

const FRAMES = [f0, f1, f2, f3, f4, f5, f6];
const LAST = FRAMES.length - 1;
const GROUND = "75.24%"; // ground line as a share of frame height (395 / 525)
// Camera: close on the seed, pulling back as the tree fills the frame.
const ZOOM = [2.05, 1.9, 1.62, 1.36, 1.16, 1.04, 1];

export const FRAME_LABEL = ["Seed", "Sprout", "Seedling", "Sapling", "Young tree", "In blossom", "Bearing fruit"];
// Each story grows the tree a visible step: 0 seed, 1 seedling, 2 sapling, 3-4 young tree, 5-7 blossom, 8+ fruit.
const STEPS: [number, number][] = [[0, 0], [1, 2], [2, 3], [3, 4], [5, 5], [8, 6]]; // [min stories, frame]
export const frameFor = (n: number) => STEPS.reduce((f, [min, fr]) => (n >= min ? fr : f), 0);
/** Stories still needed for the next frame, and its name; null when fully grown. */
export function nextGrowth(n: number): { need: number; label: string } | null {
  const next = STEPS.find(([min]) => min > n);
  return next ? { need: next[0] - n, label: FRAME_LABEL[next[1]] } : null;
}
export const STAGE_FRAME: Record<Stage, number> = { seed: 0, sprout: 1, sapling: 3, young_tree: 4, tree: 5, ancient: 6 };

export type WordTone = "personal" | "world" | "held";
export interface TreeWord { text: string; tone?: WordTone }
const TONE: Record<WordTone, string> = { personal: "bg-amber", world: "bg-leaf", held: "border border-dashed border-[#9aa09c]" };
// Spots around the canopy (left %, top %), spread so neighbours never collide.
const SPOTS: [number, number][] = [[1, 8], [58, 3], [0, 24], [60, 19], [3, 40], [58, 35], [1, 56], [60, 51], [30, 0], [32, 64]];

function Frame({ src, i, p }: { src: string; i: number; p: MotionValue<number> }) {
  // Later frames sit on top: each fades in over the previous one, and the previous one only drops
  // out once it is fully covered, so the two drawings never ghost through each other.
  const opacity = useTransform(p, [i - 0.6, i - 0.4, i + 0.6, i + 0.61], [i === 0 ? 1 : 0, 1, 1, i === LAST ? 1 : 0]);
  const scale = useTransform(p, [i - 0.75, i, i + 0.75], [0.86, 1, 1.05]);
  return (
    <motion.img
      src={src} alt="" draggable={false} decoding="async"
      style={{ opacity, scale, transformOrigin: `50% ${GROUND}` }}
      className="pointer-events-none absolute bottom-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2 select-none"
    />
  );
}

function Word({ w, k, p, at, still }: { w: TreeWord; k: number; p: MotionValue<number>; at: number; still: boolean }) {
  const opacity = useTransform(p, [at - 0.35, at], [0, 1]);
  const y = useTransform(p, [at - 0.35, at], [14, 0]);
  const [left, top] = SPOTS[k % SPOTS.length];
  return (
    <motion.li style={{ opacity, y, left: `${left}%`, top: `${top}%` }} className="absolute">
      <motion.span
        animate={still ? undefined : { y: [0, -7, 0] }}
        transition={{ duration: 5 + (k % 4), repeat: Infinity, ease: "easeInOut", delay: k * 0.4 }}
        className="flex items-center gap-2 whitespace-nowrap rounded-full bg-black/45 px-3.5 py-1.5 font-heading text-lg italic text-foreground/90 ring-1 ring-white/10 backdrop-blur-md"
      >
        <span aria-hidden="true" className={`size-2 rounded-full ${TONE[w.tone ?? "personal"]}`} />
        <span className="max-w-[13rem] truncate">{w.text}</span>
      </motion.span>
    </motion.li>
  );
}

export default function GrowthTree({ value, words = [], wordsFrom = 2.5, label, className = "" }: {
  value: number | MotionValue<number>; words?: TreeWord[]; wordsFrom?: number; label: string; className?: string;
}) {
  const reduce = !!useReducedMotion();
  const local = useMotionValue(typeof value === "number" ? value : 0);
  useEffect(() => { if (typeof value === "number") local.set(value); }, [value, local]);
  const raw = typeof value === "number" ? local : value;
  const smooth = useSpring(raw, { stiffness: 70, damping: 22, mass: 0.6 });
  const p = reduce ? raw : smooth;
  const zoom = useTransform(p, ZOOM.map((_, i) => i), ZOOM);
  const shown = words.slice(0, SPOTS.length);
  // wordsFrom < 0: show every word at once (rooms); otherwise words appear one by one as the tree grows.
  const step = wordsFrom >= 0 && shown.length > 1 ? (LAST - wordsFrom) / (shown.length - 1) : 0;

  return (
    <div role="img" aria-label={label} className={`relative isolate overflow-hidden ${className}`}>
      {/* sky glow behind the canopy */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(60%_55%_at_50%_38%,rgb(140_190_110/0.16),transparent_70%)]" />
      {/* soil: grass line, topsoil, subsoil; edges fade into the page */}
      <div aria-hidden="true" style={{ top: GROUND }}
        className="absolute inset-x-0 bottom-0 -z-10 border-t-[3px] border-[#5c9e44] bg-[linear-gradient(#5a3519_0%,#4a2b14_38%,#3e2312_100%)] [mask-image:linear-gradient(90deg,transparent,black_18%,black_82%,transparent)]" />
      <motion.div aria-hidden="true" className="absolute inset-0" style={{ scale: zoom, transformOrigin: `50% ${GROUND}` }}>
        {FRAMES.map((src, i) => <Frame key={i} src={src} i={i} p={p} />)}
      </motion.div>
      {shown.length > 0 && (
        <ul aria-hidden="true" className="absolute inset-x-[4%] top-[4%] h-[66%]">
          {shown.map((w, k) => <Word key={k} w={w} k={k} p={p} at={wordsFrom + k * step} still={reduce} />)}
        </ul>
      )}
    </div>
  );
}
