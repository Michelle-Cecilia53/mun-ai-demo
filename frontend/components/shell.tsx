"use client";
import type { ReactNode } from "react";
import { AuthGate } from "@/lib/auth";
import { useDemo } from "@/lib/store";
import { useLocale } from "@/lib/i18n";
export function Shell({ children }: { children: ReactNode }) {
  const { ready, syncError, retrySave, reload } = useDemo();
  const { tx } = useLocale();
  return (
    <AuthGate>
      {!ready ? (
        <div className="loading-state">
          {syncError ? (
            <>
              <h2>{tx("Could not load workspace")}</h2>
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
        <div className="app-layout">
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
              <span>{tx("Educational simulation · Private account data")}</span>
            </footer>
          </main>
        </div>
      )}
    </AuthGate>
  );
}
