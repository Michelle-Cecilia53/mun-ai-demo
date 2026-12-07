"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Landmark,
  FlaskConical,
  BookOpen,
  Settings2,
  ArrowUpRight,
  Menu,
  X,
  Info,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { Brand } from "./ui";
import { LocalizedText } from "./localized-text";
import { AuthGate } from "@/lib/auth";
import { useDemo } from "@/lib/store";
import { LanguageSelector } from "./language-selector";
import { UserMenu } from "./user-menu";
import { useLocale } from "@/lib/i18n";
const nav = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/conference", label: "Conference room", icon: Landmark },
  { href: "/lab", label: "Simulation lab", icon: FlaskConical },
  { href: "/research", label: "Research & results", icon: BookOpen },
];
export function Shell({
  children,
  singleColumn = false,
}: {
  children: ReactNode;
  singleColumn?: boolean;
}) {
  const { ready, syncError, syncing, retrySave, reload } = useDemo();
  const { tx } = useLocale();
  const path = usePathname(),
    [open, setOpen] = useState(false);
  return (
    <AuthGate>
      {!ready ? (
        <div className="loading-state">
          {syncError ? (
            <>
              <h2>{tx("Your workspace is waiting.")}</h2>
              <p>{tx(syncError)}</p>
              <button className="button navy" onClick={() => void reload()}>
                {tx("Try again")}
              </button>
            </>
          ) : (
            <>
              <span className="loading-orbit" />
              <p>{tx("Loading your private workspace…")}</p>
            </>
          )}
        </div>
      ) : (
        <div className={singleColumn ? "conference-shell" : "app-layout"}>
          {singleColumn ? (
            <header className="conference-top-nav">
              <Brand compact />
              <nav aria-label={tx("Workspace navigation")}>
                {nav.map((n) => (
                  <Link
                    key={n.href}
                    href={n.href}
                    aria-current={path === n.href ? "page" : undefined}
                  >
                    {tx(n.label)}
                  </Link>
                ))}
              </nav>
              <LanguageSelector />
              <UserMenu />
            </header>
          ) : (
            <>
              <div className="mobile-app-header">
                <Brand compact />
                <LanguageSelector />
                <button
                  className="icon-button"
                  aria-label={tx("Toggle workspace navigation")}
                  onClick={() => setOpen(!open)}
                >
                  {open ? <X /> : <Menu />}
                </button>
              </div>
              <aside className={`sidebar ${open ? "visible" : ""}`}>
                <Brand />
                <p className="brand-caption">
                  {tx("A world of perspectives.")}
                </p>
                <div className="sidebar-label">{tx("YOUR WORKSPACE")}</div>
                <nav aria-label={tx("Workspace navigation")}>
                  {nav.map((n) => (
                    <Link
                      href={n.href}
                      key={n.href}
                      onClick={() => setOpen(false)}
                      className={path === n.href ? "active" : ""}
                    >
                      <n.icon size={19} strokeWidth={1.5} />
                      <span>{tx(n.label)}</span>
                      {path === n.href && <span className="nav-indicator" />}
                    </Link>
                  ))}
                </nav>
                <div className="sidebar-quote">
                  <LocalizedText source="The next chapter starts with a <em>conversation.</em>" />
                  <span className="quote-line" />
                </div>
                <div className="sidebar-bottom">
                  <LanguageSelector />
                  <UserMenu />
                  <Link href="/settings">
                    <Settings2 size={17} />
                    {tx("Workspace settings")}
                  </Link>
                  <Link href="/">
                    <ArrowUpRight size={17} />
                    {tx("Back to the platform")}
                  </Link>
                  <div className="demo-status">
                    <span className="live-dot" />
                    <div>
                      <strong>
                        {syncing ? tx("SAVING") : tx("PRIVATE WORKSPACE")}
                      </strong>
                      <small>
                        {process.env.NEXT_PUBLIC_STATIC_DEMO === "1"
                          ? "浏览器存储 · 模拟辩论"
                          : tx("Account storage · Simulated debate")}
                      </small>
                    </div>
                    <Info size={14} />
                  </div>
                </div>
              </aside>
            </>
          )}
          <main className="workspace">
            {syncError && (
              <div className="sync-banner" role="alert">
                <span>{tx(syncError)}</span>
                <button onClick={() => void retrySave()}>
                  {tx("Retry saving")}
                </button>
                <button onClick={() => void reload()}>
                  {tx("Reload saved workspace")}
                </button>
              </div>
            )}
            {children}
            <footer className="workspace-footer">
              <span>{tx("MUN.AI / A practice in perspective")}</span>
              <span>{tx("Educational simulation · Private account data")}</span>
            </footer>
          </main>
        </div>
      )}
    </AuthGate>
  );
}
