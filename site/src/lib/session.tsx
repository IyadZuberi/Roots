import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ApiError, type Me } from "@/api";

/** me: undefined while loading, null when signed out. offline: last check failed for network reasons. */
interface Session { me: Me | null | undefined; offline: boolean; setMe: (m: Me | null) => void; reload: () => void }
const Ctx = createContext<Session>({ me: undefined, offline: false, setMe: () => {}, reload: () => {} });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [offline, setOffline] = useState(false);
  const reload = useCallback(() => {
    api.me()
      .then((m) => { setMe(m); setOffline(false); })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) { setMe(null); setOffline(false); }
        else { setMe((m) => (m === undefined ? null : m)); setOffline(true); }
      });
  }, []);
  useEffect(reload, [reload]);
  return <Ctx.Provider value={{ me, offline, setMe, reload }}>{children}</Ctx.Provider>;
}

export const useSession = () => useContext(Ctx);
