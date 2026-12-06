"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, ApiError, type User } from "./api";
import { useLocale, type Locale } from "./i18n";
export { safeDestination } from "./navigation";
type Status = "loading" | "authenticated" | "unauthenticated" | "unavailable";
type AuthContextValue = {
  user: User | null;
  status: Status;
  refresh: () => Promise<void>;
  acceptUser: (user: User) => Promise<void>;
  logout: () => Promise<void>;
  saveProfile: (name: string, locale: Locale) => Promise<void>;
  expired: boolean;
};
const Context = createContext<AuthContextValue | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null),
    [expired, setExpired] = useState(false),
    [status, setStatus] = useState<Status>("loading");
  const { setLocale } = useLocale();
  const authenticated = useRef(false);
  const requestEpoch = useRef(0);
  async function acceptUser(next: User) {
    requestEpoch.current++;
    setExpired(false);
    authenticated.current = true;
    setUser(next);
    setStatus("authenticated");
    await setLocale(next.preferred_language);
  }
  async function refresh() {
    const epoch = ++requestEpoch.current;
    try {
      const next = await api<User>("/auth/me");
      if (epoch !== requestEpoch.current) return;
      await acceptUser(next);
    } catch (e) {
      if (epoch !== requestEpoch.current) return;
      if (authenticated.current && e instanceof ApiError && e.status === 401)
        setExpired(true);
      authenticated.current = false;
      setUser(null);
      setStatus(
        e instanceof ApiError && e.status === 401
          ? "unauthenticated"
          : "unavailable",
      );
    }
  }
  useEffect(() => {
    void refresh();
    const onExpired = () => {
      requestEpoch.current++;
      if (authenticated.current) setExpired(true);
      authenticated.current = false;
      setUser(null);
      setStatus("unauthenticated");
    };
    window.addEventListener("mun-session-expired", onExpired);
    return () => window.removeEventListener("mun-session-expired", onExpired);
  }, []);
  async function logout() {
    await api("/auth/logout", { method: "POST", body: "{}" });
    requestEpoch.current++;
    authenticated.current = false;
    setUser(null);
    setStatus("unauthenticated");
    window.location.assign(
      process.env.NEXT_PUBLIC_STATIC_DEMO === "1"
        ? (process.env.NEXT_PUBLIC_DEMO_BASE ?? "") + "/"
        : "/login",
    );
  }
  async function saveProfile(name: string, locale: Locale) {
    const next = await api<User>("/auth/me", {
      method: "PATCH",
      body: JSON.stringify({ display_name: name, preferred_language: locale }),
    });
    await acceptUser(next);
  }
  return (
    <Context.Provider
      value={{
        user,
        status,
        refresh,
        acceptUser,
        logout,
        saveProfile,
        expired,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useAuth() {
  const c = useContext(Context);
  if (!c) throw Error("Missing AuthProvider");
  return c;
}
export function AuthGate({ children }: { children: ReactNode }) {
  const { status, refresh, expired } = useAuth(),
    { tx } = useLocale(),
    router = useRouter(),
    path = usePathname();
  useEffect(() => {
    if (status === "unauthenticated")
      router.replace(
        `/login?next=${encodeURIComponent(path + window.location.search)}${expired ? "&reason=expired" : ""}`,
      );
  }, [status, path, router, expired]);
  if (status === "authenticated") return children;
  return (
    <div className="loading-state">
      {status === "unavailable" ? (
        <>
          <h2>{tx("Your workspace is waiting.")}</h2>
          <p>
            {tx(
              "The service is unavailable. Check your connection and try again.",
            )}
          </p>
          <button className="button navy" onClick={() => void refresh()}>
            {tx("Try again")}
          </button>
        </>
      ) : (
        <>
          <span className="loading-orbit" />
          <p>{tx("Checking your secure session…")}</p>
        </>
      )}
    </div>
  );
}
