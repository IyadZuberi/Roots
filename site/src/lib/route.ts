import { useEffect, useState } from "react";

export const ROUTES = ["/", "/login", "/room", "/community", "/mod"] as const;
export type Route = (typeof ROUTES)[number];

const read = (): Route => {
  const p = location.hash.replace(/^#/, "") || "/";
  return (ROUTES as readonly string[]).includes(p) ? (p as Route) : "/";
};

export function useRoute() {
  const [r, setR] = useState<Route>(read);
  useEffect(() => {
    const on = () => { setR(read()); window.scrollTo(0, 0); };
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return r;
}

export const navigate = (p: Route) => { location.hash = "#" + p; };
