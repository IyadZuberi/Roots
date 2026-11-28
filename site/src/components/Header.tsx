import { Button } from "@/components/ui/button";
import { api } from "@/api";
import { navigate, type Route } from "@/lib/route";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";

export function Header({ route }: { route: Route }) {
  const { me, setMe } = useSession();
  const link = (to: Route, label: string) => (
    <Button asChild variant="ghost" className={cn("rounded-full text-base", route === to && "bg-muted text-sky")}>
      <a href={`#${to}`} aria-current={route === to ? "page" : undefined}>{label}</a>
    </Button>
  );
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-5 py-2.5">
        <a href="#/" className="flex items-center gap-2.5 rounded-lg font-heading text-3xl text-foreground" aria-label="Roots home">
          <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
            <path d="M16 30V14M16 14c-6 0-10-4-10-10 6 0 10 4 10 10zm0 0c0-6 4-10 10-10 0 6-4 10-10 10z" stroke="#6BD06B" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          </svg>
          Roots
        </a>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
          {link("/room", "My room")}
          {link("/community", "Community")}
          {me?.user.is_mod && link("/mod", "Moderation")}
          {me ? (
            <Button variant="outline" className="ml-1 rounded-full" onClick={async () => {
              try { await api.logout(); } catch { /* cookie may already be gone */ }
              setMe(null); navigate("/");
            }}>Sign out</Button>
          ) : (
            link("/login", "Sign in")
          )}
        </nav>
      </div>
    </header>
  );
}
