"use client";
import { useLocale } from "@/lib/i18n";
import { useEffect, useState } from "react";
import {
  AudioLines,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  FileText,
  Hand,
  Pause,
  Play,
  Send,
  Settings2,
  ShieldCheck,
  Users,
  X,
  Zap,
  Download,
  Plus,
} from "lucide-react";
import { Shell } from "./shell";
import { Modal, Nation, Label } from "./ui";
import { useDemo } from "@/lib/store";
import { countries, modes, phases } from "@/lib/data";
import { downloadFile } from "@/lib/repository";
import { voteResult } from "@/lib/simulation";
import type { Mode, Phase } from "@/lib/types";
import { activateConference } from "@/lib/conferences";
import { conferenceService, authError } from "@/lib/api";
import Link from "next/link";
import { ConferenceFlow, ConferenceProgress } from "./conference-flow";
import { GuidedMeeting } from "./guided-meeting";
import { PeaceDove } from "./peace-dove";
import {
  canPrepareAgents,
  conferencePath,
  type ConferenceStep,
} from "@/lib/conference-flow";
import { ConferenceAccess } from "./conference-access";
import { MeetingStage, remainingSeconds } from "./meeting-stage";
import { defaultAvatar, delegatePortrait } from "@/lib/avatar";
import type { Message } from "@/lib/types";
import { AvatarPortrait } from "./avatar-portrait";
import { DelegateAction, type DelegateGesture } from "./delegate-action";
import type { Locale } from "@/lib/locales";
import { MeetingAmendments } from "./meeting-amendments";
import {
  addRecord,
  applyMotion,
  canSpeak,
  closeBallot,
  grantFloor,
  saveRevision,
  type MeetingMotion,
  type MeetingRecord,
} from "@/lib/meeting";
const strategies = {
  Cooperative: {
    title: "Build a bridge, not a dividing line.",
    body: "Several delegates share an interest in practical implementation. Connect transparency with local access to finance.",
    points:
      "We acknowledge the different capacities represented in this chamber. Could we pair transparent reporting with direct access for locally led adaptation projects?",
    risk: "A broad compromise may dilute the original funding commitment.",
  },
  Defensive: {
    title: "Protect the principle. Keep the door open.",
    body: "Clarify the intent of your proposal before addressing objections. Invite specific safeguards instead of accepting a blanket rejection.",
    points:
      "Our proposal preserves national implementation choices. We welcome safeguards that improve accountability without restricting access to adaptation finance.",
    risk: "An overly cautious position may slow coalition building.",
  },
  Assertive: {
    title: "Ask the question that moves the room.",
    body: "Focus attention on the gap between a statement of support and a concrete implementation commitment.",
    points:
      "We welcome the commitment to resilience. Which reporting mechanism and funding timeline can the delegation support in the operative clauses?",
    risk: "Direct questioning can make a hesitant partner less willing to cooperate.",
  },
};
const conferenceTabs = [
  "Debate chamber",
  "Resolutions",
  "Negotiations",
  "Activity",
] as const;
type ConferenceTab = (typeof conferenceTabs)[number];

const phaseAction: Record<Exclude<Phase, "Closed">, string> = {
  Opening: "Open formal debate",
  "Moderated debate": "Open caucus",
  Caucus: "Start drafting",
  Drafting: "Open voting",
  Voting: "Close meeting",
};

