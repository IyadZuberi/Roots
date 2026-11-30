import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, ImagePlus, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, safeUrl, type Story, HOSTED } from "@/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Mode = "room" | "community";
const MAX_PHOTO = 5 * 1024 * 1024;
const STATUS: Record<Story["status"], string> = {
  private: "Private to your room",
  pending: "Waiting for a moderator",
  approved: "Shared with the community",
  rejected: "Kept private after review",
};
const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.");

/** Paper storybook, one story per spread. `jumpTo` flips to a story id (e.g. a brand new leaf). */
const FLIP_MS = 850;

export function StoryBook({ stories, mode, jumpTo, onChanged }: { stories: Story[]; mode: Mode; jumpTo?: number; onChanged?: () => void }) {
  const reduce = useReducedMotion();
  const [[idx], setPage] = useState<[number, number]>([Math.max(0, stories.length - 1), 0]);
  const seen = useRef(stories.length);

  // clamp when stories change; open on the newest story the first time they arrive
  useEffect(() => {
    if (seen.current === 0 && stories.length) setPage([stories.length - 1, 0]);
    else if (idx > stories.length - 1) setPage([Math.max(0, stories.length - 1), 0]);
    seen.current = stories.length;
  }, [stories.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (jumpTo === undefined) return;
    const i = stories.findIndex((s) => s.id === jumpTo);
    if (i >= 0) setPage(([cur]) => [i, i >= cur ? 1 : -1]);
  }, [jumpTo]); // eslint-disable-line react-hooks/exhaustive-deps

  // Page turn: a leaf hinged on the spine flips over; its front is the current page and its back is the
  // next one, while the next spread is already visible underneath. Narrow screens and reduced motion swap.
  const [turn, setTurn] = useState<{ from: number; to: number } | null>(null);
  const flat = reduce || (typeof window !== "undefined" && !window.matchMedia("(min-width: 768px)").matches);
  const go = (i: number) => {
    if (turn || i < 0 || i >= stories.length || i === idx) return;
    if (flat) { setPage([i, i > idx ? 1 : -1]); return; }
    setTurn({ from: idx, to: i });
  };
  // Commit the turn when the flip ends (a timer: onAnimationComplete proved unreliable here).
  useEffect(() => {
    if (!turn) return;
    const t = setTimeout(() => { setPage([turn.to, turn.to > turn.from ? 1 : -1]); setTurn(null); }, FLIP_MS);
    return () => clearTimeout(t);
  }, [turn]);
  const s = stories[idx];

  if (!s) {
    return (
      <div className="paper rounded-2xl p-10 shadow-2xl shadow-black/50 md:p-14">
        <p className="font-heading text-6xl text-[#8a5a1c]">—</p>
        <h3 className="mt-3 font-heading text-4xl">{mode === "room" ? "Your first leaf is waiting" : "The community book is still blank"}</h3>
        <p className="mt-4 max-w-prose text-lg leading-relaxed text-ink/80">
          {mode === "room"
            ? "Turn the dial to a year, choose your own story or the world, then press the light and tell it. It will appear here as a page, and on your tree as a light."
            : "When a family shares a story and a moderator approves it, it appears here for everyone to read."}
        </p>
      </div>
    );
  }

  const fwd = turn ? turn.to > turn.from : true;
  const A = turn ? stories[turn.from] : s, B = turn ? stories[turn.to] : s;
  // Under the leaf: forward shows old left + new right; backward shows new left + old right.
  const under = turn ? (fwd ? [A, B] : [B, A]) : [s, s];
  const corner = (side: "left" | "right") => {
    const to = side === "left" ? idx - 1 : idx + 1;
    if (to < 0 || to >= stories.length) return null;
    return (
      <button type="button" onClick={() => go(to)} aria-label={side === "left" ? "Previous story" : "Next story"}
        className={`group absolute bottom-0 z-20 flex items-center gap-2 p-5 font-heading text-xl italic text-ink/60 transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-ink ${side === "left" ? "left-0" : "right-0"}`}>
        {side === "left" && <ChevronLeft className="size-5 transition-transform group-hover:-translate-x-1" aria-hidden="true" />}
        {stories[to].year}
        {side === "right" && <ChevronRight className="size-5 transition-transform group-hover:translate-x-1" aria-hidden="true" />}
        {/* the page curl */}
        <span aria-hidden="true" className={`pointer-events-none absolute bottom-0 size-10 bg-[linear-gradient(135deg,transparent_50%,rgb(0_0_0/0.12)_50%,rgb(255_255_255/0.5)_100%)] opacity-0 transition-opacity group-hover:opacity-100 ${side === "left" ? "left-0 -scale-x-100" : "right-0"}`} />
      </button>
    );
  };

  return (
    <section
      aria-roledescription="storybook"
      aria-label={mode === "room" ? "Your storybook" : "Community storybook"}
      tabIndex={0}
      className="rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-sky"
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).closest("input, button, a, [role=dialog]")) return;
        if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); e.stopPropagation(); go(idx - 1); }
        if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); e.stopPropagation(); go(idx + 1); }
      }}
    >
      <div className="relative [perspective:2600px]">
        <motion.article
          key={flat ? s.id : "book"}
          initial={flat && !reduce ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}
          aria-label={`${s.year}: ${s.title}`}
          className="relative grid overflow-hidden rounded-2xl shadow-2xl shadow-black/60 md:grid-cols-2"
        >
          <div className="relative grid"><Page s={under[0]} side="left" />{!turn && corner("left")}</div>
          <div className="relative grid"><Page s={under[1]} side="right" mode={turn ? undefined : mode} onChanged={onChanged} />{!turn && corner("right")}</div>
          {/* spine shadow */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-16 -translate-x-1/2 bg-[linear-gradient(90deg,transparent,rgb(0_0_0/0.16),transparent)] md:block" />
          {turn && (
            <motion.div
              aria-hidden="true"
              className={`absolute inset-y-0 w-1/2 [transform-style:preserve-3d] ${fwd ? "right-0 origin-left" : "left-0 origin-right"}`}
              initial={{ rotateY: 0 }}
              animate={{ rotateY: fwd ? -180 : 180 }}
              transition={{ duration: FLIP_MS / 1000, ease: [0.645, 0.045, 0.355, 1] }}
            >
              <div className="absolute inset-0 grid overflow-hidden [backface-visibility:hidden]"><Page s={A} side={fwd ? "right" : "left"} /></div>
              <div className="absolute inset-0 grid overflow-hidden [backface-visibility:hidden] [transform:rotateY(180deg)]"><Page s={B} side={fwd ? "left" : "right"} /></div>
              {/* shading that deepens as the leaf lifts */}
              <motion.div className="pointer-events-none absolute inset-0 bg-black" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.18, 0] }} transition={{ duration: FLIP_MS / 1000 }} />
            </motion.div>
          )}
        </motion.article>
      </div>
      {stories.length > 1 && (
        <p className="mt-5 text-center text-sm tracking-[0.18em] text-muted-foreground uppercase" aria-live="polite">Story {idx + 1} of {stories.length}</p>
      )}
    </section>
  );
}

