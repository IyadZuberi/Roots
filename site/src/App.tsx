import { lazy, Suspense } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Toaster } from "@/components/ui/sonner";
import { Header } from "@/components/Header";
import { useRoute } from "@/lib/route";
import { EASE } from "@/lib/motion";
import Landing from "@/pages/Landing";
import Login from "@/pages/Login";

const Room = lazy(() => import("@/pages/Room"));
const Community = lazy(() => import("@/pages/Community"));
const Mod = lazy(() => import("@/pages/Mod"));

export default function App() {
  const route = useRoute();
  const reduce = useReducedMotion();
  const page = { "/": <Landing />, "/login": <Login />, "/room": <Room />, "/community": <Community />, "/mod": <Mod /> }[route];
  return (
    <>
      <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
        Skip to content
      </a>
      <Header route={route} />
      <AnimatePresence mode="wait" initial={false}>
        <motion.main
          key={route}
          id="main"
          tabIndex={-1}
          className="outline-none"
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 1 } : { opacity: 0, y: -6 }}
          transition={{ duration: 0.35, ease: EASE }}
        >
          <Suspense fallback={<p className="p-16 text-center text-muted-foreground">Loading…</p>}>{page}</Suspense>
        </motion.main>
      </AnimatePresence>
      <Toaster theme="dark" position="bottom-center" richColors />
    </>
  );
}
