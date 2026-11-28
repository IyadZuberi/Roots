import { useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";
import { Ear, Hand, Leaf, RotateCw } from "lucide-react";
import type { Stage } from "@/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ROOTS_CAPTION, STAGE_LABEL } from "@/components/Growth";
import { useReveal } from "@/lib/motion";
import GrowingPlant from "@/components/GrowingPlant";
import Lenis from "lenis";
import { useEffect } from "react";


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
const PRIVACY = [
  { title: "Private by default", text: "Every family or group gets its own room. Stories stay there unless you choose to share one." },
  { title: "Shared stories are checked", text: "Anything shared with the community is read by a moderator first." },
  { title: "Your voice, your call", text: "Recordings are deleted after they are turned into words, unless you choose to keep them." },
  { title: "Adults hold the dial", text: "Children listen and ask questions. Adults tell and record." },
];


function Chapter({ stage, onEnter, id, children, className = "" }: { stage: Stage; onEnter: (s: Stage) => void; id?: string; children: ReactNode; className?: string }) {
  return (
    <motion.section
      aria-labelledby={id}
      onViewportEnter={() => onEnter(stage)}
      viewport={{ margin: "-45% 0px -45% 0px" }}
      className={`flex min-h-[85vh] flex-col justify-center py-20 ${className}`}
    >
      {children}
    </motion.section>
  );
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
  const [stage, setStage] = useState<Stage>("seed");
  const pageRef = useRef<HTMLDivElement>(null);
  const shared = 0; // roots: rises with shared stories; wired to the live growth endpoint in the Room page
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
      <div className="mx-auto grid max-w-7xl gap-x-12 px-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        {/* the tree stays in view and grows chapter by chapter */}
        <aside className="sticky top-[72px] z-10 -mx-5 h-[40vh] bg-background/85 px-5 backdrop-blur lg:mx-0 lg:h-[calc(100vh-96px)] lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
          <div className="relative flex h-full flex-col">
            
              <GrowingPlant stage={stage} roots={shared} className="min-h-0 w-full flex-1" />
            
            <div className="hidden pb-6 text-center lg:block">
              <p className="font-heading text-3xl italic text-amber" aria-live="polite">{STAGE_LABEL[stage]}</p>
              <p className="mx-auto mt-1 max-w-sm text-base text-muted-foreground">{ROOTS_CAPTION}</p>
            </div>
          </div>
        </aside>

        <div>
          <Chapter stage="seed" onEnter={setStage} id="hero" className="min-h-[calc(100vh-72px)] pt-10">
            <motion.p {...r0} className="text-sm font-bold uppercase tracking-[0.2em] text-leaf">A dial, a button, a story</motion.p>
            <motion.h1 {...r1} id="hero" className="mt-4 text-7xl md:text-8xl xl:text-9xl">
              Turn the dial.<br /><span className="italic text-sky">Pass it on.</span>
            </motion.h1>
            <motion.p {...r2} className="mt-8 max-w-xl text-xl leading-relaxed text-foreground/85 md:text-2xl">
              Roots turns the stories in a room into a living tree. Every story told at the dial adds a light. Every person who joins strengthens the roots.
            </motion.p>
            <Cta />
            <p className="mt-12 text-base text-muted-foreground">Scroll, and watch the tree grow with the story.</p>
          </Chapter>

          <Chapter stage="sprout" onEnter={setStage} id="why">
            <Heading id="why" kicker="Why this matters">Stories are being lost</Heading>
            <Lede>The people who remember 1966 rarely get asked about it. The people who would love to hear rarely know to ask.</Lede>
            <ul className="mt-10 grid gap-5">
              {STATS.map((s, i) => (
                <Reveal key={s.big} i={i}>
                  <Card className="border-border/60 bg-card/70 py-0 backdrop-blur">
                    <CardContent className="grid gap-x-8 gap-y-2 p-7 sm:grid-cols-[auto_1fr] sm:items-baseline">
                      <p className="font-heading text-6xl text-amber">{s.big}</p>
                      <div>
                        <p className="text-lg leading-relaxed">{s.text}</p>
                        <p className="mt-2 text-sm text-muted-foreground">Source: {s.source}</p>
                      </div>
                    </CardContent>
                  </Card>
                </Reveal>
              ))}
            </ul>
          </Chapter>

          <Chapter stage="sapling" onEnter={setStage} id="how">
            <Heading id="how" kicker="How it works">Four steps, one minute</Heading>
            <ol className="mt-10 grid gap-5 sm:grid-cols-2">
              {STEPS.map((s, i) => (
                <Reveal key={s.title} i={i}>
                  <Card className="h-full border-border/60 bg-card/70 py-0">
                    <CardContent className="p-7">
                      <div className="flex items-center gap-3">
                        <span className="grid size-12 place-items-center rounded-full bg-sky/15 text-sky ring-1 ring-sky/40"><s.icon className="size-6" aria-hidden="true" /></span>
                        <span className="text-sm font-bold text-muted-foreground">Step {i + 1}</span>
                      </div>
                      <h3 className="mt-5 text-3xl">{s.title}</h3>
                      <p className="mt-2 text-lg leading-relaxed text-foreground/80">{s.text}</p>
                    </CardContent>
                  </Card>
                </Reveal>
              ))}
            </ol>
          </Chapter>

          <Chapter stage="young_tree" onEnter={setStage} id="roots">
            <Heading id="roots" kicker="Why “Roots”">A community’s roots are its values and its stories</Heading>
            <Lede>Lights in the branches show what has been told. Roots show who is telling. As more people join a room and more stories are shared, the roots grow stronger, so the tree can hold more.</Lede>
          </Chapter>

          <Chapter stage="tree" onEnter={setStage} id="values">
            <Heading id="values" kicker="What we grow from">Six values, for everyone</Heading>
            <Lede>From the #forceforgood movement. They belong to everyone, whatever your background or belief.</Lede>
            <ul className="mt-10 grid gap-5 sm:grid-cols-2">
              {VALUES.map((v, i) => (
                <Reveal key={v.word} i={i}>
                  <Card className="h-full border-border/60 bg-card/70 py-0">
                    <CardContent className="p-7">
                      <p lang="ar-Latn" className="font-heading text-2xl italic text-leaf">{v.word}</p>
                      <h3 className="mt-1 text-3xl">{v.gloss}</h3>
                      <p className="mt-2 text-lg text-foreground/80">{v.text}</p>
                    </CardContent>
                  </Card>
                </Reveal>
              ))}
            </ul>
          </Chapter>

          <Chapter stage="ancient" onEnter={setStage} id="privacy">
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
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-leaf">{kicker}</p>
      <h2 id={id} className="mt-3 text-5xl md:text-6xl">{children}</h2>
    </motion.div>
  );
}
function Lede({ children }: { children: ReactNode }) {
  const r = useReveal(0.1);
  return <motion.p {...r} className="mt-6 max-w-2xl text-xl leading-relaxed text-foreground/85">{children}</motion.p>;
}
function Reveal({ i, children }: { i: number; children: ReactNode }) {
  const r = useReveal(0.08 * i);
  return <motion.li {...r} className="list-none">{children}</motion.li>;
}