function Page({ s, side, mode, onChanged }: { s: Story; side: "left" | "right"; mode?: Mode; onChanged?: () => void }) {
  if (side === "left") {
    return (
      <div className="paper p-8 shadow-[inset_-24px_0_30px_-26px_rgb(60_40_15/0.5)] md:p-12">
        <p className="font-heading text-7xl leading-none text-[#8a5a1c] md:text-8xl">{s.year}</p>
        <p className={`mt-3 text-sm font-bold uppercase tracking-[0.14em] ${s.kind === "world" ? "text-[#276b2c]" : "text-[#8a4f0a]"}`}>
          {s.kind === "world" ? `The world in ${s.year}` : "My own story"}
        </p>
        <h3 className="mt-4 font-heading text-4xl md:text-5xl">{s.title || "Untitled story"}</h3>
        {s.lesson && (
          <blockquote className="mt-6">
            <span aria-hidden="true" className="block font-heading text-6xl leading-[0.5] text-[#c98a3a]">“</span>
            <p className="mt-2 font-heading text-3xl italic leading-snug">{s.lesson}</p>
          </blockquote>
        )}
        <p className="mt-6 text-base font-semibold text-ink/70">{s.persona ? `Told by ${s.persona}` : "Told at the dial"}</p>
      </div>
    );
  }
  const photo = safeUrl(s.photo_url);
  const audio = safeUrl(s.audio_url);
  const fund = safeUrl(s.funding_url);
  return (
    <div className="paper flex flex-col gap-4 p-8 shadow-[inset_24px_0_30px_-26px_rgb(60_40_15/0.5)] md:p-12">
      {s.safe === false && (
        <p role="note" className="rounded-xl bg-[#ead9b8] px-4 py-3 text-base font-semibold text-[#4d3a1d]">
          {s.moderation_note || "Held for review under our community guidelines."}
        </p>
      )}
      {photo && <img src={photo} alt={`Photo for “${s.title}”`} loading="lazy" className="max-h-72 w-full rotate-[-0.6deg] rounded-sm border-8 border-[#fffaf0] object-cover shadow-md" />}
      {s.prompt && <p className="text-base italic text-ink/70">{s.prompt}</p>}
      <p className="font-heading text-2xl leading-relaxed">{s.transcript || "No words were caught this time."}</p>
      {!HOSTED && (
        // A story video, if one was made for this story (static/videos/<id>.mp4); hidden when there is none.
        <video controls preload="metadata" src={`/static/videos/${s.id}.mp4`} aria-label={`Video: “${s.title}”`}
          className="w-full rounded-md shadow-md" onError={(e) => e.currentTarget.remove()} />
      )}
      {!HOSTED && (audio || s.transcript) && (
        <div className="grid gap-3">
          {audio && (
            <figure className="grid gap-1.5">
              <figcaption className="text-xs font-bold tracking-[0.14em] text-ink/60 uppercase">
                Their voice · {s.keep_audio ? "kept" : "saved for 7 days"}
              </figcaption>
              <audio controls preload="none" src={audio} aria-label={`The teller's own voice: “${s.title}”`} className="w-full" />
            </figure>
          )}
          {s.transcript && (
            <figure className="grid gap-1.5">
              <figcaption className="text-xs font-bold tracking-[0.14em] text-ink/60 uppercase">AI voice · read aloud by ElevenLabs</figcaption>
              <audio controls preload="none" src={`/api/stories/${s.id}/listen`} aria-label={`“${s.title}” read aloud by an AI voice`} className="w-full" />
            </figure>
          )}
          {mode === "room" && audio && <KeepVoice s={s} onChanged={onChanged} />}
        </div>
      )}
      <div className="mt-auto pt-4">
        {mode === "room" ? <RoomActions s={s} onChanged={onChanged} /> : fund && (
          <Button asChild size="lg" className="bg-ink text-paper hover:bg-ink/85">
            <a href={fund} target="_blank" rel="noopener noreferrer">Support this</a>
          </Button>
        )}
      </div>
    </div>
  );
}

