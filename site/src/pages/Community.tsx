import { useCallback, useEffect, useState } from "react";
import { api, type Growth, type Story } from "@/api";
import { GrowthStats, Legend, RootsMeter, toWords } from "@/components/Growth";
import GrowthTree, { STAGE_FRAME } from "@/components/GrowthTree";
import { StoryBook } from "@/components/StoryBook";


export default function Community() {
  const [stories, setStories] = useState<Story[] | null>(null);
  const [growth, setGrowth] = useState<Growth | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      const [s, g] = await Promise.all([api.stories("global"), api.growth("global")]);
      setStories(s); setGrowth(g); setErr("");
    } catch { setErr("Couldn’t load shared stories. Retrying…"); }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);

  return (
    <div className="mx-auto max-w-7xl px-5 pb-24 pt-10">
      <p className="kicker">Everyone’s stories</p>
      <h1 className="mt-3 text-6xl md:text-7xl">The community tree</h1>
      <p className="mt-4 max-w-2xl text-xl text-foreground/85">Stories families chose to share, read by a moderator first. Some support a cause close to the teller.</p>
      <div className="mt-6"><GrowthStats g={growth} /></div>
      {/* The community is a book: one shared story per spread, the tree it grows underneath. */}
      <section aria-labelledby="cbook" className="mt-12">
        <h2 id="cbook" className="sr-only">Shared stories</h2>
        {err && <p role="alert" className="mb-4 font-semibold text-destructive">{err}</p>}
        {stories === null && !err ? <p className="text-muted-foreground">Opening the book…</p> : <StoryBook stories={stories ?? []} mode="community" />}
      </section>
      <div className="mt-16 grid items-center gap-10 rounded-3xl border bg-card/40 p-6 backdrop-blur lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)]">
        <GrowthTree value={STAGE_FRAME[growth?.stage ?? "seed"]} words={toWords(stories ?? [])} wordsFrom={-1} label="Community tree" className="h-[460px] rounded-2xl" />
        <div className="grid gap-6">
          <p className="kicker">What the book has grown</p>
          <h2 className="text-5xl">Every shared story is a leaf</h2>
          <Legend held={false} />
          <RootsMeter g={growth} />
        </div>
      </div>
    </div>
  );
}