export function ConferenceRoom({
  initialTab = "Debate chamber",
  conferenceId,
  flowStep = "meeting",
}: {
  initialTab?: "Debate chamber" | "Activity";
  conferenceId?: string;
  flowStep?: ConferenceStep;
}) {
  const { tx, locale, wordCount } = useLocale();

  const { state, update, notify, ready } = useDemo();
  const [tab, setTab] = useState<ConferenceTab>(initialTab),
    [strategy, setStrategy] = useState<keyof typeof strategies>("Cooperative"),
    [text, setText] = useState(""),
    [controls, setControls] = useState(false),
    [mode, setMode] = useState<Mode>("practice"),
    [country, setCountry] = useState("FRA"),
    [draft, setDraft] = useState(state.document),
    [baseVersion, setBaseVersion] = useState(state.documentVersion),
    [offer, setOffer] = useState(false),
    [offerText, setOfferText] = useState(""),
    [offerTo, setOfferTo] = useState("KEN"),
    [crisisOpen, setCrisisOpen] = useState(false),
    [selected, setSelected] = useState<string | null>(null),
    [replyTo, setReplyTo] = useState<string | null>(null),
    [intent, setIntent] = useState<Message["intervention"]>(),
    [evidence, setEvidence] = useState(""),
    [composing, setComposing] = useState(false),
    [spotlight, setSpotlight] = useState<string | null>(null),
    [playing, setPlaying] = useState(false),
    [draftLanguage, setDraftLanguage] = useState<Locale>(),
    [action, setAction] = useState<{ gesture: DelegateGesture; tick: number }>({
      gesture: "ready",
      tick: 0,
    }),
    [motionTopic, setMotionTopic] = useState(""),
    [revisionView, setRevisionView] = useState<number | null>(null),
    [access, setAccess] = useState(false),
    [phaseBusy, setPhaseBusy] = useState(false),
    [accessError, setAccessError] = useState(""),
    [checkedId, setCheckedId] = useState("");
  const conf =
    state.conferences.find((c) => c.id === state.activeConferenceId) ??
    state.conferences[0];
  const myCountry = countries.find((c) => c.id === country) ?? countries[0];
  const canManage = conf.role === "organizer" || conf.role === "chair";
  const {
    speaker: floor,
    deadline,
    motion,
    ballot,
    records,
    revisions,
    sponsors,
    signatories,
  } = state.proceedings;
  const speaker = canSpeak(state.phase)
    ? countries.find((c) => c.id === floor)
    : undefined;
  const inspected = countries.find((c) => c.id === selected);
  const lastSpeech =
    speaker &&
    state.messages.findLast((message) => message.country === speaker.id);
  const featured =
    state.messages.find((message) => message.id === spotlight) ??
    (speaker ? lastSpeech : state.messages.at(-1));
  const reviewing = Boolean(spotlight || (!speaker && featured));
  const displayedSpeaker =
    reviewing && featured
      ? countries.find((entry) => entry.id === featured.country)
      : speaker;
  const featuredIndex = state.messages.findIndex(
    (entry) => entry.id === featured?.id,
  );
  const featuredReply = state.messages.find(
    (entry) => entry.id === featured?.replyTo,
  );
  const canIntervene = canSpeak(state.phase) || state.phase === "Caucus";
  const advice = strategies[strategy];
  const result = voteResult(
    ballot?.votes ?? state.votes,
    ballot?.eligible.length,
  );
  const isVoting = state.phase === "Voting" && !ballot;
  const isMotionPhase = state.phase === "Moderated debate";
  const nextPhase = phases[phases.indexOf(state.phase) + 1];
  const nextAction = state.phase === "Closed" ? null : phaseAction[state.phase];
  const queuedIds = new Set(state.queue);
  const seats = [
    ...new Set([
      ...(speaker ? [speaker.id] : []),
      ...state.queue,
      ...countries.map(({ id }) => id),
    ]),
  ].flatMap((id) => countries.filter((entry) => entry.id === id));
  const phaseHint =
    state.phase === "Closed"
      ? "The meeting is closed. Use the final ballot to start the resolution exercise."
      : state.phase === "Voting"
        ? ballot
          ? "The ballot is final. The chair can close the meeting."
          : "Cast your vote in Resolutions. The chair must finalize the ballot before closing the meeting."
        : state.phase === "Drafting"
          ? "Edit and save the draft in Resolutions. The chair opens voting when the text is ready."
          : state.phase === "Caucus"
            ? "Use Negotiations to discuss terms. The chair starts drafting when talks end."
            : state.phase === "Moderated debate"
              ? "Request the floor to speak. The chair can open caucus after debate or approve a caucus motion."
              : "Request the floor for an opening statement. The chair opens formal debate after the opening statements.";
  const expectedId = conferenceId ?? state.activeConferenceId;
  const visibleStep =
    flowStep === "meeting" &&
    initialTab !== "Activity" &&
    canPrepareAgents(conf, state.proceedings)
      ? "agents"
      : flowStep;
  const editable = ["Drafting", "Caucus", "Moderated debate"].includes(
    state.phase,
  );
  useEffect(() => {
    if (!playing) return;
    const next = state.messages[featuredIndex + 1];
    const pace = Math.min(
      18000,
      Math.max(4200, (featured?.text.length ?? 0) * 58),
    );
    const timeout = window.setTimeout(() => {
      if (next) setSpotlight(next.id);
      else setPlaying(false);
    }, pace);
    return () => window.clearTimeout(timeout);
  }, [playing, state.messages, featuredIndex, featured?.text.length]);

  useEffect(() => {
    if (composing) document.getElementById("statement")?.focus();
  }, [composing, replyTo]);

  function reactWith(gesture: DelegateGesture) {
    setAction((previous) => ({ gesture, tick: previous.tick + 1 }));
  }

  function showRecord(id: string | null) {
    setPlaying(false);
    setSpotlight(id);
  }
  function prepareReply(message: Message, nextIntent: Message["intervention"]) {
    showRecord(message.id);
    setReplyTo(message.id);
    setIntent(nextIntent);
    setDraftLanguage(undefined);
    reactWith("discussion");
    setEvidence("");
    setComposing(true);
  }
  useEffect(() => {
    if (!ready) return;
    let ignore = false;
    setAccessError("");
    conferenceService
      .get(expectedId)
      .then((c) => {
        if (ignore) return;
        update((s) =>
          s.activeConferenceId === c.id &&
          JSON.stringify(s.conferences.find((item) => item.id === c.id)) ===
            JSON.stringify(c)
            ? s
            : activateConference(
                {
                  ...s,
                  conferences: s.conferences.some((x) => x.id === c.id)
                    ? s.conferences.map((x) => (x.id === c.id ? c : x))
                    : [...s.conferences, c],
                },
                c.id,
                tx,
              ),
        );
        setCheckedId(c.id);
      })
      .catch((e) => {
        if (!ignore) setAccessError(authError(e));
      });
    return () => {
      ignore = true;
    };
  }, [expectedId, update, ready]);
  useEffect(() => {
    setMode(conf.mode);
    setCountry(conf.country);
  }, [conf.id, conf.mode, conf.country]);
  useEffect(() => {
    setDraft(state.document);
    setBaseVersion(state.documentVersion);
  }, [state.document, state.documentVersion]);
  function makeRecord(
    type: MeetingRecord["type"],
    label: string,
    detail?: string,
  ): MeetingRecord {
    return {
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      type,
      label,
      detail: detail ?? "",
    };
  }

  function toggleTimer() {
    const now = Date.now();
    update((s) => {
      if (!s.proceedings.speaker || !canSpeak(s.phase)) return s;
      const seconds = remainingSeconds(s.proceedings.deadline, s.seconds);
      if (!seconds) return s;
      return {
        ...s,
        paused: !s.paused,
        seconds,
        proceedings: {
          ...s.proceedings,
          deadline: s.paused ? now + seconds * 1000 : null,
        },
      };
    });
  }
  function requestFloor() {
    if (!["Moderated debate", "Opening"].includes(state.phase)) {
      notify(
        tx("The floor opens during opening statements and moderated debate."),
      );
      return;
    }
    if (state.queue.includes(country) || floor === country) {
      notify(tx("Your delegation is already in the speaking queue."));
      return;
    }
    const record = makeRecord("Floor", "Speaking slot requested", country);
    update((s) =>
      !canSpeak(s.phase) ||
      s.queue.includes(country) ||
      s.proceedings.speaker === country
        ? s
        : addRecord({ ...s, queue: [...s.queue, country] }, record),
    );
    reactWith("hand");
    notify(tx("{{v0}} added to the speaking queue.", { v0: myCountry.name }));
  }
  function sendStatement() {
    if (!text.trim()) return;
    if (!["Moderated debate", "Opening", "Caucus"].includes(state.phase)) {
      notify(tx("Statements are unavailable in this meeting phase."));
      return;
    }
    const now = new Date().toLocaleTimeString(locale, {
      hour: "2-digit",
      minute: "2-digit",
    });
    const id = crypto.randomUUID();
    update((s) => ({
      ...s,
      messages: [
        ...s.messages,
        {
          id,
          country,
          text: text.trim(),
          time: now,
          source: "delegate",
          ...(replyTo ? { replyTo } : {}),
          ...(draftLanguage ? { language: draftLanguage } : {}),
          ...(replyTo && intent ? { intervention: intent } : {}),
          ...(replyTo && evidence.trim() ? { evidence: evidence.trim() } : {}),
        },
      ],
    }));
    setText("");
    setDraftLanguage(undefined);
    reactWith("speech");
    setReplyTo(null);
    setIntent(undefined);
    setEvidence("");
    setComposing(false);
    showRecord(floor === country ? null : id);
    notify(tx("Your statement was added to the local debate."));
  }
  function nextSpeaker() {
    if (!state.queue.length) {
      notify(tx("No delegates are waiting for the floor."));
      return;
    }
    showRecord(null);
    const record = makeRecord("Floor", "Floor granted");
    update((s) =>
      s.activeConferenceId === conf.id && !s.proceedings.speaker
        ? grantFloor(s, record)
        : s,
    );
    notify(tx("The next delegation has the floor."));
  }
  function releaseFloor() {
    showRecord(null);
    const record = makeRecord("Floor", "Floor released", floor ?? "");
    update((s) =>
      s.activeConferenceId === conf.id &&
      s.proceedings.speaker === floor &&
      floor
        ? addRecord(
            {
              ...s,
              paused: true,
              seconds: 90,
              proceedings: { ...s.proceedings, speaker: null, deadline: null },
            },
            record,
          )
        : s,
    );
  }
  function delegateResponse() {
    if (mode === "human") {
      notify(
        tx(
          "Human-led mode: the advisor suggests ideas; it does not speak for delegates.",
        ),
      );
      return;
    }
    if (!["Moderated debate", "Caucus", "Opening"].includes(state.phase)) {
      notify(tx("Delegate statements are not allowed in this phase."));
      return;
    }
    const agents = (state.proceedings.agentSetup ?? state.agents).filter(
      (agent) => mode === "research" || agent.id !== country,
    );
    const a = agents[(state.messages.length + 2) % agents.length];
    const latest = state.messages.at(-1);
    const reply = tx(
      "Regarding {{previous}}’s statement, {{country}} {{position}} {{context}}",
      {
        previous: latest?.country ?? tx("the previous delegation"),
        country: a.name,
        position: tx(
          a.cooperation > 70
            ? "supports a joint framework with accessible finance"
            : "requests clear implementation safeguards",
        ),
        context: state.crisis
          ? tx("The current crisis makes a practical response urgent.")
          : tx(a.priority),
      },
    );
    const id = crypto.randomUUID();
    update((s) => ({
      ...s,
      messages: [
        ...s.messages,
        {
          id,
          country: a.id,
          text: reply,
          time: new Date().toLocaleTimeString(locale, {
            hour: "2-digit",
            minute: "2-digit",
          }),
          source: "rule-based",
          ...(latest ? { replyTo: latest.id } : {}),
        },
      ],
    }));
    showRecord(id);
    notify(tx("A rule-based delegate responded to the current meeting."));
  }
  function saveDocument() {
    if (baseVersion !== state.documentVersion) {
      notify(tx("A newer revision exists. Reload the draft before saving."));
      return;
    }
    const record = makeRecord("Document", "Draft revision saved");
    update((s) => saveRevision(s, baseVersion, draft, record));
    reactWith("draft");
    notify(
      tx("Draft saved as revision {{v0}}.", { v0: state.documentVersion + 1 }),
    );
  }
  async function configure(nextMode: Mode, nextCountry: string) {
    if (!canManage || phaseBusy) return;
    setPhaseBusy(true);
    try {
      const saved = await conferenceService.configure(
        conf.id,
        nextMode,
        nextCountry,
      );
      update((s) => ({
        ...s,
        conferences: s.conferences.map((c) => (c.id === saved.id ? saved : c)),
      }));
    } catch (e) {
      notify(tx(authError(e)));
    } finally {
      setPhaseBusy(false);
    }
  }
  async function changePhase(p: Phase, approvedMotion?: MeetingMotion) {
    if (!canManage || phaseBusy) return;
    const current = phases.indexOf(state.phase),
      next = phases.indexOf(p);
    if (next !== current + 1) {
      notify(
        tx("Advance one phase at a time to preserve the meeting sequence."),
      );
      return;
    }
    if (p === "Voting" && !state.document.trim()) {
      notify(tx("Save a resolution before opening voting."));
      return;
    }
    if (p === "Closed" && !ballot) {
      notify(tx("Close the private ballot before closing the meeting."));
      return;
    }
    setPhaseBusy(true);
    try {
      const changed = await conferenceService.phase(conf.id, p);
      const phaseRecord = makeRecord("Procedure", "Meeting phase changed", p);
      const motionRecord =
        approvedMotion &&
        makeRecord("Motion", "Caucus motion approved", approvedMotion.topic);
      update((s) => {
        const updated = {
          ...s,
          conferences: s.conferences.map((c) =>
            c.id === conf.id ? changed : c,
          ),
        };
        if (s.activeConferenceId !== conf.id) return updated;
        const next =
          approvedMotion && motionRecord
            ? applyMotion(updated, approvedMotion, motionRecord)
            : updated;
        return addRecord(
          {
            ...next,
            phase: p,
            paused: true,
            queue: [],
            seconds: 90,
            proceedings: { ...next.proceedings, speaker: null, deadline: null },
          },
          phaseRecord,
        );
      });
      if (approvedMotion) {
        setTab("Negotiations");
        reactWith("discussion");
      } else if (p === "Caucus") setTab("Negotiations");
      else if (p === "Drafting" || p === "Voting") setTab("Resolutions");
      else if (p === "Closed") setTab("Activity");
      notify(tx("Meeting advanced to {{v0}}.", { v0: tx(p) }));
    } catch (e) {
      notify(tx(authError(e)));
    } finally {
      setPhaseBusy(false);
    }
  }
  function handleMotion(status: MeetingMotion["status"]) {
    if (!isMotionPhase || phaseBusy) return;
    if (status === "Proposed") {
      if (!motionTopic.trim()) return;
      const next = {
        id: crypto.randomUUID(),
        proposer: country,
        topic: motionTopic.trim(),
        status,
      };
      const record = makeRecord("Motion", "Caucus motion proposed", next.topic);
      update((s) => applyMotion(s, next, record));
      setMotionTopic("");
      notify(tx("Caucus motion proposed locally."));
    } else if (motion) {
      const next = { ...motion, status };
      if (status === "Approved") {
        void changePhase("Caucus", next);
        return;
      }
      if (status === "Declined" && !canManage) return;
      const record = makeRecord(
        "Motion",
        status === "Seconded"
          ? "Caucus motion seconded"
          : "Caucus motion declined",
        next.topic,
      );
      update((s) => applyMotion(s, next, record));
      notify(tx(record.label));
    }
  }
  return (
    <Shell>
      {accessError ? (
        <div className="empty" role="alert">
          <h2>{tx("Conference unavailable")}</h2>
          <p>{tx(accessError)}</p>
          <a className="button navy" href="/dashboard">
            {tx("My conferences")}
          </a>
        </div>
      ) : checkedId !== expectedId || conf.id !== expectedId ? (
        <p className="note" role="status">
          {tx("Loading conference…")}
        </p>
      ) : shouldUseUnifiedRoom(conf, visibleStep) ? (
        <GuidedMeeting
          key={conf.id}
          conference={conf}
          preview={!conf.guided}
          localWorkspace={!conf.guided}
          previewSetup={{
            firstCountry: conf.country,
            secondCountry: conf.country === "KEN" ? "FRA" : "KEN",
            firstModel: "rules",
            secondModel: "rules",
          }}
        />
      ) : visibleStep !== "meeting" ? (
        <ConferenceFlow
          key={conf.id + visibleStep}
          conference={conf}
          step={visibleStep}
        />
      ) : (
        <>
          <ConferenceProgress step="meeting" mode={conf.mode} />
          <div className="page-topline">
            <span>
              {tx(conf.committee)} <span className="topline-slash">/</span>{" "}
              {tx(
                conf.status === "completed"
                  ? "Completed"
                  : conf.status === "active"
                    ? "In progress"
                    : "Ready to explore",
              )}
            </span>
            <span className="top-status">
              <span className="status-dot" />
              {tx("6 simulated delegations")}
              <span className="topline-slash">/</span>
              {tx("Local workspace")}
            </span>
          </div>
          <div className="page-heading">
            <div>
              <h1>{conf.sample ? tx(conf.title) : conf.title}</h1>
              <p>{tx(conf.agenda)}</p>
            </div>
            <div className="heading-actions">
              {state.phase === "Closed" && state.proceedings.ballot && (
                <Link
                  className="button navy"
                  href={conferencePath(conf.id, "rehearsal")}
                >
                  {tx("Resolution exercise")}
                  <ArrowRight size={15} />
                </Link>
              )}
              {canManage && (
                <button
                  className="icon-button"
                  onClick={() => setAccess(true)}
                  aria-label={tx("Conference invitations and roles")}
                >
                  <Users size={16} />
                </button>
              )}
              <button
                className="button gold"
                onClick={() => setControls(true)}
                disabled={!canManage}
              >
                <Settings2 size={15} />
                {tx("Session controls")}
              </button>
            </div>
          </div>
          {state.crisis && (
            <div className="crisis-banner">
              <Zap size={17} />
              <div>
                <strong>{state.crisis}</strong>
                <span>
                  {tx("Simulated crisis · Explore a coordinated response.")}
                </span>
              </div>
              <button
                className="text-button"
                onClick={() => setCrisisOpen(true)}
              >
                {tx("View briefing")}
                <ArrowRight size={14} />
              </button>
              <button
                className="icon-button"
                aria-label={tx("Dismiss crisis banner")}
                onClick={() => update((s) => ({ ...s, crisis: null }))}
              >
                <X size={16} />
              </button>
            </div>
          )}
          <section className="meeting-next" aria-label={tx("Meeting phase")}>
            <div>
              <p className="meeting-phase-status" role="status">
                <strong>{tx(state.phase)}</strong>
                {nextPhase && (
                  <>
                    <ArrowRight size={14} aria-hidden="true" />{" "}
                    <span>
                      {tx("Next")}: {tx(nextPhase)}
                    </span>
                  </>
                )}
              </p>
              <p>{tx(phaseHint)}</p>
              {!canManage && nextPhase && (
                <p className="note">{tx("The chair advances the meeting.")}</p>
              )}
            </div>
            <div className="meeting-next-actions">
              {state.phase === "Caucus" && tab !== "Negotiations" && (
                <button
                  className="button small"
                  onClick={() => setTab("Negotiations")}
                >
                  {tx("Negotiations")}
                </button>
              )}
              {(state.phase === "Drafting" ||
                (state.phase === "Voting" && !ballot)) &&
                tab !== "Resolutions" && (
                  <button
                    className="button small"
                    onClick={() => setTab("Resolutions")}
                  >
                    {tx("Resolutions")}
                  </button>
                )}
              {canManage && nextPhase && nextAction && (
                <button
                  className="button navy small"
                  onClick={() => void changePhase(nextPhase)}
                  disabled={
                    phaseBusy ||
                    !!speaker ||
                    (state.phase === "Drafting" && !state.document.trim()) ||
                    (state.phase === "Voting" && !ballot)
                  }
                >
                  {tx(nextAction)}
                  <ArrowRight size={15} />
                </button>
              )}
            </div>
          </section>
          <section
            className="delegate-roster meeting-seats"
            aria-label={tx("Speaking queue")}
          >
            <div className="section-heading">
              <h2>{tx("Speaking queue")}</h2>
              <Users size={14} />
            </div>
            <p className="meeting-queue-status" role="status">
              {!canSpeak(state.phase)
                ? tx("The speaking queue is closed in this phase.")
                : speaker
                  ? tx(
                      "{{country}} has the floor. End this turn before calling the next delegate.",
                      { country: tx(speaker.name) },
                    )
                  : state.queue.length
                    ? tx("The next delegate is ready to speak.")
                    : tx("The floor is open. Request a speaking slot.")}
            </p>
            <div className="delegate-list">
              {seats.map((c) => {
                const position = state.queue.indexOf(c.id);
                return (
                  <button
                    className={`delegate ${selected === c.id ? "selected" : ""} ${floor === c.id ? "at-floor" : ""}`}
                    aria-pressed={selected === c.id}
                    aria-current={speaker?.id === c.id ? "step" : undefined}
                    key={c.id}
                    onClick={() => setSelected(c.id)}
                  >
                    {c.id === country && state.avatar && (
                      <span className="roster-avatar">
                        <AvatarPortrait avatar={state.avatar} />
                      </span>
                    )}
                    <Nation id={c.id} color={c.color} />
                    <span>
                      <strong>{tx(c.name)}</strong>
                      <small>
                        {c.id === floor
                          ? tx("Has the floor")
                          : queuedIds.has(c.id)
                            ? position === 0
                              ? tx("Next")
                              : tx("Queue position {{position}}", {
                                  position: position + 1,
                                })
                            : c.id === country
                              ? tx("Your delegation")
                              : tx("Simulated delegate")}
                      </small>
                    </span>
                    {c.id === floor && (
                      <AudioLines size={15} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
            {canSpeak(state.phase) && (
              <div className="meeting-seats-actions">
                <button
                  className="button navy"
                  onClick={requestFloor}
                  disabled={
                    !canSpeak(state.phase) ||
                    state.queue.includes(country) ||
                    floor === country
                  }
                >
                  <Hand size={15} />
                  {tx("Request the floor")}
                </button>

                {speaker && (
                  <button className="button small" onClick={releaseFloor}>
                    {tx("Release the floor")}
                  </button>
                )}
                {!speaker && state.queue.length > 0 && (
                  <button className="button navy small" onClick={nextSpeaker}>
                    {tx("Invite next delegate")}
                    <ChevronRight size={14} />
                  </button>
                )}
              </div>
            )}
            {inspected && (
              <div
                className={`roster-foot ${inspected ? "roster-detail-open" : ""}`}
              >
                <ShieldCheck size={16} />
                <div>
                  <strong>
                    {inspected?.name ?? tx("Illustrative positions.")}
                  </strong>
                  <p>
                    {tx(
                      inspected?.priority ??
                        "Select a delegation to review its position.",
                    )}
                  </p>
                </div>
              </div>
            )}
          </section>
          <div className="conference-console">
            <div className="chamber-grid hearing-room">
              <section className="debate-column">
                <MeetingStage
                  key={conf.id}
                  speaker={displayedSpeaker}
                  seconds={state.seconds}
                  deadline={deadline}
                  paused={state.paused}
                  statement={featured}
                  reviewing={reviewing}
                  reply={featuredReply}
                  canDictate={canIntervene}
                  onUseTranscript={(transcript, language) => {
                    setPlaying(false);
                    setReplyTo(null);
                    setIntent(undefined);
                    setEvidence("");
                    setDraftLanguage(language);
                    setText(transcript);
                    setComposing(true);
                  }}
                  onRead={() => setPlaying(false)}
                  onToggle={speaker ? toggleTimer : undefined}
                  avatar={
                    displayedSpeaker?.id === conf.country
                      ? (state.avatar ?? defaultAvatar)
                      : displayedSpeaker
                        ? delegatePortrait(countries.indexOf(displayedSpeaker))
                        : undefined
                  }
                />
                <div className="hearing-controls">
                  <div
                    className="hearing-playback"
                    role="group"
                    aria-label={tx("Statement playback")}
                  >
                    <button
                      className="button small"
                      disabled={featuredIndex < 1}
                      onClick={() =>
                        showRecord(state.messages[featuredIndex - 1].id)
                      }
                    >
                      {tx("Previous statement")}
                    </button>
                    <button
                      className="button small"
                      disabled={!state.messages.length}
                      onClick={() => {
                        if (playing) {
                          setPlaying(false);
                          return;
                        }
                        const start =
                          featuredIndex >= 0 &&
                          featuredIndex < state.messages.length - 1
                            ? featuredIndex
                            : 0;
                        setSpotlight(state.messages[start].id);
                        setPlaying(true);
                      }}
                    >
                      {tx(playing ? "Pause playback" : "Play statements")}
                    </button>
                    <button
                      className="button small"
                      disabled={featuredIndex >= state.messages.length - 1}
                      onClick={() =>
                        showRecord(state.messages[featuredIndex + 1].id)
                      }
                    >
                      {tx("Next statement")}
                    </button>
                    {speaker && reviewing && (
                      <button
                        className="text-button"
                        onClick={() => showRecord(null)}
                      >
                        {tx("Return to floor")}
                      </button>
                    )}
                  </div>
                  {featured && canIntervene && (
                    <div
                      className="hearing-interventions"
                      role="group"
                      aria-label={tx("Respond to this statement")}
                    >
                      <button
                        className="button small"
                        onClick={() => prepareReply(featured, "question")}
                      >
                        {tx("Question")}
                      </button>
                      <button
                        className="button small hearing-challenge"
                        onClick={() => prepareReply(featured, "challenge")}
                      >
                        {tx("Challenge")}
                      </button>
                      <button
                        className="button small hearing-support"
                        onClick={() => prepareReply(featured, "support")}
                      >
                        {tx("Support")}
                      </button>
                    </div>
                  )}
                </div>
                <div className="floor-actions">
                  <button
                    className="button small"
                    disabled={!canIntervene}
                    onClick={() => {
                      setPlaying(false);
                      setReplyTo(null);
                      setIntent(undefined);
                      setEvidence("");
                      setComposing(true);
                    }}
                  >
                    {tx("Prepare statement")}
                  </button>
                  {mode !== "human" && (
                    <button
                      className="text-button"
                      disabled={
                        !canSpeak(state.phase) && state.phase !== "Caucus"
                      }
                      onClick={delegateResponse}
                    >
                      {tx("Simulate response")}
                      <ArrowRight size={14} />
                    </button>
                  )}
                </div>
                <details className="hearing-transcript" open>
                  <summary className="debate-context">
                    {tx("Transcript")}{" "}
                    <span>
                      {tx("{{count}} statements", {
                        count: state.messages.length,
                      })}
                    </span>
                  </summary>
                  <div className="debate-stream">
                    {!state.messages.length && (
                      <p className="note assembly-empty">
                        {tx("No statements have been recorded.")}
                      </p>
                    )}
                    {state.messages.map((m) => {
                      const c = countries.find((c) => c.id === m.country);
                      const parent = state.messages.find(
                        (message) => message.id === m.replyTo,
                      );
                      return (
                        <article
                          className="speech"
                          id={`statement-${m.id}`}
                          key={m.id}
                        >
                          <Nation
                            id={m.country}
                            color={c?.color}
                            size="small"
                          />
                          <div>
                            <header>
                              <strong>{c?.name ?? m.country}</strong>
                              <span>
                                {m.time}
                                <i>·</i>
                                {m.source === "rule-based"
                                  ? tx("SIMULATED")
                                  : m.source === "chair"
                                    ? tx("CHAIR")
                                    : tx("YOU")}
                              </span>
                            </header>
                            {parent && (
                              <a
                                className="argument-link"
                                href={`#statement-${parent.id}`}
                              >
                                {tx("In reply to {{country}}", {
                                  country: parent.country,
                                })}
                              </a>
                            )}
                            <p dir="auto">{m.text}</p>
                            {["Opening", "Moderated debate", "Caucus"].includes(
                              state.phase,
                            ) && (
                              <button
                                className="text-button argument-link"
                                onClick={() => {
                                  prepareReply(m, "question");
                                }}
                              >
                                {tx("Question or respond")}
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </details>
                {composing && (
                  <div className="speech-composer">
                    {replyTo && (
                      <div className="reply-banner">
                        <span>
                          {tx("In reply to {{country}}", {
                            country:
                              state.messages.find(
                                (message) => message.id === replyTo,
                              )?.country ?? "",
                          })}
                        </span>
                        <button
                          className="icon-button"
                          aria-label={tx("Clear reply")}
                          onClick={() => {
                            setReplyTo(null);
                            setIntent(undefined);
                            setEvidence("");
                          }}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    )}
                    <label htmlFor="statement">
                      {tx("YOUR NEXT STATEMENT")}
                    </label>
                    <textarea
                      dir="auto"
                      id="statement"
                      value={text}
                      maxLength={2000}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={tx(
                        "Acknowledge a perspective. Advance an idea…",
                      )}
                    />
                    {replyTo && (
                      <div className="hearing-evidence-field field">
                        <label htmlFor="intervention-evidence">
                          {tx("Reference or evidence")}
                        </label>
                        <input
                          id="intervention-evidence"
                          dir="auto"
                          maxLength={300}
                          value={evidence}
                          onChange={(event) => setEvidence(event.target.value)}
                          placeholder={tx(
                            "Add a source, clause, or relevant fact",
                          )}
                        />
                      </div>
                    )}
                    <div className="composer-bottom">
                      <span>
                        {tx("{{count}} words", { count: wordCount(text) })}{" "}
                        <span>/</span> {text.length}/2000
                      </span>
                      <button
                        className="text-button"
                        onClick={sendStatement}
                        disabled={
                          !text.trim() ||
                          !["Moderated debate", "Caucus", "Opening"].includes(
                            state.phase,
                          )
                        }
                      >
                        {tx("Add statement")}
                        <Send size={13} />
                      </button>
                    </div>
                    <button
                      className="text-button hearing-cancel"
                      onClick={() => setComposing(false)}
                    >
                      {tx("Cancel")}
                    </button>
                  </div>
                )}
                <p className="chamber-disclosure">
                  {tx(
                    "Private educational simulation. Statements are not sent to other people.",
                  )}
                </p>
              </section>
            </div>
            <aside className="hearing-side">
              <div
                className="tabs conference-tabs hearing-side-tabs"
                role="tablist"
                aria-label={tx("Conference workspace")}
              >
                {conferenceTabs.map((t, index) => (
                  <button
                    type="button"
                    id={`meeting-tab-${index}`}
                    role="tab"
                    aria-selected={tab === t}
                    aria-controls="meeting-tabpanel"
                    tabIndex={tab === t ? 0 : -1}
                    className={tab === t ? "active" : ""}
                    onClick={() => setTab(t)}
                    onKeyDown={(event) => {
                      const direction = event.currentTarget.closest("[dir=rtl]")
                        ? -1
                        : 1;
                      const step =
                        event.key === "ArrowRight"
                          ? direction
                          : event.key === "ArrowLeft"
                            ? -direction
                            : 0;
                      const count = conferenceTabs.length;
                      const target =
                        event.key === "Home"
                          ? 0
                          : event.key === "End"
                            ? count - 1
                            : step
                              ? (index + step + count) % count
                              : null;
                      if (target === null) return;
                      event.preventDefault();
                      setTab(conferenceTabs[target]);
                      document.getElementById(`meeting-tab-${target}`)?.focus();
                    }}
                    key={t}
                  >
                    {tx(t)}
                  </button>
                ))}
              </div>
              {action.gesture !== "ready" && (
                <DelegateAction
                  key={action.tick}
                  gesture={action.gesture}
                  avatar={state.avatar ?? defaultAvatar}
                  name={myCountry.name}
                />
              )}
              <div
                role="tabpanel"
                id="meeting-tabpanel"
                aria-labelledby={`meeting-tab-${conferenceTabs.indexOf(tab)}`}
              >
                {tab === "Debate chamber" && (
                  <div className="chamber-inspector">
                    <section className="motion-panel assembly-procedure">
                      <Label>{tx("CURRENT MOTION")}</Label>
                      <h3>{tx("Unmoderated caucus")}</h3>
                      {motion && (
                        <div className="motion-summary" role="status">
                          <span
                            className={`pill ${motion.status === "Approved" ? "green" : "gold"}`}
                          >
                            {tx(motion.status)}
                          </span>
                          <p dir="auto">{motion.topic}</p>
                          <small>
                            {tx("Proposed by {{country}}", {
                              country: motion.proposer,
                            })}
                          </small>
                        </div>
                      )}
                      {isMotionPhase &&
                      (!motion || motion.status === "Declined") ? (
                        <form
                          onSubmit={(event) => {
                            event.preventDefault();
                            handleMotion("Proposed");
                          }}
                        >
                          <label
                            className="assembly-input-label"
                            htmlFor="motion-topic"
                          >
                            {tx("Caucus topic")}
                          </label>
                          <input
                            id="motion-topic"
                            value={motionTopic}
                            maxLength={240}
                            onChange={(event) =>
                              setMotionTopic(event.target.value)
                            }
                          />
                          <button
                            className="button gold small"
                            disabled={!motionTopic.trim() || phaseBusy}
                          >
                            {tx("Propose")}
                          </button>
                        </form>
                      ) : null}
                      {isMotionPhase &&
                        motion &&
                        ["Proposed", "Seconded"].includes(motion.status) && (
                          <div className="button-row">
                            {motion.status === "Proposed" && (
                              <button
                                className="button small"
                                disabled={phaseBusy}
                                onClick={() => handleMotion("Seconded")}
                              >
                                {tx("Simulate a second")}
                              </button>
                            )}
                            {canManage && motion.status === "Seconded" && (
                              <button
                                className="button gold small"
                                disabled={phaseBusy}
                                onClick={() => handleMotion("Approved")}
                              >
                                {tx("Approve and open caucus")}
                              </button>
                            )}
                            {canManage && (
                              <button
                                className="text-button"
                                disabled={phaseBusy}
                                onClick={() => handleMotion("Declined")}
                              >
                                {tx("Decline")}
                              </button>
                            )}
                          </div>
                        )}
                      {!isMotionPhase && !motion && (
                        <p className="note">
                          {tx("Motions open during moderated debate.")}
                        </p>
                      )}
                    </section>
                    <section className="advisor-panel">
                      <div className="section-heading">
                        <h2>{tx("Diplomatic advisor")}</h2>
                        <span className="advisor-spark">✧</span>
                      </div>
                      <span className="advisor-demo">
                        {tx("RULE-BASED SUGGESTIONS")}
                      </span>
                      <div className="advisor-tabs">
                        {(
                          Object.keys(strategies) as (keyof typeof strategies)[]
                        ).map((t) => (
                          <button
                            key={t}
                            className={strategy === t ? "active" : ""}
                            onClick={() => setStrategy(t)}
                          >
                            {tx(t)}
                          </button>
                        ))}
                      </div>
                      <h3>{tx(advice.title)}</h3>
                      <p>{tx(advice.body)}</p>
                      <div className="advice-rationale">
                        <span className="section-label">
                          {tx("A possible next step")}
                        </span>
                        <p>{tx(advice.points)}</p>
                      </div>
                      <button
                        className="button full"
                        onClick={() => {
                          setText(tx(advice.points));
                          setDraftLanguage(undefined);
                          setPlaying(false);
                          setComposing(true);
                          notify(
                            tx("Talking points added to your editable draft."),
                          );
                        }}
                      >
                        <FileText size={14} />
                        {tx("Use talking points")}
                        <ArrowUpRight size={14} />
                      </button>
                      <details className="advisor-risk">
                        <summary>{tx("Consider the trade-off")}</summary>
                        <p>{tx(advice.risk)}</p>
                      </details>
                    </section>
                  </div>
                )}
                {tab === "Resolutions" && (
                  <div className="document-layout">
                    <section>
                      <div className="document-toolbar">
                        <div>
                          <span className="section-label">
                            {tx("WORKING DOCUMENT / A/RES/01")}
                          </span>
                          <p>
                            {tx("Revision ")}
                            {state.documentVersion}{" "}
                            {tx("· Saved to your workspace")}
                          </p>
                        </div>
                        <div className="button-row">
                          <button
                            className="button small"
                            onClick={() =>
                              downloadFile(
                                "MUN-AI-resolution.txt",
                                state.document,
                                "text/plain",
                              )
                            }
                          >
                            <Download size={14} />
                            {tx("Export")}
                          </button>
                          <button
                            className="button navy small"
                            onClick={saveDocument}
                            disabled={
                              !editable ||
                              !draft.trim() ||
                              draft === state.document ||
                              revisionView !== null
                            }
                          >
                            <Check size={14} />
                            {tx("Save revision")}
                          </button>
                        </div>
                      </div>
                      <textarea
                        dir="auto"
                        aria-label={tx("Resolution document")}
                        className="resolution-editor"
                        value={
                          revisionView === null
                            ? draft
                            : (revisions.find(
                                (revision) => revision.version === revisionView,
                              )?.text ?? draft)
                        }
                        maxLength={6000}
                        onFocus={() => {
                          if (editable && revisionView === null)
                            reactWith("draft");
                        }}
                        onChange={(e) => setDraft(e.target.value)}
                        readOnly={!editable || revisionView !== null}
                      />
                      <div className="revision-bar">
                        <label htmlFor="revision-history">
                          {tx("Revision history")}
                        </label>
                        <select
                          id="revision-history"
                          value={revisionView ?? ""}
                          onChange={(event) =>
                            setRevisionView(
                              event.target.value
                                ? Number(event.target.value)
                                : null,
                            )
                          }
                        >
                          <option value="">{tx("Current draft")}</option>
                          {revisions
                            .slice()
                            .reverse()
                            .map((entry) => (
                              <option key={entry.version} value={entry.version}>
                                {tx("Revision ")}
                                {entry.version}
                              </option>
                            ))}
                        </select>
                      </div>
                      <p className="note">
                        {tx(
                          "Editable local draft. Revision checks protect changes within this workspace; networked collaborative editing is not connected.",
                        )}
                      </p>
                    </section>
                    <aside>
                      <section
                        className="panel assembly-ballot"
                        data-state={
                          ballot
                            ? result.passed
                              ? "adopted"
                              : "withdrawn"
                            : isVoting
                              ? "open"
                              : "draft"
                        }
                      >
                        <Label>{tx("Resolution status")}</Label>
                        <h3 className="panel-spaced-title">
                          {tx(
                            ballot
                              ? result.passed
                                ? "Resolution adopted"
                                : "Resolution withdrawn"
                              : isVoting
                                ? "Ballot open"
                                : "Working draft",
                          )}
                        </h3>
                        <div className="resolution-endorsements">
                          <p>
                            <strong>{tx("Sponsors")}</strong>{" "}
                            <bdi>{sponsors.join(", ") || "—"}</bdi>
                          </p>
                          <p>
                            <strong>{tx("Signatories")}</strong>{" "}
                            <bdi>{signatories.join(", ") || "—"}</bdi>
                          </p>
                          {editable && (
                            <div className="button-row">
                              {(["sponsors", "signatories"] as const).map(
                                (kind) => {
                                  const list = state.proceedings[kind];
                                  return (
                                    <button
                                      className="button small"
                                      key={kind}
                                      aria-pressed={list.includes(country)}
                                      onClick={() => {
                                        const event = makeRecord(
                                          "Document",
                                          kind === "sponsors"
                                            ? "Sponsorship updated"
                                            : "Signatory updated",
                                          country,
                                        );
                                        update((s) => {
                                          const current = s.proceedings[kind];
                                          const other =
                                            kind === "sponsors"
                                              ? "signatories"
                                              : "sponsors";
                                          const removing =
                                            current.includes(country);
                                          return addRecord(
                                            {
                                              ...s,
                                              proceedings: {
                                                ...s.proceedings,
                                                [kind]: removing
                                                  ? current.filter(
                                                      (id) => id !== country,
                                                    )
                                                  : [...current, country],
                                                [other]: removing
                                                  ? s.proceedings[other]
                                                  : s.proceedings[other].filter(
                                                      (id) => id !== country,
                                                    ),
                                              },
                                            },
                                            event,
                                          );
                                        });
                                      }}
                                    >
                                      {tx(
                                        kind === "sponsors"
                                          ? "Sponsor draft"
                                          : "Sign draft",
                                      )}
                                    </button>
                                  );
                                },
                              )}
                            </div>
                          )}
                        </div>
                        <div className="divider" />
                        <Label>{tx("Voting rule")}</Label>
                        <p className="voting-rule">{tx("More than ⅔")}</p>
                        <p className="note">
                          {tx(
                            "of all 6 eligible delegations. At least 5 votes in favor are required; abstentions remain in the denominator.",
                          )}
                        </p>
                        <div className="vote-bars">
                          {(["favor", "against", "abstain"] as const).map(
                            (v) => (
                              <div key={v}>
                                <span>
                                  {v === "favor"
                                    ? tx("In favor")
                                    : v === "against"
                                      ? tx("Against")
                                      : tx("Abstain")}
                                </span>
                                <i
                                  style={{ width: `${(result[v] / 6) * 100}%` }}
                                />
                                <strong>{result[v]}</strong>
                              </div>
                            ),
                          )}
                        </div>
                        <div className="button-row">
                          {(["favor", "against", "abstain"] as const).map(
                            (v) => (
                              <button
                                key={v}
                                className={`button small ${state.votes[country] === v ? "navy" : ""}`}
                                disabled={!isVoting}
                                onClick={() => {
                                  update((s) => ({
                                    ...s,
                                    votes: { ...s.votes, [country]: v },
                                  }));
                                  reactWith("voting");
                                  notify(
                                    tx("Your local vote has been recorded."),
                                  );
                                }}
                              >
                                {v === "favor"
                                  ? tx("In favor")
                                  : v === "against"
                                    ? tx("Against")
                                    : tx("Abstain")}
                              </button>
                            ),
                          )}
                        </div>
                        {isVoting && mode !== "human" && (
                          <button
                            className="text-button simulate-votes"
                            onClick={() => {
                              update((s) => ({
                                ...s,
                                votes: {
                                  ...Object.fromEntries(
                                    s.agents
                                      .filter((a) => a.id !== country)
                                      .map((a) => [
                                        a.id,
                                        a.cooperation + a.compromise > 125
                                          ? "favor"
                                          : "abstain",
                                      ]),
                                  ),
                                  ...s.votes,
                                },
                              }));
                              notify(tx("Simulated delegate votes recorded."));
                            }}
                          >
                            {tx("Simulate other delegate votes")}
                            <ArrowRight size={13} />
                          </button>
                        )}
                        {isVoting && (
                          <button
                            className="button gold small"
                            disabled={!result.cast}
                            onClick={() => {
                              const record = makeRecord(
                                "Ballot",
                                "Ballot closed",
                              );
                              update((s) =>
                                closeBallot(
                                  s,
                                  countries.map((c) => c.id),
                                  record,
                                ),
                              );
                            }}
                          >
                            {tx("Close private ballot")}
                          </button>
                        )}
                        {ballot && (
                          <p className="ballot-outcome" role="status">
                            {tx("Final tally for revision {{version}}", {
                              version: ballot.revision,
                            })}{" "}
                            <strong>
                              {result.favor}/{result.eligible}
                            </strong>
                          </p>
                        )}
                        <p className="note voting-caption">
                          {ballot
                            ? tx("Final ballot · {{count}} votes recorded", {
                                count: result.cast,
                              })
                            : state.phase === "Voting"
                              ? tx("{{count}}/6 votes cast. {{status}}", {
                                  count: result.cast,
                                  status: tx(
                                    result.passed
                                      ? "Threshold reached."
                                      : "Threshold not yet reached.",
                                  ),
                                })
                              : tx("Voting opens after the drafting phase.")}
                        </p>
                      </section>
                      <section className="panel amendment-panel">
                        <Label>{tx("Amendment suggestion")}</Label>
                        <h3>{tx("Make accountability actionable.")}</h3>
                        <p className="note">
                          {tx(
                            "Proposed insertion: “with accessible public reporting and a locally led review process.”",
                          )}
                        </p>
                        <button
                          className="button small"
                          disabled={!editable || revisionView !== null}
                          onClick={() => {
                            setDraft((d) =>
                              (
                                d +
                                tx(
                                  "\n\n4. Recommends accessible public reporting and a locally led review process.",
                                )
                              ).slice(0, 6000),
                            );
                            notify(
                              tx(
                                "Amendment suggestion added to the editable draft. Save to retain it.",
                              ),
                            );
                          }}
                        >
                          <Plus size={13} />
                          {tx("Insert suggestion")}
                        </button>
                      </section>
                      <MeetingAmendments
                        country={country}
                        editable={editable && revisionView === null}
                        unsaved={draft !== state.document}
                        makeRecord={makeRecord}
                      />
                    </aside>
                  </div>
                )}
                {tab === "Negotiations" && (
                  <section>
                    <div className="section-heading">
                      <div>
                        <h2>{tx("The space between positions.")}</h2>
                        <p className="note negotiation-intro">
                          {tx(
                            "Offers become agreements only when explicitly accepted. Local role-play; no messages are sent.",
                          )}
                        </p>
                      </div>
                      <button
                        className="button navy"
                        onClick={() => {
                          setOfferTo(
                            countries.find((c) => c.id !== country)?.id ?? "",
                          );
                          setOffer(true);
                          reactWith("discussion");
                        }}
                      >
                        <Plus size={15} />
                        {tx("New proposal")}
                      </button>
                    </div>
                    {motion?.status === "Approved" && (
                      <p className="caucus-brief">
                        <strong>{tx("Unmoderated caucus")}</strong>
                        <span dir="auto">{motion.topic}</span>
                      </p>
                    )}
                    <div className="offer-list">
                      {!state.offers.length && (
                        <p className="note assembly-empty">
                          {tx("No proposals have been recorded.")}
                        </p>
                      )}
                      {state.offers.map((o) => {
                        const from = countries.find((c) => c.id === o.from)!,
                          to = countries.find((c) => c.id === o.to)!;
                        return (
                          <article className="offer-row" key={o.id}>
                            <Nation
                              id={from.id}
                              color={from.color}
                              size="large"
                            />
                            <div>
                              <div className="offer-title">
                                <h3>
                                  {from.name}
                                  <ArrowRight size={15} />
                                  {to.name}
                                </h3>
                                <span
                                  className={`pill ${o.status === "accepted" ? "green" : "gold"}`}
                                >
                                  {o.status === "accepted"
                                    ? tx("Accepted agreement")
                                    : o.status === "declined"
                                      ? tx("Declined")
                                      : tx("Awaiting a decision")}
                                </span>
                              </div>
                              <p dir="auto">{o.text}</p>
                              <div className="button-row">
                                {o.status === "pending" && (
                                  <>
                                    <button
                                      className="text-button"
                                      onClick={() => {
                                        update((s) => ({
                                          ...s,
                                          offers: s.offers.map((x) =>
                                            x.id === o.id
                                              ? { ...x, status: "accepted" }
                                              : x,
                                          ),
                                        }));
                                        notify(
                                          tx(
                                            "Offer accepted in the local role-play.",
                                          ),
                                        );
                                      }}
                                    >
                                      <Check size={13} />
                                      {tx("Role-play acceptance")}
                                    </button>
                                    <button
                                      className="text-button muted"
                                      onClick={() =>
                                        update((s) => ({
                                          ...s,
                                          offers: s.offers.map((x) =>
                                            x.id === o.id
                                              ? { ...x, status: "declined" }
                                              : x,
                                          ),
                                        }))
                                      }
                                    >
                                      {tx("Decline")}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                )}
                {tab === "Activity" && (
                  <section className="activity-workspace">
                    <div className="section-heading">
                      <div>
                        <h2>{tx("A record of the conversation.")}</h2>
                        <p className="note negotiation-intro">
                          {tx(
                            "Private statements and procedural decisions for this conference.",
                          )}
                        </p>
                      </div>
                      <button
                        className="button"
                        onClick={() =>
                          downloadFile(
                            "MUN-AI-activity.json",
                            JSON.stringify(
                              {
                                conferenceId: conf.id,
                                messages: state.messages,
                                records,
                                ballot,
                                revisions,
                                sponsors,
                                signatories,
                                amendments: state.proceedings.amendments,
                                offers: state.offers,
                              },
                              null,
                              2,
                            ),
                          )
                        }
                      >
                        <Download size={15} />
                        {tx("Export activity")}
                      </button>
                    </div>
                    {!records.length && !state.messages.length && (
                      <p className="note assembly-empty">
                        {tx("No meeting activity yet.")}
                      </p>
                    )}
                    {[...records].reverse().map((entry) => (
                      <div
                        className="activity-row procedural-record"
                        key={entry.id}
                        data-type={entry.type}
                      >
                        <time className="mono" dateTime={entry.at}>
                          {new Date(entry.at).toLocaleTimeString(locale, {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </time>
                        <span className="timeline-dot" />
                        <div>
                          <strong>{tx(entry.label)}</strong>
                          <p dir="auto">
                            {entry.type === "Procedure" &&
                            entry.label === "Meeting phase changed"
                              ? tx(entry.detail)
                              : entry.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                    {state.messages.map((m) => (
                      <div className="activity-row" key={m.id}>
                        <span className="mono">{m.time}</span>
                        <span className="timeline-dot" />
                        <div>
                          <strong>
                            {m.country} {tx("added a statement")}
                          </strong>
                          <p dir="auto">{m.text}</p>
                        </div>
                        <span className="pill">{tx(m.source)}</span>
                      </div>
                    ))}
                  </section>
                )}
              </div>
            </aside>
          </div>
          {controls && (
            <Modal
              title={tx("A well-run conversation.")}
              onClose={() => setControls(false)}
            >
              <p>
                {tx(
                  "Chair and organizer permissions are enforced by the server. Other debate controls remain private educational practice.",
                )}
              </p>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="mode">{tx("Conference mode")}</label>
                  <select
                    id="mode"
                    value={mode}
                    disabled={!canManage || phaseBusy}
                    onChange={(e) =>
                      void configure(e.target.value as Mode, country)
                    }
                  >
                    {modes.map((m) => (
                      <option key={m.id} value={m.id}>
                        {tx(m.label)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="country">{tx("Your delegation")}</label>
                  <select
                    id="country"
                    value={country}
                    disabled={!canManage || phaseBusy}
                    onChange={(e) => void configure(mode, e.target.value)}
                  >
                    {countries.map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="divider" />
              <Label>{tx("Meeting phase")}</Label>
              <div className="phase-track">
                {phases.map((p, i) => (
                  <div
                    className={
                      p === state.phase
                        ? "current"
                        : phases.indexOf(state.phase) > i
                          ? "done"
                          : ""
                    }
                    key={p}
                  >
                    <span>{i + 1}</span>
                    {tx(p)}
                  </div>
                ))}
              </div>
              <div className="button-row">
                <button
                  className="button navy small"
                  disabled={state.phase === "Closed" || phaseBusy || !canManage}
                  onClick={() =>
                    changePhase(phases[phases.indexOf(state.phase) + 1])
                  }
                >
                  {tx("Next phase")}
                  <ArrowRight size={14} />
                </button>
                <button
                  className="button small"
                  onClick={() => update((s) => ({ ...s, paused: !s.paused }))}
                >
                  {state.paused ? <Play size={13} /> : <Pause size={13} />}{" "}
                  {state.paused ? tx("Start timer") : tx("Pause timer")}
                </button>
                <button
                  className="button small"
                  onClick={() =>
                    update((s) => ({ ...s, seconds: 90, paused: true }))
                  }
                >
                  {tx("Reset timer")}
                </button>
              </div>
              <div className="divider" />
              <button
                className="text-button"
                onClick={() => {
                  setCrisisOpen(true);
                  setControls(false);
                }}
              >
                <Zap size={14} />
                {tx("Inject a simulated crisis")}
              </button>
              <p className="note voting-caption">
                {tx(
                  "Conference phases and membership are server-controlled. Simulation actions do not constitute shared live proceedings.",
                )}
              </p>
            </Modal>
          )}
          {offer && (
            <Modal
              title={tx("Find common ground.")}
              onClose={() => setOffer(false)}
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!offerText.trim() || offerTo === country) return;
                  update((s) => ({
                    ...s,
                    offers: [
                      ...s.offers,
                      {
                        id: crypto.randomUUID(),
                        from: country,
                        to: offerTo,
                        text: offerText.trim(),
                        status: "pending",
                      },
                    ],
                  }));
                  setOfferText("");
                  setOffer(false);
                  notify(
                    tx("Proposal saved. It remains pending until accepted."),
                  );
                }}
              >
                <div className="field">
                  <label htmlFor="offer-country">
                    {tx("Negotiating partner")}
                  </label>
                  <select
                    id="offer-country"
                    value={offerTo}
                    onChange={(e) => setOfferTo(e.target.value)}
                  >
                    {countries
                      .filter((c) => c.id !== country)
                      .map((c) => (
                        <option value={c.id} key={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="proposal">
                    {tx("Your conditional proposal")}
                  </label>
                  <textarea
                    dir="auto"
                    id="proposal"
                    required
                    maxLength={2000}
                    value={offerText}
                    onChange={(e) => setOfferText(e.target.value)}
                    placeholder={tx("We could support… in exchange for…")}
                  />
                </div>
                <div className="modal-footer">
                  <button type="submit" className="button navy">
                    {tx("Save local proposal")}
                    <ArrowRight size={14} />
                  </button>
                </div>
              </form>
            </Modal>
          )}
          {crisisOpen && (
            <Modal
              title={tx("When the context changes.")}
              onClose={() => setCrisisOpen(false)}
            >
              <span className="pill gold">{tx("SIMULATED EVENT")}</span>
              <h3 className="crisis-modal-title">
                {tx("Severe flooding disrupts regional infrastructure.")}
              </h3>
              <p>
                {tx(
                  "Emergency adaptation needs increase. Delegates are invited to consider rapid access to finance while preserving transparent reporting.",
                )}
              </p>
              <div className="divider" />
              <Label>{tx("Possible response")}</Label>
              <p className="negotiation-intro">
                {tx(
                  "Propose a time-limited emergency window within the adaptation facility.",
                )}
              </p>
              <div className="modal-footer">
                <button
                  className="button navy"
                  onClick={() => {
                    const event = makeRecord(
                      "Procedure",
                      "Simulated crisis announced",
                    );
                    update((s) =>
                      addRecord(
                        {
                          ...s,
                          crisis: tx(
                            "Severe flooding disrupts regional infrastructure",
                          ),
                        },
                        event,
                      ),
                    );
                    setCrisisOpen(false);
                    notify(
                      tx("Simulated crisis added to the meeting context."),
                    );
                  }}
                >
                  <Zap size={14} />
                  {state.crisis ? tx("Reissue briefing") : tx("Inject event")}
                </button>
              </div>
            </Modal>
          )}
          <PeaceDove
            key={`${conf.id}-${conf.mode}-${conf.phase}`}
            conference={conf}
            notes={JSON.stringify({
              messages: state.messages.slice(-6),
              draft,
              offers: state.offers.slice(-3),
            })}
            onInsert={(suggestion) => {
              if (state.phase === "Drafting") {
                setDraft((current) =>
                  [current, suggestion].filter(Boolean).join("\n\n"),
                );
                setTab("Resolutions");
              } else {
                setText((current) =>
                  [current, suggestion]
                    .filter(Boolean)
                    .join("\n\n")
                    .slice(0, 2000),
                );
                setDraftLanguage(undefined);
                setComposing(true);
              }
            }}
          />
          {access && (
            <ConferenceAccess
              conference={conf}
              onClose={() => setAccess(false)}
            />
          )}
        </>
      )}
    </Shell>
  );
}

function shouldUseUnifiedRoom(conference: { guided?: boolean }, step: string) {
  return Boolean(conference.guided) || step === "meeting";
}
