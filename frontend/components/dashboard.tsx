"use client";
import { useLocale } from "@/lib/i18n";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Plus,
  Search,
  CalendarDays,
  Clock3,
  Globe2,
  ChevronRight,
  BookOpen,
  Landmark,
  SlidersHorizontal,
} from "lucide-react";
import { Shell } from "./shell";
import { Nation, Label, Empty, Modal } from "./ui";
import { useDemo } from "@/lib/store";
import { countries, modes } from "@/lib/data";
import { CreateConference } from "./create-conference";
import { conferenceService, authError } from "@/lib/api";
import { activateConference } from "@/lib/conferences";
export function Dashboard() {
  const { tx, locale } = useLocale();
  const router = useRouter();

  const { state, update, notify } = useDemo(),
    [create, setCreate] = useState(false),
    [filter, setFilter] = useState("all"),
    [search, setSearch] = useState(""),
    [join, setJoin] = useState(false),
    [code, setCode] = useState(""),
    [joining, setJoining] = useState(false),
    [joinError, setJoinError] = useState("");
  const active =
      state.conferences.find((c) => c.status === "active") ??
      state.conferences[0],
    country = countries.find((c) => c.id === active.country)!;
  const featuredRecord = (
    active.id === state.activeConferenceId
      ? state.proceedings
      : state.sessions[active.id]?.proceedings
  )?.records.at(-1);
  useEffect(() => {
    const initialMode = new URLSearchParams(window.location.search).get("mode");
    if (initialMode && modes.some((m) => m.id === initialMode))
      setFilter(initialMode);
  }, []);
  const filtered = state.conferences.filter(
    (c) =>
      (filter === "all" || c.mode === filter) &&
      `${c.sample ? tx(c.title) : c.title} ${c.committee} ${tx(c.agenda)}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <Shell>
      <div className="page-topline">
        <span>{tx("YOUR DIPLOMATIC WORKSPACE")}</span>
        <span className="top-status">
          <span className="status-dot" />
          {tx("A space to practice perspective")}
        </span>
      </div>
      <div className="page-heading">
        <div>
          <h1>{tx("The world is waiting.")}</h1>
          <p>{tx("Return to the conversation. Or begin a new one.")}</p>
        </div>
        <div className="heading-actions">
          <button className="button" onClick={() => setJoin(true)}>
            {tx("Explore a session")}
            <ArrowUpRight size={14} />
          </button>
          <button className="button gold" onClick={() => setCreate(true)}>
            <Plus size={15} />
            {tx("New conference")}
          </button>
        </div>
      </div>
      <section className="dashboard-feature">
        <div className="feature-main">
          <div className="feature-overline">
            <span className="live-dot" />
            {tx("YOUR CURRENT SESSION ")}
            <span>
              {tx(
                active.status === "active"
                  ? "In progress"
                  : active.status === "completed"
                    ? "Completed"
                    : "Ready to explore",
              )}
            </span>
          </div>
          <h2>{active.sample ? tx(active.title) : active.title}</h2>
          <p>{tx(active.agenda)}</p>
          <div className="feature-meta">
            <span>
              <Landmark size={13} />
              {tx(active.committee)}
            </span>
            <span>
              <Clock3 size={13} />
              {tx(active.phase)}
            </span>
          </div>
          <Link className="button ivory" href={`/conference?id=${active.id}`}>
            {tx("Return to the chamber")}
            <ArrowRight size={16} />
          </Link>
        </div>
        <div className="feature-assignment">
          <Globe2 className="feature-globe" size={180} strokeWidth={0.4} />
          <Label>{tx("Your delegation")}</Label>
          <Nation id={country.id} color={country.color} size="large" />
          <h3>{country.name}</h3>
          <p>
            {tx(country.region)} /{" "}
            {tx(modes.find((m) => m.id === active.mode)?.label ?? "")}
          </p>
          <Link href={`/research?country=${country.id}`}>
            {tx("Review your position")}
            <ArrowUpRight size={14} />
          </Link>
        </div>
      </section>
      <div className="dashboard-layout">
        <section className="conference-directory">
          <div className="section-heading">
            <h2>{tx("Your conferences")}</h2>
            <span>
              {state.conferences.length.toString().padStart(2, "0")}{" "}
              {tx("sessions")}
            </span>
          </div>
          <div className="directory-controls">
            <div
              className="filter-tabs"
              aria-label={tx("Conference mode filter")}
            >
              {[
                { id: "all", label: "All sessions" },
                ...modes.map((m) => ({ id: m.id, label: m.label })),
              ].map((f) => (
                <button
                  key={f.id}
                  className={filter === f.id ? "active" : ""}
                  onClick={() => setFilter(f.id)}
                >
                  {tx(f.label)}
                </button>
              ))}
            </div>
            <label className="search-input">
              <Search size={14} />
              <input
                placeholder={tx("Find a conference")}
                aria-label={tx("Search conferences")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          </div>
          <div className="conference-list">
            {filtered.length ? (
              filtered.map((c) => (
                <Link
                  href={
                    c.mode === "research" ? "/lab" : `/conference?id=${c.id}`
                  }
                  key={c.id}
                  className="conference-row"
                >
                  <Nation
                    id={c.country}
                    color={
                      countries.find((country) => country.id === c.country)
                        ?.color
                    }
                    size="small"
                  />
                  <div>
                    <span className="conference-committee">
                      {tx(c.committee)}
                    </span>
                    <h3>{c.sample ? tx(c.title) : c.title}</h3>
                    <p>{tx(c.agenda)}</p>
                    <div className="conference-row-meta">
                      <span>
                        {tx(modes.find((m) => m.id === c.mode)?.label ?? "")}
                      </span>
                      <span className={`session-status ${c.status}`}>
                        <i />
                        {c.status === "active"
                          ? tx("In progress")
                          : c.status === "completed"
                            ? tx("Completed")
                            : tx("Ready to explore")}
                      </span>
                    </div>
                  </div>
                  <ArrowUpRight size={19} />
                </Link>
              ))
            ) : (
              <Empty title={tx("A new perspective awaits.")}>
                {tx(
                  "No conferences match this filter. Try another mode or create a session.",
                )}
              </Empty>
            )}
          </div>
        </section>
        <aside className="dashboard-aside">
          <section className="next-step">
            <Label>{tx("Your next move")}</Label>
            <h3>
              {tx("A stronger position")}
              <br />
              {tx("starts with context.")}
            </h3>
            <p>
              {tx(
                "Explore Kenya’s simulated priorities and find common ground before your next intervention.",
              )}
            </p>
            <Link className="text-link" href="/research?country=KEN">
              {tx("Open research notebook")}
              <ArrowRight size={15} />
            </Link>
            <div className="next-step-foot">
              <BookOpen size={14} />
              <span>{tx("Country notebook / 5 min read")}</span>
            </div>
          </section>
          <section className="recent-activity">
            <div className="section-heading">
              <h2>{tx("From the chamber")}</h2>
              <span>{tx("DEMO ACTIVITY")}</span>
            </div>
            {featuredRecord && (
              <div>
                <span className="timeline-dot" />
                <div>
                  <strong>{tx(featuredRecord.label)}</strong>
                  <p dir="auto">
                    {featuredRecord.label === "Meeting phase changed"
                      ? tx(featuredRecord.detail)
                      : featuredRecord.detail}
                  </p>
                  <span>
                    {new Date(featuredRecord.at).toLocaleDateString(locale)}
                  </span>
                </div>
              </div>
            )}
            {[...state.messages]
              .reverse()
              .slice(0, 3)
              .map((m) => (
                <div key={m.id}>
                  <span className="timeline-dot" />
                  <div>
                    <strong>
                      {countries.find((c) => c.id === m.country)?.name}
                    </strong>
                    <p>{m.text.slice(0, 90)}…</p>
                    <span>
                      {m.time} ·{" "}
                      {m.source === "rule-based"
                        ? tx("Simulated statement")
                        : tx("Local statement")}
                    </span>
                  </div>
                </div>
              ))}
            <Link
              href={`/conference?id=${active.id}&tab=activity`}
              className="text-button"
            >
              {tx("View meeting record")}
              <ArrowRight size={13} />
            </Link>
          </section>
        </aside>
      </div>
      <section className="dashboard-lab-invitation">
        <span className="lab-invitation-icon">
          <SlidersHorizontal size={23} strokeWidth={1} />
        </span>
        <div>
          <Label>{tx("A question worth exploring")}</Label>
          <h3>{tx("What changes when nations choose to cooperate?")}</h3>
          <p>
            {tx(
              "Adjust six agents’ diplomatic behavior and follow the effects in the simulation laboratory.",
            )}
          </p>
        </div>
        <Link className="button" href="/lab">
          {tx("Design an experiment")}
          <ArrowUpRight size={15} />
        </Link>
      </section>
      {create && <CreateConference onClose={() => setCreate(false)} />}
      {join && (
        <Modal
          title={tx("Find your next conversation.")}
          onClose={() => setJoin(false)}
        >
          <p>
            {tx(
              "Enter an invitation code from the conference organizer. Joining grants membership without exposing another user's private notes.",
            )}
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setJoinError("");
              setJoining(true);
              try {
                const conference = await conferenceService.join(code);
                update((s) =>
                  activateConference(
                    {
                      ...s,
                      conferences: [
                        conference,
                        ...s.conferences.filter((c) => c.id !== conference.id),
                      ],
                    },
                    conference.id,
                    tx,
                  ),
                );
                setJoin(false);
                router.push(`/conference?id=${conference.id}`);
              } catch (e) {
                setJoinError(authError(e));
                setJoining(false);
              }
            }}
          >
            <div className="field">
              <label htmlFor="join-code">{tx("Invitation code")}</label>
              <input
                id="join-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={tx("Enter invitation code")}
                minLength={8}
                maxLength={24}
              />
            </div>
            {joinError && (
              <p className="field-error" role="alert">
                {tx(joinError)}
              </p>
            )}
            <div className="modal-footer">
              <button className="button navy" type="submit" disabled={joining}>
                {tx("Join conference")}
                <ArrowRight size={15} />
              </button>
            </div>
          </form>
        </Modal>
      )}
    </Shell>
  );
}
