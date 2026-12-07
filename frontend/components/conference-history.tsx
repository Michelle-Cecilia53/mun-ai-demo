"use client";

import Link from "next/link";
import { ArrowUpRight, ChevronDown, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { conferenceEntry } from "@/lib/conference-flow";
import {
  readDemoConferences,
  type DemoConferenceRecord,
} from "@/lib/conference-history";
import { modes } from "@/lib/data";
import { useLocale } from "@/lib/i18n";
import { useDemo } from "@/lib/store";

export function ConferenceHistory() {
  const { tx, formatDate } = useLocale();
  const { status } = useAuth();
  const { ready, reload, state, syncError } = useDemo();
  const [records, setRecords] = useState<DemoConferenceRecord[]>([]);
  const [mode, setMode] = useState("all");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const load = () => setRecords(readDemoConferences());
    load();
    window.addEventListener("storage", load);
    return () => window.removeEventListener("storage", load);
  }, []);

  const personal = ready
    ? state.conferences.filter(
        ({ role, sample }) => role === "organizer" && !sample,
      )
    : [];
  const match = (entry: { mode: string; title: string; agenda: string }) =>
    (mode === "all" || mode === entry.mode) &&
    `${entry.title} ${entry.agenda}`
      .toLocaleLowerCase()
      .includes(query.trim().toLocaleLowerCase());
  const conferences = personal.filter(match);
  const demos = records.filter(match);
  const labelFor = (id: string) =>
    tx(modes.find((item) => item.id === id)?.label ?? id);
  const hasRecords = personal.length > 0 || records.length > 0;
  const hasResults = conferences.length > 0 || demos.length > 0;

  return (
    <main className="conference-history-page">
      <header className="history-heading">
        <h1>{tx("Conference history")}</h1>
        {status !== "authenticated" && status !== "loading" && (
          <Link className="button" href="/login?next=%2Fconference-history">
            {tx("Log in to view your conferences")}
            <ArrowUpRight size={16} />
          </Link>
        )}
      </header>
      {hasRecords && (
        <div className="history-filters">
          <select
            aria-label={tx("Conference mode filter")}
            value={mode}
            onChange={(event) => setMode(event.target.value)}
          >
            <option value="all">{tx("All modes")}</option>
            {modes.map(({ id, label }) => (
              <option key={id} value={id}>
                {tx(label)}
              </option>
            ))}
          </select>
          <label className="search-input">
            <Search size={16} aria-hidden="true" />
            <input
              aria-label={tx("Search conferences")}
              placeholder={tx("Find a conference")}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        </div>
      )}
      {syncError && status === "authenticated" && (
        <p className="history-sync" role="status">
          {tx("Could not load workspace")}{" "}
          <button className="text-button" onClick={() => void reload()}>
            {tx("Try again")}
          </button>
        </p>
      )}
      {conferences.length > 0 && (
        <section className="history-section">
          <h2>{tx("Conferences you created")}</h2>
          <ul className="history-list">
            {conferences.map((entry) => {
              const proceedings =
                entry.id === state.activeConferenceId
                  ? state.proceedings
                  : state.sessions[entry.id]?.proceedings;
              return (
                <li className="history-row" key={entry.id}>
                  <Link
                    href={conferenceEntry(entry, proceedings)}
                    className="history-row-summary"
                  >
                    <div>
                      <h3 dir="auto">{entry.title}</h3>
                      <p dir="auto">{tx(entry.agenda)}</p>
                    </div>
                    <span>{labelFor(entry.mode)}</span>
                    <span>
                      {tx(
                        entry.status === "completed"
                          ? "Completed"
                          : entry.status === "active"
                            ? "In progress"
                            : "Conference lobby",
                      )}
                    </span>
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {demos.length > 0 && (
        <section className="history-section">
          <h2>{tx("Demos completed on this device")}</h2>
          <ul className="history-list">
            {demos.map((entry) => (
              <li className="history-row" key={entry.id}>
                <details>
                  <summary className="history-row-summary">
                    <div>
                      <h3 dir="auto">{entry.title}</h3>
                      <p>
                        {formatDate(new Date(entry.finishedAt), {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>
                    </div>
                    <span>{labelFor(entry.mode)}</span>
                    <span>
                      {tx(
                        entry.adopted
                          ? "Resolution adopted"
                          : "Resolution withdrawn",
                      )}
                    </span>
                    <ChevronDown size={18} aria-hidden="true" />
                  </summary>
                  <div className="history-record">
                    <p dir="auto">{entry.agenda}</p>
                    {entry.models?.length ? (
                      <p>
                        {tx("Selected models")}{" "}
                        {entry.models.map((model) => tx(model)).join(" / ")}
                      </p>
                    ) : null}
                    <p>
                      {tx("In favor")} {entry.counts.favor} · {tx("Against")}{" "}
                      {entry.counts.against} · {tx("Abstain")}{" "}
                      {entry.counts.abstain}
                    </p>
                    <h4>{tx("Draft resolution")}</h4>
                    <p className="history-draft" dir="auto">
                      {entry.draft}
                    </p>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!hasResults && (
        <section className="history-empty">
          <h2>
            {tx(
              hasRecords
                ? "No conferences match your search"
                : status === "authenticated" && !ready && !syncError
                  ? "Loading your private workspace…"
                  : "No conference records yet",
            )}
          </h2>
          {!hasRecords && (
            <>
              <p>
                {tx(
                  "Complete a demo meeting to view its draft and voting result here.",
                )}
              </p>
              <Link className="button navy" href="/conference-preview">
                {tx("Try the interactive chamber")}
                <ArrowUpRight size={16} />
              </Link>
            </>
          )}
        </section>
      )}
    </main>
  );
}
