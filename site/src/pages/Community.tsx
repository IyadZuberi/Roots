import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { api, type Growth, type Story } from "@/api";
import { GrowthStats, Legend, RootsMeter, toLeaves } from "@/components/Growth";
import { StoryBook } from "@/components/StoryBook";

const Tree3D = lazy(() => import("@/components/Tree3D"));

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
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-leaf">Everyone’s stories</p>
      <h1 className="mt-3 text-6xl md:text-7xl">The community tree</h1>
      <p className="mt-4 max-w-2xl text-xl text-foreground/85">Stories families chose to share, read by a moderator first. Some support a cause close to the teller.</p>
      <div className="mt-6"><GrowthStats g={growth} /></div>
      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,6fr)]">
        <div className="grid gap-5 rounded-3xl border bg-card/50 p-5">
          <Suspense fallback={<div className="h-[440px]" />}>
            <Tree3D stage={growth?.stage ?? "seed"} leaves={toLeaves(stories ?? [])} label="Community tree" className="h-[440px]" />
          </Suspense>
          <Legend held={false} />
          <RootsMeter g={growth} />
        </div>
        <section aria-labelledby="cbook">
          <h2 id="cbook" className="mb-5 text-5xl">Shared stories</h2>
          {err && <p role="alert" className="mb-4 font-semibold text-destructive">{err}</p>}
          {stories === null && !err ? <p className="text-muted-foreground">Opening the book…</p> : <StoryBook stories={stories ?? []} mode="community" />}
        </section>
      </div>
    </div>
  );
}