function KeepVoice({ s, onChanged }: { s: Story; onChanged?: () => void }) {
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    try { await api.keepVoice(s.id, !s.keep_audio); toast.success(s.keep_audio ? "Their voice will be removed after 7 days." : "Their voice is kept with this story."); onChanged?.(); }
    catch (e) { toast.error(e instanceof ApiError ? e.message : "Couldn’t change that."); }
    finally { setBusy(false); }
  };
  return (
    <label className="flex cursor-pointer items-center gap-3 text-base font-semibold text-ink/80">
      <input type="checkbox" className="size-5 accent-[#8a5a1c]" checked={!!s.keep_audio} disabled={busy} onChange={toggle} />
      Keep my voice with this story
    </label>
  );
}

function RoomActions({ s, onChanged }: { s: Story; onChanged?: () => void }) {
  const [sharing, setSharing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const canShare = s.status === "private" || s.status === "rejected";

  const upload = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_PHOTO) { toast.error("That photo is over 5 MB. Please pick a smaller one."); return; }
    setBusy(true);
    try { await api.photo(s.id, f); toast.success("Photo added."); onChanged?.(); }
    catch (e) { toast.error(errMsg(e)); }
    finally { setBusy(false); if (file.current) file.current.value = ""; }
  };
  const remove = async () => {
    setBusy(true);
    try { await api.remove(s.id); toast.success("Story deleted."); onChanged?.(); }
    catch (e) { toast.error(errMsg(e)); setBusy(false); }
  };

  return (
    <div className="flex flex-col gap-3 border-t border-dashed border-ink/30 pt-4">
      <Badge variant="outline" className="w-fit border-ink/30 px-3 py-1 text-sm text-ink">{STATUS[s.status]}</Badge>
      <div className="flex flex-wrap gap-2">
        {canShare && (
          <Button className="bg-ink text-paper hover:bg-ink/85" disabled={s.safe === false || busy} onClick={() => setSharing(true)}
            title={s.safe === false ? "This story is held for review, so it can't be shared yet." : undefined}>
            <Share2 /> Share to community
          </Button>
        )}
        <Button variant="outline" className="border-ink/40 bg-transparent text-ink hover:bg-ink/10 hover:text-ink" disabled={busy} onClick={() => file.current?.click()}>
          <ImagePlus /> {s.photo_url ? "Change photo" : "Add photo"}
        </Button>
        <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => upload(e.target.files?.[0])} />
        {!confirm ? (
          <Button variant="ghost" className="text-[#8a2a1c] hover:bg-[#8a2a1c]/10 hover:text-[#8a2a1c]" disabled={busy} onClick={() => setConfirm(true)}><Trash2 /> Delete</Button>
        ) : (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Confirm delete">
            <span className="font-semibold">Delete this story for good?</span>
            <Button className="bg-[#a3301f] text-white hover:bg-[#8a2a1c]" disabled={busy} onClick={remove} autoFocus>Yes, delete</Button>
            <Button variant="outline" className="border-ink/40 bg-transparent text-ink hover:bg-ink/10 hover:text-ink" onClick={() => setConfirm(false)}>Keep it</Button>
          </div>
        )}
      </div>
      <ShareDialog s={s} open={sharing} onOpenChange={setSharing} onDone={() => { setSharing(false); onChanged?.(); }} />
    </div>
  );
}

