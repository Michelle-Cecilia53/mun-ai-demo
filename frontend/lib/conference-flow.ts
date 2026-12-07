import type { Conference, DemoState } from "./types";
import { stepSimulation, voteResult } from "./simulation";
import type { Proceedings } from "./meeting";

export type ConferenceStep =
  "prepare" | "agents" | "briefing" | "meeting" | "rehearsal" | "report";

export function conferenceStep(tab: unknown): ConferenceStep {
  if (tab === "delegate") return "agents";
  if (
    tab === "prepare" ||
    tab === "agents" ||
    tab === "briefing" ||
    tab === "rehearsal" ||
    tab === "report"
  )
    return tab;
  return "meeting";
}

export function canPrepareAgents(
  conference: Conference,
  proceedings?: Proceedings,
) {
  return (
    conference.mode !== "human" &&
    conference.phase === "Opening" &&
    conference.status !== "completed" &&
    !proceedings?.prepared
  );
}

export function conferencePath(id: string, step: ConferenceStep) {
  return `/conference?id=${encodeURIComponent(id)}&tab=${step}`;
}

export function conferenceEntry(
  conference: Conference,
  proceedings?: Proceedings,
) {
  if (conference.guided) return conferencePath(conference.id, "meeting");
  return conferencePath(
    conference.id,
    conference.phase === "Closed"
      ? proceedings?.rehearsal
        ? "report"
        : "rehearsal"
      : (conference.status === "upcoming" && !proceedings?.prepared) ||
          canPrepareAgents(conference, proceedings)
        ? "prepare"
        : "meeting",
  );
}

export function rehearseResolution(state: DemoState) {
  const ballot = state.proceedings.ballot;
  if (state.phase !== "Closed" || !ballot) return state;
  const result = voteResult(ballot.votes, ballot.eligible.length);
  const seed = Array.from(ballot.text).reduce(
    (hash, character) => (hash * 31 + character.codePointAt(0)!) % 1_000_000,
    (ballot.revision +
      result.favor * 37 +
      result.against * 13 +
      result.abstain * 3) %
      1_000_000,
  );
  const support = result.favor / result.eligible;
  let exercise: DemoState = {
    ...state,
    agents: state.proceedings.agentSetup ?? state.agents,
    seed,
    round: 0,
    events: [],
    points: [
      {
        round: 0,
        cooperation: Math.round(30 + support * 45),
        baseline: 54,
        stability: 72,
      },
    ],
  };
  for (let round = 0; round < 60; round++) exercise = stepSimulation(exercise);
  return {
    ...state,
    proceedings: {
      ...state.proceedings,
      rehearsal: {
        seed,
        revision: ballot.revision,
        ballotClosedAt: ballot.closedAt,
        points: exercise.points,
      },
    },
  };
}
