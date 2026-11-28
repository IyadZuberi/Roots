import type { ReactElement } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Stage } from "@/api";

// Four clean stages, flat illustrated style (outlines, warm greens, soil), matching the reference image:
// seed -> sprout -> sapling -> tree. The page chapter sets the stage; each change is a short growth tween.
// Roots: `roots` (0..1) adds lateral and deeper roots as more stories are shared.

const INK = "#1F2A1C";
const LEAF = "#7DB85A";
const LEAF_DARK = "#4E8A38";
const SOIL = "#8B5A3C";
const SOIL_DARK = "#5A3A24";
const STEM = "#7A5238";
const EASE = [0.2, 0.7, 0.2, 1] as const;

function Soil() {
  return (
    <g>
      <path d="M40 200 Q200 194 360 200" stroke={SOIL_DARK} strokeWidth="2" fill="none" strokeLinecap="round" opacity="0.6" />
      <ellipse cx="200" cy="200" rx="96" ry="16" fill={SOIL} stroke={INK} strokeWidth="2" />
    </g>
  );
}

function Roots({ n }: { n: number }) {
  // n extra roots appear as the story count rises (0..6).
  const base = [[-1, 58, 44], [1, 58, 44], [-0.4, 30, 58], [0.4, 30, 58], [-1.4, 90, 36], [1.4, 90, 36]];
  return (
    <g fill="none" stroke={STEM} strokeLinecap="round">
      {base.slice(0, 2 + n).map(([dir, spread, depth], i) => (
        <motion.path
          key={i}
          d={`M200 204 Q${200 + dir * spread * 0.4} ${200 + depth * 0.35} ${200 + dir * spread} ${200 + depth}`}
          strokeWidth={2.2 - i * 0.15}
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9, ease: EASE, delay: i * 0.05 }}
        />
      ))}
    </g>
  );
}

function Seed() {
  return (
    <g>
      <ellipse cx="200" cy="202" rx="9" ry="6" fill={SOIL_DARK} stroke={INK} strokeWidth="1.5" />
      <path d="M200 202 Q200 196 206 194" stroke={STEM} strokeWidth="2" fill="none" />
    </g>
  );
}

function Sprout() {
  return (
    <g>
      <path d="M200 200 Q198 168 200 140" stroke={STEM} strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M200 150 C 182 146, 170 130, 172 118 C 188 122, 198 136, 200 150 Z" fill={LEAF} stroke={INK} strokeWidth="1.8" />
      <path d="M200 146 C 218 142, 230 126, 228 114 C 212 118, 202 132, 200 146 Z" fill={LEAF_DARK} stroke={INK} strokeWidth="1.8" />
    </g>
  );
}

function Sapling() {
  return (
    <g>
      <path d="M200 200 Q196 160 200 116" stroke={STEM} strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M199 150 Q180 138 170 124" stroke={STEM} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M201 138 Q222 126 232 110" stroke={STEM} strokeWidth="3" fill="none" strokeLinecap="round" />
      {[[168, 120, -20], [178, 104, 10], [204, 96, -5], [226, 106, 25], [236, 118, -15], [192, 118, 30]].map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
          <path d="M0 0 C 8 -9, 22 -9, 28 0 C 22 9, 8 9, 0 0 Z" fill={i % 2 ? LEAF : LEAF_DARK} stroke={INK} strokeWidth="1.6" />
        </g>
      ))}
    </g>
  );
}

function Tree() {
  const crown = [[200, 70, 34], [168, 84, 28], [232, 84, 28], [180, 56, 26], [220, 56, 26], [200, 44, 22], [150, 100, 22], [250, 100, 22]];
  return (
    <g>
      <path d="M200 200 Q194 160 198 124" stroke={STEM} strokeWidth="10" fill="none" strokeLinecap="round" />
      <path d="M198 150 Q176 128 160 104" stroke={STEM} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M200 140 Q224 120 242 96" stroke={STEM} strokeWidth="5" fill="none" strokeLinecap="round" />
      {crown.map(([x, y, s], i) => (
        <path
          key={i}
          d={`M${x} ${y} m-${s} 0 a${s} ${s * 0.85} 0 1 0 ${s * 2} 0 a${s} ${s * 0.85} 0 1 0 -${s * 2} 0`}
          fill={i % 2 ? LEAF : LEAF_DARK}
          stroke={INK}
          strokeWidth="1.6"
          opacity="0.95"
        />
      ))}
    </g>
  );
}

const STAGES: Record<Stage, () => ReactElement> = { seed: Seed, sprout: Sprout, sapling: Sapling, young_tree: Tree, tree: Tree, ancient: Tree };

export default function GrowingPlant({ stage, roots, className = "" }: { stage: Stage; roots: number; className?: string }) {
  const reduce = useReducedMotion();
  const Body = STAGES[stage];
  const extra = Math.min(6, Math.max(0, roots));
  // The tree stage is larger: scale the same drawing up for the mature stages.
  const scale = stage === "tree" ? 1.18 : stage === "ancient" ? 1.3 : 1;

  return (
    <svg viewBox="0 0 400 300" role="img" aria-label={`A plant at the ${stage.replace("_", " ")} stage`} className={className} preserveAspectRatio="xMidYMax meet">
      <Soil />
      <Roots n={extra} />
      <motion.g
        key={stage}
        style={{ originX: "200px", originY: "200px" }}
        initial={reduce ? false : { scale: 0.6, opacity: 0 }}
        animate={{ scale, opacity: 1 }}
        transition={{ duration: 0.8, ease: EASE }}
      >
        <AnimatePresence mode="wait">
          <motion.g key={stage} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
            <Body />
          </motion.g>
        </AnimatePresence>
      </motion.g>
    </svg>
  );
}