function ShareDialog({ s, open, onOpenChange, onDone }: { s: Story; open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const [url, setUrl] = useState("");
  const [keep, setKeep] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = url.trim();
    if (v && !/^https:\/\/[^\s/]+\.[^\s]+/.test(v)) { setErr("Please use a full link starting with https://"); return; }
    setBusy(true); setErr("");
    try { await api.share(s.id, v || null, keep); toast.success("Sent for review. A moderator will read it first."); onDone(); }
    catch (ex) { setErr(ex instanceof ApiError && ex.status === 422 ? "This story is held for review, so it can't be shared." : errMsg(ex)); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle className="font-heading text-4xl font-normal">Share “{s.title}”</DialogTitle>
            <DialogDescription className="text-base">A moderator reads every shared story before anyone outside your room can see it.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="fund" className="text-base">Fundraising page (optional)</Label>
            <p id="fund-hint" className="text-sm text-muted-foreground">A charity or fundraiser link that starts with https://</p>
            <Input id="fund" type="url" inputMode="url" placeholder="https://" autoComplete="off" value={url} onChange={(e) => setUrl(e.target.value)} aria-describedby="fund-hint" />
          </div>
          <div className="flex items-start gap-3">
            <Checkbox id="keep" checked={keep} onCheckedChange={(v) => setKeep(v === true)} className="mt-1 size-6" />
            <div className="grid gap-1">
              <Label htmlFor="keep" className="text-base">Keep my recorded voice with the story</Label>
              <p className="text-sm text-muted-foreground">If unticked, the audio is deleted and only the words are kept.</p>
            </div>
          </div>
          {err && <p role="alert" className="font-semibold text-destructive">{err}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={busy}>Send for review</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
