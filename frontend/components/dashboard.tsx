"use client";
import { useLocale } from "@/lib/i18n";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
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
import { api, conferenceService, authError } from "@/lib/api";
import { activateConference } from "@/lib/conferences";
import { conferenceEntry } from "@/lib/conference-flow";
export function Dashboard() {
  const { tx, locale } = useLocale();
  const router = useRouter();
  const [matching, setMatching] = useState(false);
  const params = useSearchParams();
  const createdHistory = params.get("history") === "created";
  const mode = params.get("mode");
  const selectedMode = modes.find(({ id }) => id === mode);
  const filter = selectedMode?.id ?? "all";
  const action =
    filter === "human" && !createdHistory ? params.get("action") : null;
  const matchDialog = action === "match";

  const { state, update, notify } = useDemo(),
    [create, setCreate] = useState(false),
    [search, setSearch] = useState(""),
    [join, setJoin] = useState(false),
    [code, setCode] = useState(""),
    [joining, setJoining] = useState(false),
    [joinError, setJoinError] = useState("");
  const [matchError, setMatchError] = useState("");
  function closeAction() {
    const next = new URLSearchParams(params.toString());
    next.delete("action");
    router.replace(`/dashboard?${next}`, { scroll: false });
  }
  const active =
      state.conferences.find(
        (c) => c.mode === filter && c.status === "active",
      ) ??
      state.conferences.find((c) => c.mode === filter) ??
      state.conferences.find((c) => c.status === "active") ??
      state.conferences[0],
    country = countries.find((c) => c.id === active.country)!;
  const featuredRecord = (
    active.id === state.activeConferenceId
      ? state.proceedings
      : state.sessions[active.id]?.proceedings
  )?.records.at(-1);
  const proceedingsFor = (id: string) =>
    id === state.activeConferenceId
      ? state.proceedings
      : state.sessions[id]?.proceedings;
  const featuredPath = conferenceEntry(active, proceedingsFor(active.id));
  const showFeatured =
    !createdHistory && (!selectedMode || active.mode === selectedMode.id);
  const featuredMessages =
    active.id === state.activeConferenceId
      ? state.messages
      : (state.sessions[active.id]?.messages ?? []);
  const filtered = state.conferences.filter(
    (c) =>
      (!createdHistory || (c.role === "organizer" && !c.sample)) &&
      (filter === "all" || c.mode === filter) &&
      `${c.sample ? tx(c.title) : c.title} ${c.committee} ${tx(c.agenda)}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  async function quickMatch() {
    if (matching) return;
    setMatching(true);
    setMatchError("");
    try {
      const { id } = await api<{ id: string }>("/match", {
        method: "POST",
        body: "{}",
      });
      router.push(`/conference?id=${encodeURIComponent(id)}&tab=meeting`);
    } catch (error) {
      if (matchDialog) setMatchError(authError(error));
      else notify(tx(authError(error)));
      setMatching(false);
    }
  }
  return (
    <Shell>
      <div className="page-heading">
        <div>
          <h1>
            {tx(
              createdHistory
                ? "Conference history"
                : (selectedMode?.label ?? "My conferences"),
            )}
          </h1>
        </div>
        <div className="heading-actions">
          {filter === "human" &&
            !createdHistory &&
            process.env.NEXT_PUBLIC_STATIC_DEMO !== "1" && (
              <button
                className="button navy"
                disabled={matching}
                onClick={() => void quickMatch()}
              >
                {tx(matching ? "Finding a match…" : "Quick match")}
              </button>
            )}
          {filter !== "all" && !createdHistory && (
            <Link
              className="button"
              href={`/conference-preview?mode=${filter}`}
            >
              {tx("Try the interactive chamber")}
            </Link>
          )}
          <button className="button" onClick={() => setJoin(true)}>
            {tx("Join conference")}
            <ArrowUpRight size={14} />
          </button>
          <button className="button gold" onClick={() => setCreate(true)}>
            <Plus size={15} />
            {tx("New conference")}
          </button>
        </div>
      </div>
      {showFeatured && (
        <section className="dashboard-feature">
          <div className="feature-main">
            <div className="feature-overline">
              <span className="live-dot" />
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
            <Link className="button ivory" href={featuredPath}>
              {tx(
                featuredPath.endsWith("tab=report")
                  ? "Final report"
                  : active.phase === "Closed"
                    ? "Resolution exercise"
                    : featuredPath.endsWith("tab=prepare")
                      ? "Conference lobby"
                      : "Return to the chamber",
              )}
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
      )}
      <div
        className={
          createdHistory
            ? "dashboard-layout dashboard-history"
            : "dashboard-layout"
        }
      >
        <section className="conference-directory">
          <div className="section-heading">
            <h2>
              {tx(
                createdHistory ? "Conferences you created" : "Your conferences",
              )}
            </h2>
            <span>
              {filtered.length.toString().padStart(2, "0")} {tx("sessions")}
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
                  aria-pressed={filter === f.id}
                  onClick={() => {
                    const next = new URLSearchParams(params.toString());
                    if (f.id === "all") next.delete("mode");
                    else next.set("mode", f.id);
                    router.push(
                      next.size ? `/dashboard?${next}` : "/dashboard",
                      { scroll: false },
                    );
                  }}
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
                  href={conferenceEntry(c, proceedingsFor(c.id))}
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
              <Empty
                title={tx(
                  createdHistory
                    ? "No created conferences found"
                    : "A new perspective awaits.",
                )}
              >
                {tx(
                  "No conferences match this filter. Try another mode or create a session.",
                )}
              </Empty>
            )}
          </div>
        </section>
        {!createdHistory && (
          <aside className="dashboard-aside">
            <section className="next-step">
              <h3>{tx("Research")}</h3>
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
            {showFeatured && (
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
                {[...featuredMessages]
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
            )}
          </aside>
        )}
      </div>
      {!createdHistory && (
        <section className="dashboard-lab-invitation">
          <span className="lab-invitation-icon">
            <SlidersHorizontal size={23} strokeWidth={1} />
          </span>
          <div>
            <h3>{tx("Simulation lab")}</h3>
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
      )}
      {matchDialog && (
        <Modal
          title={tx("Quick match")}
          onClose={() => {
            setMatchError("");
            closeAction();
          }}
        >
          <p>
            {tx(
              process.env.NEXT_PUBLIC_STATIC_DEMO === "1"
                ? "Online matching requires the connected meeting server."
                : "Find another player for a two-delegate meeting.",
            )}
          </p>
          {matchError && (
            <p className="field-error" role="alert">
              {tx(matchError)}
            </p>
          )}
          <div className="modal-footer">
            <button
              className="button navy"
              disabled={matching || process.env.NEXT_PUBLIC_STATIC_DEMO === "1"}
              onClick={() => void quickMatch()}
            >
              {tx(matching ? "Finding a match…" : "Start matching")}
            </button>
          </div>
        </Modal>
      )}
      {(create || action === "create") && (
        <CreateConference
          initialMode={modes.find((mode) => mode.id === filter)?.id}
          onClose={() => {
            setCreate(false);
            if (action === "create") closeAction();
          }}
        />
      )}
      {(join || action === "join") && (
        <Modal
          title={tx("Join by invitation code")}
          onClose={() => {
            setJoin(false);
            setJoinError("");
            if (action === "join") closeAction();
          }}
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
                setJoining(false);
                router.push(conferenceEntry(conference));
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
