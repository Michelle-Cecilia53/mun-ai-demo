"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { initialState } from "./data";
import type { DemoState } from "./types";
import { stepSimulation } from "./simulation";
import { workspaceSchema } from "./schema";
import { api, authError, type WorkspaceResponse } from "./api";
import { useAuth } from "./auth";
import { useLocale } from "./i18n";
type Context = {
  state: DemoState;
  update: (fn: (s: DemoState) => DemoState) => void;
  ready: boolean;
  notice: string;
  notify: (message: string) => void;
  reset: () => void;
  syncError: string;
  syncing: boolean;
  retrySave: () => Promise<void>;
  reload: () => Promise<void>;
  flush: () => Promise<void>;
};
const Store = createContext<Context | null>(null);
export function DemoProvider({ children }: { children: ReactNode }) {
  const { user, status } = useAuth(),
    { tx } = useLocale();
  const [state, setState] = useState(() => initialState()),
    [loadedUser, setLoadedUser] = useState(""),
    [notice, notify] = useState(""),
    [syncError, setSyncError] = useState(""),
    [syncing, setSyncing] = useState(false);
  const version = useRef(0),
    saveTask = useRef<Promise<void> | null>(null),
    pending = useRef<DemoState | null>(null),
    saving = useRef(false),
    generation = useRef(0),
    savedState = useRef<DemoState | null>(null);
  const ready = status === "authenticated" && loadedUser === user?.id;
  async function reload() {
    if (!user) return;
    const g = ++generation.current;
    setLoadedUser("");
    setSyncError("");
    try {
      let result = await api<WorkspaceResponse>("/workspace");
      if (!result.state) {
        try {
          result = await api<WorkspaceResponse>("/workspace/bootstrap", {
            method: "POST",
            body: JSON.stringify({ state: initialState(tx), version: 0 }),
          });
        } catch {
          result = await api<WorkspaceResponse>("/workspace");
          if (!result.state) throw Error("Workspace initialization failed");
        }
      }
      const parsed = workspaceSchema.safeParse(result.state);
      if (!parsed.success) throw Error("Invalid saved workspace");
      if (g !== generation.current) return;
      const next = { ...parsed.data, conferences: result.conferences };
      version.current = result.version;
      pending.current = null;
      savedState.current = next;
      setState(next);
      setLoadedUser(user.id);
    } catch (e) {
      if (g === generation.current) setSyncError(authError(e));
    }
  }
  useEffect(() => {
    generation.current++;
    setLoadedUser("");
    pending.current = null;
    savedState.current = null;
    setState(initialState());
    if (status === "authenticated") void reload();
  }, [user?.id, status]);
  function retrySave(): Promise<void> {
    if (saveTask.current) return saveTask.current;
    const task = savePending().finally(() => {
      saveTask.current = null;
    });
    saveTask.current = task;
    return task;
  }
  async function flush() {
    if (state !== savedState.current) pending.current = state;
    await retrySave();
    if (pending.current) throw Error("Workspace save failed");
  }
  async function savePending() {
    if (saving.current || !pending.current || !ready) return;
    const g = generation.current;
    saving.current = true;
    setSyncing(true);
    try {
      while (pending.current && g === generation.current) {
        const next = pending.current;
        pending.current = null;
        try {
          const response = await api<{ version: number }>("/workspace", {
            method: "PUT",
            body: JSON.stringify({ state: next, version: version.current }),
          });
          if (g !== generation.current) return;
          version.current = response.version;
          savedState.current = next;
          setSyncError("");
        } catch (e) {
          if (g === generation.current) {
            pending.current = pending.current ?? next;
            setSyncError(authError(e));
          }
          break;
        }
      }
    } finally {
      saving.current = false;
      setSyncing(false);
    }
  }
  useEffect(() => {
    if (!ready || state === savedState.current) return;
    pending.current = state;
    if (process.env.NEXT_PUBLIC_STATIC_DEMO === "1") {
      void retrySave();
      return;
    }
    const timer = setTimeout(() => void retrySave(), 450);
    return () => clearTimeout(timer);
  }, [state, ready]);
  useEffect(() => {
    if (!ready || state === savedState.current) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (pending.current || saving.current || state !== savedState.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [state, ready]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(tx("")), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  function reset() {
    setState((s) => ({
      ...initialState(tx),
      avatar: s.avatar,
      conferences: s.conferences,
      activeConferenceId: s.conferences[0].id,
      phase: s.conferences[0].phase,
      sessions: {},
    }));
    notify(
      tx(
        "Your simulation workspace has been reset. Your account and conference memberships are unchanged.",
      ),
    );
  }
  return (
    <Store.Provider
      value={{
        state,
        update: setState,
        ready,
        notice,
        notify,
        reset,
        syncError,
        syncing,
        retrySave,
        reload,
        flush,
      }}
    >
      {children}
      {notice && (
        <div className="toast" role="status">
          {tx(notice)}
          <button
            onClick={() => notify(tx(""))}
            aria-label={tx("Dismiss notification")}
          >
            ×
          </button>
        </div>
      )}
    </Store.Provider>
  );
}
export function useDemo() {
  const c = useContext(Store);
  if (!c) throw Error("Missing DemoProvider");
  return c;
}
export function useSimulation(running: boolean, speed = 1, roundLimit = 60) {
  const { update } = useDemo();
  const { tx } = useLocale();
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(
      () => update((s) => stepSimulation(s, tx, roundLimit)),
      1600 / speed,
    );
    return () => clearInterval(timer);
  }, [running, speed, roundLimit, update, tx]);
}
