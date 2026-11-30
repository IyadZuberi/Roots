import type { Growth, Story } from "@/api";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { FRAME_LABEL, frameFor, type TreeWord } from "@/components/GrowthTree";

export const STAGE_LABEL: Record<Growth["stage"], string> = {
  seed: "Seed", sprout: "Sprout", sapling: "Sapling", young_tree: "Young tree", tree: "Tree", ancient: "Ancient tree",
};

/** Newest stories first, as the words that float around the tree. */
export const toWords = (stories: Story[]): TreeWord[] =>
  stories.map((s) => ({ text: s.theme && s.theme !== "other" ? `${s.year} · ${s.theme}` : String(s.year), tone: s.safe === false ? "held" : s.kind === "world" ? "world" : "personal" }));

export const ROOTS_CAPTION = "The roots are your values and your people. The more you share, the stronger they hold.";

export function GrowthStats({ g }: { g: Growth | null }) {
  if (!g) return <p className="text-muted-foreground">Loading growth…</p>;
  const item = (n: number, one: string, many: string) => (
    <li><span className="font-heading text-3xl text-foreground">{n}</span> <span className="text-muted-foreground">{n === 1 ? one : many}</span></li>
  );
  return (
    <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <li><Badge className="rounded-full bg-leaf/15 px-4 py-1.5 text-base text-leaf ring-1 ring-leaf/40">{FRAME_LABEL[frameFor(g.stories)]}</Badge></li>
      {item(g.stories, "story", "stories")}
      {item(g.people, "person", "people")}
      {item(g.years_covered, "year", "years")}
      {item(g.shared, "shared", "shared")}
    </ul>
  );
}

/** Roots strength = people + shared (API.md). Shown as a meter with the caption. */
export function RootsMeter({ g }: { g: Growth | null }) {
  const strength = g ? g.people + g.shared : 0;
  const pct = Math.min(100, Math.round((Math.log2(1 + strength) / Math.log2(41)) * 100));
  return (
    <div className="grid gap-2">
      <div className="flex items-baseline justify-between gap-4">
        <p className="font-semibold">Roots</p>
        <p className="text-sm text-muted-foreground">{g ? `${g.people} ${g.people === 1 ? "person" : "people"} · ${g.shared} shared` : "—"}</p>
      </div>
      <Progress value={pct} aria-label="Roots strength" className="h-3 bg-[#2b2117] [&>div]:bg-amber" />
      <p className="text-base text-muted-foreground">{ROOTS_CAPTION}</p>
    </div>
  );
}

export function Legend({ held = true }: { held?: boolean }) {
  const dot = (c: string, extra = "") => <span aria-hidden="true" className={`inline-block size-3.5 rounded-full ${c} ${extra}`} />;
  return (
    <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-base text-muted-foreground">
      <span className="flex items-center gap-2">{dot("bg-amber")} Personal</span>
      <span className="flex items-center gap-2">{dot("bg-leaf")} The world</span>
      {held && <span className="flex items-center gap-2">{dot("bg-transparent", "border-2 border-dashed border-[#9aa09c]")} Held for review</span>}
    </p>
  );
}
