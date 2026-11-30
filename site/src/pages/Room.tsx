import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronLeft, ChevronRight, Mic, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, safeUrl, type DeviceState, type Growth, type Story } from "@/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { GrowthStats, Legend, RootsMeter, toWords } from "@/components/Growth";
import GrowthTree, { FRAME_LABEL, frameFor, nextGrowth } from "@/components/GrowthTree";
import { StoryBook } from "@/components/StoryBook";
import { YearWheel } from "@/components/YearWheel";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";


const HINT: Record<DeviceState["state"], (y: number) => string> = {
  idle: () => "Turn the dial to choose a year.",
  year_selected: (y) => `Press the dial to choose ${y}.`,
  choose: () => "Turn to pick a path, then press.",
  choose_own: () => "Turn to pick, then press.",
  fact: () => "Hold the light button and tell your story.",
  listening: () => "Listening… let go when you’re done.",
  transcribing: () => "Writing it down…",
  structuring: () => "Turning it into a page…",
  leaf: () => "A new leaf has grown. Pass the dial on.",
};
const PIPE = ["Listening", "Writing", "Leaf grows"];
const pipeStep = (s: DeviceState["state"]) => (s === "listening" ? 0 : s === "transcribing" || s === "structuring" ? 1 : s === "leaf" ? 2 : -1);
type SimEv = Parameters<typeof api.sim>[0];

export default function Room() {
  const { me, setMe, offline, reload } = useSession();
  if (me === undefined) return <p className="p-16 text-center text-muted-foreground">Opening your room…</p>;
  if (!me) {
    return (
      <div className="spotlight mx-auto max-w-3xl px-5 py-28 text-center">
        <h1 className="text-6xl md:text-7xl">{offline ? "Can’t reach Roots" : "Your room is private"}</h1>
        <p className="mt-5 text-xl text-muted-foreground">
          {offline ? "The connection dropped. Check the Wi‑Fi, then try again." : "Sign in to see your tree and storybook, or make a room for your family or group."}
        </p>
        {offline
          ? <Button size="lg" className="mt-8" onClick={reload}>Try again</Button>
          : <Button asChild size="lg" className="mt-8"><a href="#/login">Sign in or make a room</a></Button>}
      </div>
    );
  }
  return <RoomView roomId={me.room.id} roomName={me.room.name} onAuthLost={() => setMe(null)} />;
}

