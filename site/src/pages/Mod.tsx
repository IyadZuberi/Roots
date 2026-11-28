import { useEffect, useState } from "react";
import { toast } from "sonner";
import { api, ApiError, safeUrl, type Story } from "@/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useSession } from "@/lib/session";

export default function Mod() {
  const { me } = useSession();
  const [queue, setQueue] = useState<Story[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<number | null>(null);

  useEffect(() => {
    if (!me?.user.is_mod) return;
    api.queue().then(setQueue).catch((e) => setErr(e instanceof ApiError && e.status === 403 ? "Your account can’t review shared stories." : "Couldn’t load the queue. Refresh to try again."));
  }, [me]);

  if (me === undefined) return <p className="p-16 text-center text-muted-foreground">Loading…</p>;
  if (!me?.user.is_mod) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-24 text-center">
        <h1 className="text-6xl">Moderators only</h1>
        <p className="mt-4 text-xl text-muted-foreground">{me ? "Your account can’t review shared stories." : "Sign in with a moderator account to review shared stories."}</p>
        {!me && <Button asChild size="lg" className="mt-8"><a href="#/login">Sign in</a></Button>}
      </div>
    );
  }

  const decide = async (s: Story, approve: boolean) => {
    setBusy(s.id);
    try {
      await api.moderate(s.id, approve);
      setQueue((q) => q?.filter((x) => x.id !== s.id) ?? null);
      toast.success(approve ? "Approved and shared." : "Rejected. It stays private.");
    } catch (e) { toast.error(e instanceof ApiError ? e.message : "Something went wrong."); }
    finally { setBusy(null); }
  };

  return (
    <div className="mx-auto max-w-4xl px-5 pb-24 pt-10">
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-leaf">Moderation</p>
      <h1 className="mt-3 text-6xl">Waiting for review</h1>
      <p className="mt-4 text-xl text-foreground/85">Approve stories that are kind, safe and fit for everyone. Rejected stories stay private in their room.</p>
      <p role="status" className="mt-6 text-muted-foreground">
        {err || (queue === null ? "Loading the queue…" : queue.length ? `${queue.length} ${queue.length === 1 ? "story" : "stories"} waiting.` : "All caught up. Nothing is waiting.")}
      </p>
      <ul className="mt-6 grid gap-5">
        {queue?.map((s) => {
          const fund = safeUrl(s.funding_url), photo = safeUrl(s.photo_url);
          return (
            <li key={s.id}>
              <Card className="py-0">
                <CardContent className="grid gap-4 p-7">
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline" className="text-sm">{s.year}</Badge>
                    <Badge variant="outline" className="text-sm">{s.kind === "world" ? "The world" : "Personal"}</Badge>
                    {s.persona && <Badge variant="outline" className="text-sm">{s.persona}</Badge>}
                    {s.safe === false && <Badge variant="destructive" className="text-sm">Flagged by safety check</Badge>}
                  </div>
                  <h2 className="text-4xl">{s.title || "Untitled story"}</h2>
                  {s.lesson && <p className="font-heading text-2xl italic text-amber">“{s.lesson}”</p>}
                  {photo && <img src={photo} alt="Photo attached to this story" className="max-h-64 w-fit rounded-xl" />}
                  <p className="text-lg leading-relaxed">{s.transcript}</p>
                  {fund && <p className="text-base text-muted-foreground">Fundraising link: <a className="text-sky underline" href={fund} target="_blank" rel="noopener noreferrer">{fund}</a></p>}
                  <div className="flex flex-wrap gap-3">
                    <Button size="lg" disabled={busy === s.id} onClick={() => decide(s, true)}>Approve</Button>
                    <Button size="lg" variant="destructive" disabled={busy === s.id} onClick={() => decide(s, false)}>Reject</Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
