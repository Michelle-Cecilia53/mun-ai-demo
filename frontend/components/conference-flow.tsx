"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Users } from "lucide-react";
import { useLocale } from "@/lib/i18n";
import {
  canPrepareAgents,
  conferencePath,
  rehearseResolution,
  type ConferenceStep,
} from "@/lib/conference-flow";
import { useDemo } from "@/lib/store";
import { voteResult } from "@/lib/simulation";
import { downloadFile } from "@/lib/repository";
import type { Conference } from "@/lib/types";
import { ConferenceAccess } from "./conference-access";
import { DelegatePanel } from "./delegate-panel";

const steps = [
  ["prepare", "Conference lobby"],
  ["agents", "AI setup"],
  ["briefing", "Topic research"],
  ["meeting", "Formal meeting"],
  ["rehearsal", "Resolution exercise"],
  ["report", "Final report"],
] as const satisfies readonly [ConferenceStep, string][];

export function ConferenceProgress({
  step,
  mode,
}: {
  step: ConferenceStep;
  mode: Conference["mode"];
}) {
  const { tx } = useLocale();
  return (
    <ol className="conference-progress" aria-label={tx("Conference progress")}>
      {steps
        .filter(([id]) => id !== "agents" || mode !== "human")
        .map(([id, label]) => (
          <li key={id} aria-current={id === step ? "step" : undefined}>
            {tx(label)}
          </li>
        ))}
    </ol>
  );
}