function RoomView({ roomId, roomName, onAuthLost }: { roomId: number | string; roomName: string; onAuthLost: () => void }) {
  const [stories, setStories] = useState<Story[] | null>(null);
  const [growth, setGrowth] = useState<Growth | null>(null);
  const lastFrame = useRef(-1);
  const [jumpTo, setJumpTo] = useState<number>();
  const [listErr, setListErr] = useState("");
  const maxId = useRef(-1);

  const refresh = useCallback(async () => {
    try {
      const [s, g] = await Promise.all([api.stories("room"), api.growth("room")]);
      const newest = s.reduce((m, x) => Math.max(m, x.id), 0);
      if (maxId.current >= 0 && newest > maxId.current) { setJumpTo(newest); toast.success("A new leaf has grown. The storybook has turned to it."); }
      maxId.current = Math.max(maxId.current, newest);
      const before = lastFrame.current, now = frameFor(g.stories);
      if (before >= 0 && now > before) toast.success(`Your tree grew: ${FRAME_LABEL[before]} → ${FRAME_LABEL[now]}`);
      lastFrame.current = now;
      setStories(s); setGrowth(g); setListErr("");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { onAuthLost(); return; }
      setListErr("Couldn’t load your stories. Retrying…");
    }
  }, [onAuthLost]);
  useEffect(() => { refresh(); const t = setInterval(refresh, 15000); return () => clearInterval(t); }, [refresh]);

  return (
    <div className="mx-auto max-w-7xl px-5 pb-24 pt-10">
      <p className="kicker">Your room</p>
      <h1 className="mt-3 text-6xl md:text-7xl">{roomName}</h1>
      <div className="mt-5"><GrowthStats g={growth} /></div>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="grid gap-5 rounded-3xl border bg-card/50 p-5">
          <GrowthTree value={frameFor(growth?.stories ?? 0)} words={toWords(stories ?? [])} wordsFrom={-1} label={`${roomName} tree, ${FRAME_LABEL[frameFor(growth?.stories ?? 0)].toLowerCase()}`} className="h-[480px] rounded-2xl" />
          {growth && (() => {
            const nx = nextGrowth(growth.stories);
            return (
              <p className="text-base text-muted-foreground" aria-live="polite">
                {nx ? <><span className="font-semibold text-foreground">{nx.need} more {nx.need === 1 ? "story" : "stories"}</span> to grow into <span className="font-heading text-lg italic text-amber">{nx.label}</span></> : "Fully grown. Every new story still adds a word to the tree."}
              </p>
            );
          })()}
          <Legend />
          <RootsMeter g={growth} />
        </div>
        <DialPanel roomId={roomId} onStory={refresh} />
      </div>

      <section aria-labelledby="book-h" className="mt-20">
        <h2 id="book-h" className="mb-6 text-5xl md:text-6xl">The storybook</h2>
        {listErr && <p role="alert" className="mb-4 font-semibold text-destructive">{listErr}</p>}
        {stories === null && !listErr ? <p className="text-muted-foreground">Opening the book…</p> : <StoryBook stories={stories ?? []} mode="room" jumpTo={jumpTo} onChanged={refresh} />}
      </section>
    </div>
  );
}

