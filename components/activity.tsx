"use client";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface Activity {
  /** Number of things Divina is currently working on. */
  busy: number;
  /** Call when starting work; call the returned function when finished. */
  begin: () => () => void;
}

const Ctx = createContext<Activity>({ busy: 0, begin: () => () => {} });
export const useActivity = () => useContext(Ctx);

/** Lets any component tell Divina that she is working, so her face shows it. */
export function ActivityProvider({ children }: { children: ReactNode }) {
  const [busy, setBusy] = useState(0);
  const begin = useCallback(() => {
    setBusy((n) => n + 1);
    let done = false;
    return () => { if (!done) { done = true; setBusy((n) => Math.max(0, n - 1)); } };
  }, []);
  const value = useMemo(() => ({ busy, begin }), [busy, begin]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
