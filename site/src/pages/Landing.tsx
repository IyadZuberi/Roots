import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { Ear, Hand, Leaf, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ROOTS_CAPTION } from "@/components/Growth";
import { useReveal } from "@/lib/motion";
import GrowthTree, { FRAME_LABEL, type TreeWord } from "@/components/GrowthTree";
import Lenis from "lenis";


const STATS = [
  { big: "1 in 14", text: "people aged 65+ in the UK are often or always lonely, around 940,000 people.", source: "Age UK" },
  { big: "73%", text: "of care homes had no training in intergenerational activity, yet where young people and residents shared activities, residents’ loneliness fell.", source: "University of Chichester, study of 65 English care homes" },
  { big: "4,000+", text: "young people were linked with 2,000+ older adults in England’s largest school–care home linking project.", source: "My Home Life England" },
];
const STEPS = [
  { icon: RotateCw, title: "Turn the dial", text: "Spin it to a year: 1966, 1989, last summer." },
  { icon: Hand, title: "Choose a path", text: "“My own story”, or “The world in that year” with a short, sourced fact to spark memory." },
  { icon: Ear, title: "Press the light and tell it", text: "Hold the glowing button and talk. Twenty seconds is enough." },
  { icon: Leaf, title: "A leaf grows", text: "Your words become a page in the storybook and a new light on the tree." },
];
const VALUES = [
  { word: "Niyyah", gloss: "Intention", text: "Tell it on purpose: to pass something good on." },
  { word: "Ikhlas", gloss: "Sincerity", text: "Real stories in your own words. No performance needed." },
  { word: "Akhlaq", gloss: "Good character", text: "Listen kindly. Speak of others with care." },
  { word: "Ithar", gloss: "Selflessness", text: "Give a little of your time so someone else can learn." },
  { word: "Ma’nawi", gloss: "Belonging", text: "Every voice adds a root. Everyone belongs on the tree." },
  { word: "Shukr", gloss: "Gratitude", text: "Thank the people and moments that shaped you." },
];
// Words from the sample stories; they drift in around the canopy as the tree grows.
const WORDS: TreeWord[] = [
  { text: "the 1958 dance" }, { text: "grandad’s radio" }, { text: "street games", tone: "world" }, { text: "the mill" },
  { text: "first job" }, { text: "kindness", tone: "world" }, { text: "home" }, { text: "gratitude", tone: "world" },
];
const PRIVACY = [
  { title: "Private by default", text: "Every family or group gets its own room. Stories stay there unless you choose to share one." },
  { title: "Shared stories are checked", text: "Anything shared with the community is read by a moderator first." },
  { title: "Your voice, your call", text: "Your own voice is kept privately for 7 days, then deleted, unless you choose to keep it. An AI voice can always read the story back." },
  { title: "Adults hold the dial", text: "Children listen and ask questions. Adults tell and record." },
];


function Chapter({ id, children, className = "" }: { id?: string; children: ReactNode; className?: string }) {
  return <section aria-labelledby={id} className={`flex min-h-[90vh] flex-col justify-center py-24 ${className}`}>{children}</section>;
}

function Cta() {
  return (
    <div className="mt-10 flex flex-wrap gap-4">
      <Button asChild size="lg"><a href="#/room">Enter your room</a></Button>
      <Button asChild size="lg" variant="outline"><a href="#/community">Visit the community</a></Button>
    </div>
  );
}