function DialPanel({ roomId, onStory }: { roomId: number | string; onStory: () => void }) {
  const reduce = useReducedMotion();
  const [st, setSt] = useState<DeviceState | null>(null);
  const [stale, setStale] = useState(false);
  const [talking, setTalking] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const lastSeen = useRef(-1);
  const lastState = useRef("");
  const pollRef = useRef<() => void>(() => {});

  // poll /api/state every 500 ms; back off to 2 s while unreachable
  useEffect(() => {
    let alive = true, timer = 0, fails = 0;
    const poll = async () => {
      window.clearTimeout(timer);
      try {
        const s = await api.state();
        if (!alive) return;
        fails = 0; setStale(false); setSt(s);
        const mine = s.device_room != null && String(s.device_room) === String(roomId);
        if (lastState.current && s.state !== lastState.current && s.state === "leaf") onStory();
        lastState.current = s.state;
        if (lastSeen.current >= 0 && s.last_story_id !== lastSeen.current && mine) onStory();
        lastSeen.current = s.last_story_id;
      } catch { if (++fails >= 2) setStale(true); }
      if (alive) timer = window.setTimeout(poll, fails ? 2000 : 500);
    };
    pollRef.current = poll;
    poll();
    return () => { alive = false; window.clearTimeout(timer); };
  }, [roomId, onStory]);

  const sim = useCallback((ev: SimEv) => { api.sim(ev).then(() => pollRef.current()).catch(() => toast.error("The dial didn’t respond.")); }, []);
  const talk = useCallback((on: boolean) => { setTalking(on); sim({ ev: "talk", on: on ? 1 : 0 }); }, [sim]);
  const talkingRef = useRef(talking);
  talkingRef.current = talking;

  // keyboard mirror of the dial; ignored while typing, inside the book or a dialog, or on links/buttons for Enter/Space
  useEffect(() => {
    let esc = 0;
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.altKey || e.ctrlKey || e.metaKey || t.closest("input, textarea, select, [role=dialog], [aria-roledescription=storybook], a")) return;
      if (t.tagName === "BUTTON" && (e.key === "Enter" || e.key === " ")) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); sim({ ev: "turn", d: e.key === "ArrowLeft" ? -1 : 1 }); }
      else if (e.key === "Enter") { e.preventDefault(); sim({ ev: "press" }); }
      else if (e.key === "Backspace") { e.preventDefault(); sim({ ev: "long" }); }
      else if (e.key === "Escape" && !e.repeat) esc = window.setTimeout(() => sim({ ev: "long" }), 600);
    };
    const up = (e: KeyboardEvent) => { if (e.key === "Escape") window.clearTimeout(esc); };
    addEventListener("keydown", down); addEventListener("keyup", up);
    return () => {
      removeEventListener("keydown", down); removeEventListener("keyup", up); window.clearTimeout(esc);
      if (talkingRef.current) api.sim({ ev: "talk", on: 0 }).catch(() => {});
    };
  }, [sim, talk]);

  const claim = async () => {
    setClaiming(true);
    try { await api.claim(); toast.success("The dial now saves to this room."); pollRef.current(); }
    catch (e) { toast.error(e instanceof ApiError ? e.message : "Couldn’t switch the dial."); }
    finally { setClaiming(false); }
  };

  const mine = st?.device_room != null && String(st.device_room) === String(roomId);
  // A free dial (still on the shared demo room) joins this room as soon as you open it,
  // so stories you tell land in your own book instead of the invisible demo room.
  const autoClaimed = useRef(false);
  useEffect(() => {
    if (st?.device_room === "demo" && !autoClaimed.current) { autoClaimed.current = true; claim(); }
  }, [st?.device_room]); // eslint-disable-line react-hooks/exhaustive-deps
  const step = st ? pipeStep(st.state) : -1;
  const max = st?.max_talk_s || 25;
  const secs = Math.min(max, Math.max(0, st?.listening_s ?? 0));
  const factUrl = safeUrl(st?.fact?.url);

  return (
    <Card className={cn("gap-5 border-border/70 bg-card/80 transition-opacity", stale && "opacity-60")} aria-labelledby="dial-h">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle id="dial-h" className="font-heading text-4xl font-normal">The dial</CardTitle>
        <Badge variant="outline" className={cn("gap-2 rounded-full px-3 py-1.5 text-sm", st?.device_online && !stale ? "text-leaf" : "text-amber")}>
          <span aria-hidden="true" className={cn("size-2.5 rounded-full", st?.device_online && !stale ? "bg-leaf" : "bg-amber")} />
          {stale ? "Reconnecting…" : !st ? "Connecting…" : st.device_online ? (st.mic_ok ? "Dial connected" : "Dial connected · mic not found") : "Dial offline · use the buttons below"}
        </Badge>
      </CardHeader>
      <CardContent className="grid gap-5">
        {st ? (
          <>
            <YearWheel year={st.year} />
            <p className="text-center text-xl" aria-live="polite">
              <span className="sr-only">Year {st.year}. </span>{HINT[st.state]?.(st.year) ?? ""}
            </p>

            {st.options?.length > 0 && (
              <ul className="grid gap-3 sm:grid-cols-2" aria-label="Dial menu">
                {st.options.map((o) => (
                  <motion.li
                    key={o.key}
                    aria-current={o.on ? "true" : undefined}
                    animate={reduce ? undefined : { scale: o.on ? 1.03 : 1 }}
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    className={cn("flex min-h-24 items-center justify-center rounded-2xl border-2 px-5 py-6 text-center font-heading text-3xl transition-colors",
                      o.on ? "border-sky bg-sky/12 text-foreground shadow-[0_10px_40px_-10px] shadow-sky/50" : "border-border text-muted-foreground")}
                  >
                    {o.on && <Check aria-hidden="true" className="mr-2 size-6 text-sky" />}{o.label}
                  </motion.li>
                ))}
              </ul>
            )}

            {(st.fact || (st.prompt && st.state !== "idle")) && (
              <div className="grid gap-3 rounded-2xl bg-amber/8 p-5 ring-1 ring-amber/25">
                {st.fact && (
                  <>
                    <p className="text-lg leading-relaxed">{st.fact.text}</p>
                    <p className="text-sm text-muted-foreground">Source: {factUrl ? <a className="text-sky underline" href={factUrl} target="_blank" rel="noopener noreferrer">{st.fact.source_title}</a> : st.fact.source_title}</p>
                  </>
                )}
                {st.prompt && st.state !== "idle" && <p className="font-heading text-3xl italic text-amber">{st.prompt}</p>}
              </div>
            )}

            <AnimatePresence initial={false}>
              {st.state === "listening" && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="grid gap-3 rounded-2xl bg-amber/10 p-5 ring-1 ring-amber/40">
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="relative flex size-4">
                      {!reduce && <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber opacity-60" />}
                      <span className="relative inline-flex size-4 rounded-full bg-amber" />
                    </span>
                    <span className="text-xl font-bold">Listening</span>
                    <span className="ml-auto tabular-nums text-muted-foreground">{Math.round(secs)}s of {Math.round(max)}s</span>
                  </div>
                  <Progress value={(secs / max) * 100} aria-label="Talk time" className={cn("h-3 bg-background", secs >= max - 5 ? "[&>div]:bg-destructive" : "[&>div]:bg-amber")} />
                </motion.div>
              )}
            </AnimatePresence>

            {step >= 0 && (
              <ol className="grid grid-cols-3 gap-2" aria-label="Progress">
                {PIPE.map((p, i) => (
                  <li key={p} aria-current={i === step ? "step" : undefined}
                    className={cn("flex items-center justify-center gap-1.5 rounded-xl px-2 py-3 text-center text-base font-semibold ring-1",
                      i < step ? "text-leaf ring-leaf/40" : i === step ? "bg-sky text-primary-foreground ring-sky" : "text-muted-foreground ring-border")}>
                    {i < step && <Check aria-hidden="true" className="size-4" />}{p}
                  </li>
                ))}
              </ol>
            )}

            {st.error && <p role="alert" className="font-semibold text-destructive">{st.error}</p>}

            <div className="grid gap-2 rounded-2xl bg-background/50 p-4">
              <p className="text-base text-muted-foreground">{mine ? "New stories from the dial are saved to this room." : "The dial is saving stories to another room."}</p>
              {!mine && <Button onClick={claim} disabled={claiming} className="w-fit">Use the dial in this room</Button>}
            </div>
          </>
        ) : (
          <p className="py-10 text-center text-muted-foreground">{stale ? "Can’t reach the dial. Retrying…" : "Connecting to the dial…"}</p>
        )}

        <div role="group" aria-label="On-screen dial" className="flex flex-wrap items-center gap-2 border-t pt-5">
          <Button variant="outline" size="icon-lg" aria-label="Turn back" onClick={() => sim({ ev: "turn", d: -1 })}><ChevronLeft className="size-6" /></Button>
          <Button variant="outline" size="lg" onClick={() => sim({ ev: "press" })}>Press</Button>
          <Button variant="outline" size="icon-lg" aria-label="Turn forward" onClick={() => sim({ ev: "turn", d: 1 })}><ChevronRight className="size-6" /></Button>
          <Button variant="ghost" size="lg" onClick={() => sim({ ev: "long" })}><Undo2 /> Back</Button>
          <Button
            size="lg"
            aria-pressed={talking}
            className={cn("ml-auto touch-none select-none", talking ? "bg-destructive text-white hover:bg-destructive/90" : "bg-amber text-[#2a1600] hover:bg-amber/90")}
            onPointerDown={(e) => { e.preventDefault(); talk(true); }}
            onPointerUp={() => talkingRef.current && talk(false)}
            onPointerLeave={() => talkingRef.current && talk(false)}
            onPointerCancel={() => talkingRef.current && talk(false)}
            onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); e.stopPropagation(); if (!e.repeat) talk(!talkingRef.current); } }}
          >
            <Mic /> {talking ? "Release to stop" : "Hold to talk"}
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">Keyboard: ← → turn · Enter press · Backspace back · record with the light button or the mic button</p>
      </CardContent>
    </Card>
  );
}