export function ConferenceFlow({
  conference,
  step,
}: {
  conference: Conference;
  step: Exclude<ConferenceStep, "meeting">;
}) {
  const { state, update, syncError } = useDemo();
  const { tx, locale, formatNumber } = useLocale();
  const router = useRouter();
  const [invite, setInvite] = useState(false);
  const [country, setCountry] = useState(
    () =>
      state.agents.find(
        (agent) =>
          conference.mode === "research" || agent.id !== conference.country,
      )?.id ?? conference.country,
  );
  const [notes, setNotes] = useState(state.proceedings.briefing ?? "");
  const ballot = state.proceedings.ballot;
  const rehearsal = state.proceedings.rehearsal;
  const canSetup = canPrepareAgents(conference, state.proceedings);
  const postMeeting = step === "rehearsal" || step === "report";
  const agents = state.proceedings.agentSetup ?? state.agents;
  const final =
    rehearsal?.ballotClosedAt === ballot?.closedAt
      ? rehearsal?.points.at(-1)
      : undefined;
  const canInvite =
    conference.role === "organizer" || conference.role === "chair";

  function configureAgent(
    field: "cooperation" | "compromise" | "national",
    value: number,
  ) {
    update((current) =>
      current.activeConferenceId === conference.id &&
      !current.proceedings.prepared
        ? {
            ...current,
            proceedings: {
              ...current.proceedings,
              agentSetup: (
                current.proceedings.agentSetup ?? current.agents
              ).map((agent) =>
                agent.id === country ? { ...agent, [field]: value } : agent,
              ),
            },
          }
        : current,
    );
  }

  return (
    <section className="conference-flow">
      <ConferenceProgress step={step} mode={conference.mode} />
      <div className="page-heading">
        <div>
          <h1>{tx(steps.find(([id]) => id === step)![1])}</h1>
          <p dir="auto">{tx(conference.agenda)}</p>
        </div>
      </div>

      {step === "prepare" && (
        <div className="conference-flow-card">
          <h2>{conference.sample ? tx(conference.title) : conference.title}</h2>
          {conference.mode === "human" && (
            <p>
              {tx(
                "Share the invitation code to bring delegates into this conference.",
              )}
            </p>
          )}
          <div className="button-row">
            {canInvite && (
              <button className="button" onClick={() => setInvite(true)}>
                <Users size={16} />
                {tx("Conference invitations and roles")}
              </button>
            )}
            <Link
              className="button navy"
              href={conferencePath(
                conference.id,
                canSetup ? "agents" : "briefing",
              )}
            >
              {tx(canSetup ? "AI setup" : "Topic research")}
              <ArrowRight size={16} />
            </Link>
          </div>
          {invite && (
            <ConferenceAccess
              conference={conference}
              onClose={() => setInvite(false)}
            />
          )}
        </div>
      )}

      {step === "agents" && (
        <div className="conference-flow-card conference-agent-setup">
          {canSetup ? (
            <>
              {conference.mode === "research" ? (
                <>
                  <label className="field">
                    {tx("Delegation")}
                    <select
                      value={country}
                      onChange={(event) => setCountry(event.target.value)}
                    >
                      {agents
                        .filter(
                          (agent) =>
                            conference.mode === "research" ||
                            agent.id !== conference.country,
                        )
                        .map((agent) => (
                          <option key={agent.id} value={agent.id}>
                            {tx(agent.name)}
                          </option>
                        ))}
                    </select>
                  </label>
                  {(
                    [
                      ["cooperation", "Cooperation tendency"],
                      ["compromise", "Compromise willingness"],
                      ["national", "National interest priority"],
                    ] as const
                  ).map(([key, label]) => {
                    const value =
                      agents.find((agent) => agent.id === country)?.[key] ?? 50;
                    return (
                      <label className="delegate-slider" key={key}>
                        <span>
                          {tx(label)} <output>{formatNumber(value)}</output>
                        </span>
                        <input
                          aria-label={tx(label)}
                          type="range"
                          min={0}
                          max={100}
                          value={value}
                          onChange={(event) =>
                            configureAgent(key, Number(event.target.value))
                          }
                        />
                      </label>
                    );
                  })}
                </>
              ) : (
                <DelegatePanel
                  id={conference.id}
                  phase={conference.phase}
                  notes={state.proceedings.briefing ?? ""}
                  setupOnly
                  onSetupSaved={(behavior) =>
                    update((current) => {
                      if (
                        current.activeConferenceId !== conference.id ||
                        current.proceedings.prepared
                      )
                        return current;
                      return {
                        ...current,
                        proceedings: {
                          ...current.proceedings,
                          agentSetup: (
                            current.proceedings.agentSetup ?? current.agents
                          ).map((agent) =>
                            agent.id === conference.country
                              ? agent
                              : {
                                  ...agent,
                                  cooperation: behavior.cooperativeness,
                                  compromise: behavior.flexibility,
                                  national: behavior.assertiveness,
                                },
                          ),
                        },
                      };
                    })
                  }
                />
              )}

              <div className="button-row">
                <Link
                  className="button"
                  href={conferencePath(conference.id, "prepare")}
                >
                  {tx("Conference lobby")}
                </Link>
                <Link
                  className="button navy"
                  href={conferencePath(conference.id, "briefing")}
                >
                  {tx("Topic research")}
                  <ArrowRight size={16} />
                </Link>
              </div>
            </>
          ) : (
            <>
              <p>
                {tx(
                  conference.mode === "human"
                    ? "This conference has no AI delegates."
                    : "AI setup is available before the meeting starts.",
                )}
              </p>
              <Link
                className="button navy"
                href={conferencePath(conference.id, "meeting")}
              >
                {tx("Return to the chamber")}
              </Link>
            </>
          )}
        </div>
      )}

      {step === "briefing" && (
        <div className="conference-flow-card">
          <p>
            {tx(
              "Review your delegation’s position and save notes before entering the meeting.",
            )}
          </p>
          <Link
            className="text-link"
            href={`/research?country=${encodeURIComponent(conference.country)}&conference=${encodeURIComponent(conference.id)}`}
          >
            {tx("Country notebook")}
            <ArrowRight size={15} />
          </Link>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (syncError) return;
              update((current) =>
                current.activeConferenceId === conference.id
                  ? {
                      ...current,
                      proceedings: {
                        ...current.proceedings,
                        briefing: notes,
                        prepared: true,
                      },
                    }
                  : current,
              );
              router.push(conferencePath(conference.id, "meeting"));
            }}
          >
            <div className="field">
              <label htmlFor="conference-position-paper">
                {tx("Position paper")}
              </label>
              <textarea
                id="conference-position-paper"
                dir="auto"
                rows={7}
                maxLength={12000}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>
            <div className="button-row">
              <Link
                className="button"
                href={conferencePath(
                  conference.id,
                  canSetup ? "agents" : "prepare",
                )}
              >
                {tx(canSetup ? "AI setup" : "Conference lobby")}
              </Link>
              {syncError ? (
                <Link
                  className="button navy"
                  href={conferencePath(conference.id, "meeting")}
                >
                  {locale === "zh-CN"
                    ? "暂不保存，进入正式会议"
                    : "Enter meeting without saving"}
                  <ArrowRight size={15} />
                </Link>
              ) : (
                <button className="button navy">
                  {tx("Enter formal meeting")}
                  <ArrowRight size={15} />
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {postMeeting && (
        <div className="conference-flow-card">
          {state.phase !== "Closed" || !ballot ? (
            <>
              <p>
                {tx(
                  "Close the meeting and record its vote before running the resolution exercise.",
                )}
              </p>
              <Link
                className="button navy"
                href={conferencePath(conference.id, "meeting")}
              >
                {tx("Return to the chamber")}
              </Link>
            </>
          ) : (
            <>
              <h2>
                {tx(
                  voteResult(ballot.votes, ballot.eligible.length).passed
                    ? "Resolution adopted"
                    : "Resolution withdrawn",
                )}
              </h2>
              <p>
                {tx("Votes in favor: {{votes}} of {{eligible}}", {
                  votes: voteResult(ballot.votes, ballot.eligible.length).favor,
                  eligible: ballot.eligible.length,
                })}
              </p>
              <details>
                <summary>{tx("Submitted draft")}</summary>
                <p className="conference-draft" dir="auto">
                  {ballot.text}
                </p>
              </details>
              {step === "rehearsal" && (
                <>
                  <p>
                    {tx(
                      "The exercise uses the submitted draft and recorded votes to set the starting conditions.",
                    )}
                  </p>
                  <div className="button-row">
                    <button
                      className="button navy"
                      disabled={!!syncError}
                      onClick={() =>
                        update((current) =>
                          current.activeConferenceId === conference.id
                            ? rehearseResolution(current)
                            : current,
                        )
                      }
                    >
                      {tx("Run resolution exercise")}
                    </button>
                    {final && (
                      <Link
                        className="button"
                        href={conferencePath(conference.id, "report")}
                      >
                        {tx("Final report")}
                        <ArrowRight size={15} />
                      </Link>
                    )}
                  </div>
                </>
              )}
              {step === "report" && !final && (
                <Link
                  className="button navy"
                  href={conferencePath(conference.id, "rehearsal")}
                >
                  {tx("Resolution exercise")}
                </Link>
              )}
              {final && (
                <p>
                  {tx(
                    "After 60 rounds: cooperation {{cooperation}}, stability {{stability}}.",
                    {
                      cooperation: formatNumber(final.cooperation),
                      stability: formatNumber(final.stability),
                    },
                  )}
                </p>
              )}
              {step === "report" && final && (
                <button
                  className="button navy"
                  onClick={() =>
                    downloadFile(
                      "conference-report.json",
                      JSON.stringify(
                        {
                          conference: {
                            title: conference.title,
                            agenda: conference.agenda,
                          },
                          ballot,
                          rehearsal,
                          statements: state.messages,
                          records: state.proceedings.records,
                        },
                        null,
                        2,
                      ),
                    )
                  }
                >
                  {tx("Export report")}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