export default function Landing() {
  const pageRef = useRef<HTMLDivElement>(null);
  // Scroll drives growth: top of the page = seed, last chapter = fruit tree.
  const { scrollYProgress } = useScroll({ target: pageRef, offset: ["start start", "end end"] });
  const growth = useTransform(scrollYProgress, [0.02, 0.9], [0, 6]);
  const [frame, setFrame] = useState(0);
  useMotionValueEvent(growth, "change", (v) => setFrame(Math.max(0, Math.min(6, Math.round(v)))));
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({ lerp: 0.09 });
    let raf = 0;
    const loop = (time: number) => { lenis.raf(time); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); lenis.destroy(); };
  }, []);
  const r0 = useReveal(), r1 = useReveal(0.1), r2 = useReveal(0.2);
  return (
    <div className="spotlight" ref={pageRef}>
      <motion.div aria-hidden="true" style={{ scaleX: scrollYProgress }}
        className="fixed inset-x-0 top-0 z-[60] h-0.5 origin-left bg-gradient-to-r from-leaf/40 via-leaf to-amber shadow-[0_0_12px_var(--color-leaf)]" />
      <div className="mx-auto grid max-w-7xl gap-x-12 px-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* the tree stays in view and grows chapter by chapter */}
        <aside className="sticky top-[72px] z-10 -mx-5 h-[42vh] self-start bg-background/85 px-5 backdrop-blur lg:mx-0 lg:h-[calc(100vh-72px)] lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
          <div className="relative flex h-full flex-col justify-center gap-4 py-4">
            <GrowthTree value={growth} words={WORDS} label={`An illustrated tree at the ${FRAME_LABEL[frame].toLowerCase()} stage, roots spreading under the soil`} className="min-h-0 w-full flex-1 lg:max-h-[640px]" />
            <div className="hidden text-center lg:block">
              <p className="font-heading text-3xl italic text-amber" aria-live="polite">{FRAME_LABEL[frame]}</p>
              <p className="mx-auto mt-1 max-w-sm text-base text-muted-foreground">{ROOTS_CAPTION}</p>
            </div>
          </div>
        </aside>

        <div>
          <Chapter id="hero" className="min-h-[calc(100vh-72px)] pt-10">
            <motion.p {...r0} className="kicker">A dial, a button, a story</motion.p>
            <motion.h1 {...r1} id="hero" className="mt-4 text-7xl md:text-8xl xl:text-9xl">
              Turn the dial.<br /><span className="italic text-sky">Pass it on.</span>
            </motion.h1>
            <motion.p {...r2} className="mt-8 max-w-xl text-xl leading-relaxed text-foreground/85 md:text-2xl">
              Roots turns the stories in a room into a living tree. Every story told at the dial adds a light. Every person who joins strengthens the roots.
            </motion.p>
            <Cta />
            <p className="mt-12 text-base text-muted-foreground">Scroll, and watch the tree grow with the story.</p>
          </Chapter>

          <Chapter id="why">
            <Heading id="why" kicker="Why this matters">Stories are being lost</Heading>
            <Lede>The people who remember 1966 rarely get asked about it. The people who would love to hear rarely know to ask.</Lede>
            <ul className="mt-14 divide-y divide-white/10 border-y border-white/10">
              {STATS.map((s, i) => (
                <Reveal key={s.big} i={i}>
                  <div className="grid gap-x-10 gap-y-2 py-9 sm:grid-cols-[11rem_1fr] sm:items-baseline">
                    <p className="font-heading text-7xl leading-none text-amber">{s.big}</p>
                    <div>
                      <p className="text-xl leading-relaxed text-foreground/90">{s.text}</p>
                      <p className="mt-3 text-xs tracking-[0.18em] text-muted-foreground uppercase">Source · {s.source}</p>
                    </div>
                  </div>
                </Reveal>
              ))}
            </ul>
          </Chapter>

          <Chapter id="how">
            <Heading id="how" kicker="How it works">Four steps, one minute</Heading>
            <ol className="mt-14 grid gap-x-12 gap-y-12 sm:grid-cols-2">
              {STEPS.map((s, i) => (
                <Reveal key={s.title} i={i}>
                  <p className="font-heading text-5xl italic text-sky/80">0{i + 1}</p>
                  <h3 className="mt-3 flex items-center gap-3 text-3xl"><s.icon className="size-6 text-sky" aria-hidden="true" />{s.title}</h3>
                  <p className="mt-3 text-lg leading-relaxed text-foreground/75">{s.text}</p>
                </Reveal>
              ))}
            </ol>
          </Chapter>

          <Chapter id="roots">
            <Heading id="roots" kicker="Why “Roots”">A community’s roots are its values and its stories</Heading>
            <Lede>Lights in the branches show what has been told. Roots show who is telling. As more people join a room and more stories are shared, the roots grow stronger, so the tree can hold more.</Lede>
          </Chapter>

          <Chapter id="values">
            <Heading id="values" kicker="What we grow from">Six values, for everyone</Heading>
            <Lede>From the #forceforgood movement. They belong to everyone, whatever your background or belief.</Lede>
            <ul className="mt-14 grid gap-x-12 sm:grid-cols-2">
              {VALUES.map((v, i) => (
                <Reveal key={v.word} i={i}>
                  <div className="border-t border-white/10 py-7">
                    <p className="flex items-baseline gap-3"><span lang="ar-Latn" className="font-heading text-4xl italic text-leaf">{v.word}</span><span className="text-xs tracking-[0.2em] text-muted-foreground uppercase">{v.gloss}</span></p>
                    <p className="mt-2 text-lg leading-relaxed text-foreground/75">{v.text}</p>
                  </div>
                </Reveal>
              ))}
            </ul>
          </Chapter>

          <Chapter id="privacy">
            <Heading id="privacy" kicker="Privacy and safety">Safe to tell, safe to keep</Heading>
            <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
              {PRIVACY.map((p, i) => (
                <Reveal key={p.title} i={i}>
                  <h3 className="text-3xl text-sky">{p.title}</h3>
                  <p className="mt-2 text-lg leading-relaxed text-foreground/80">{p.text}</p>
                </Reveal>
              ))}
            </ul>
            <p className="mt-8 text-base text-muted-foreground">Recordings are processed by speech and language services to turn them into text and check them for safety.</p>
            <Separator className="my-16" />
            <h2 className="text-6xl">Every room starts as a seed</h2>
            <Lede>Make a room for your family, care home or community group, and tell the first story.</Lede>
            <Cta />
          </Chapter>
        </div>
      </div>
    </div>
  );
}

function Heading({ id, kicker, children }: { id: string; kicker: string; children: ReactNode }) {
  const r = useReveal();
  return (
    <motion.div {...r}>
      <p className="kicker">{kicker}</p>
      <h2 id={id} className="mt-5 max-w-[16ch] text-5xl leading-[1.02] md:text-7xl">{children}</h2>
    </motion.div>
  );
}
function Lede({ children }: { children: ReactNode }) {
  const r = useReveal(0.1);
  return <motion.p {...r} className="mt-7 max-w-[38ch] text-2xl leading-relaxed text-foreground/80">{children}</motion.p>;
}
function Reveal({ i, children }: { i: number; children: ReactNode }) {
  const r = useReveal(0.08 * i);
  return <motion.li {...r} className="list-none">{children}</motion.li>;
}
