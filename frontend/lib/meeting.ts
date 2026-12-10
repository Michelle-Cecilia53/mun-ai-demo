import { z } from "zod";
import type { DemoState, Phase } from "./types";
import { voteResult } from "./simulation";

const ballotChoice = z.enum(["favor", "against", "abstain"]);
const motion = z.object({
  id: z.string(),
  proposer: z.string(),
  topic: z.string(),
  status: z.enum(["Proposed", "Seconded", "Approved", "Declined"]),
});
const revision = z.object({
  version: z.number(),
  text: z.string(),
  at: z.string(),
});
const amendment = z.object({
  id: z.string(),
  country: z.string(),
  text: z.string(),
  baseVersion: z.number(),
  status: z.enum(["pending", "accepted", "declined"]),
});
const record = z.object({
  id: z.string(),
  at: z.string(),
  type: z.preprocess(
    (value) => {
      if (value === "floor") return "Floor";
      if (value === "document") return "Document";
      if (value === "procedure") return "Procedure";
      if (value === "voting") return "Ballot";
      return value;
    },
    z.enum([
      "Floor",
      "Motion",
      "Document",
      "Amendment",
      "Ballot",
      "Procedure",
      "Negotiation",
    ]),
  ),
  label: z.string(),
  detail: z.string(),
});

export const proceedingsSchema = z.object({
  prepared: z.boolean().optional(),
  briefing: z.string().max(12000).optional(),
  agentSetup: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        color: z.string(),
        region: z.string(),
        priority: z.string(),
        cooperation: z.number().min(0).max(100),
        compromise: z.number().min(0).max(100),
        national: z.number().min(0).max(100),
      }),
    )
    .length(6)
    .optional(),
  rehearsal: z
    .object({
      seed: z.number().int().min(0).max(999999),
      revision: z.number().int().positive(),
      ballotClosedAt: z.string(),
      points: z
        .array(
          z.object({
            round: z.number().int().min(0).max(60),
            cooperation: z.number(),
            baseline: z.number(),
            stability: z.number(),
            world: z
              .object({
                trust: z.number(),
                fiscalSpace: z.number(),
                coverage: z.number(),
              })
              .optional(),
          }),
        )
        .length(61),
    })
    .optional(),
  speaker: z.string().nullable().default(null),
  deadline: z.number().nullable().default(null),
  motion: motion.nullable().default(null),
  revisions: z.array(revision).default([]),
  sponsors: z.array(z.string()).default([]),
  signatories: z.array(z.string()).default([]),
  amendments: z.array(amendment).default([]),
  ballot: z
    .object({
      revision: z.number(),
      text: z.string(),
      votes: z.record(z.string(), ballotChoice),
      eligible: z.array(z.string()).min(1),
      closedAt: z.string(),
    })
    .nullable()
    .default(null),
  records: z.array(record).default([]),
});

export type Proceedings = z.infer<typeof proceedingsSchema>;
export type MeetingRecord = z.infer<typeof record>;
export type BallotChoice = z.infer<typeof ballotChoice>;
export type MeetingMotion = z.infer<typeof motion>;
export type Amendment = z.infer<typeof amendment>;

export function canSpeak(phase: Phase) {
  return phase === "Opening" || phase === "Moderated debate";
}

export function addRecord(state: DemoState, record: MeetingRecord): DemoState {
  return {
    ...state,
    proceedings: {
      ...state.proceedings,
      records: [...state.proceedings.records, record].slice(-250),
    },
  };
}

export function grantFloor(state: DemoState, record: MeetingRecord): DemoState {
  const [speaker, ...queue] = state.queue;
  if (!canSpeak(state.phase) || !speaker) return state;
  return addRecord(
    {
      ...state,
      queue,
      seconds: 90,
      paused: false,
      proceedings: {
        ...state.proceedings,
        speaker,
        deadline: Date.parse(record.at) + 90_000,
      },
    },
    { ...record, detail: speaker },
  );
}

export function applyMotion(
  state: DemoState,
  next: MeetingMotion | null,
  record: MeetingRecord,
): DemoState {
  const current = state.proceedings.motion;
  if (state.phase !== "Moderated debate") return state;
  if (!current || current.status === "Declined") {
    if (!next || next.status !== "Proposed") return state;
  } else {
    if (!next || current.id !== next.id) return state;
    const allowed =
      current.status === "Proposed"
        ? ["Seconded", "Declined"]
        : current.status === "Seconded"
          ? ["Approved", "Declined"]
          : [];
    if (!allowed.includes(next.status)) return state;
  }
  return addRecord(
    {
      ...state,
      proceedings: { ...state.proceedings, motion: next },
    },
    record,
  );
}

export function saveRevision(
  state: DemoState,
  expectedVersion: number,
  text: string,
  record: MeetingRecord,
): DemoState {
  if (
    !["Moderated debate", "Caucus", "Drafting"].includes(state.phase) ||
    expectedVersion !== state.documentVersion ||
    !text.trim() ||
    text.length > 6000 ||
    text === state.document
  )
    return state;
  const version = expectedVersion + 1;
  const history = state.proceedings.revisions;
  const prior = history.length
    ? history
    : [{ version: expectedVersion, text: state.document, at: "" }];
  return addRecord(
    {
      ...state,
      document: text,
      documentVersion: version,
      proceedings: {
        ...state.proceedings,
        revisions: [...prior, { version, text, at: record.at }].slice(-20),
      },
    },
    { ...record, detail: String(version) },
  );
}

export function decideAmendment(
  state: DemoState,
  id: string,
  accept: boolean,
  record: MeetingRecord,
): DemoState {
  if (!["Caucus", "Drafting", "Moderated debate"].includes(state.phase))
    return state;
  const proposal = state.proceedings.amendments.find(
    (entry) => entry.id === id,
  );
  if (!proposal || proposal.status !== "pending") return state;
  let updated = state;
  if (accept) {
    updated = saveRevision(
      state,
      proposal.baseVersion,
      `${state.document.trimEnd()}\n\n${proposal.text}`,
      record,
    );
    if (updated === state) return state;
  } else {
    updated = addRecord(state, record);
  }
  return {
    ...updated,
    proceedings: {
      ...updated.proceedings,
      amendments: updated.proceedings.amendments.map((entry) =>
        entry.id === id
          ? { ...entry, status: accept ? "accepted" : "declined" }
          : entry,
      ),
    },
  };
}

export function closeBallot(
  state: DemoState,
  eligible: string[],
  record: MeetingRecord,
): DemoState {
  if (
    state.phase !== "Voting" ||
    state.proceedings.ballot ||
    !state.document.trim()
  )
    return state;
  const roster = [...new Set(eligible)];
  if (!roster.length) return state;
  const votes = Object.fromEntries(
    Object.entries(state.votes).filter(([country]) => roster.includes(country)),
  );
  const result = voteResult(votes, roster.length);
  if (!result.cast) return state;
  return addRecord(
    {
      ...state,
      proceedings: {
        ...state.proceedings,
        ballot: {
          revision: state.documentVersion,
          text: state.document,
          votes,
          eligible: roster,
          closedAt: record.at,
        },
      },
    },
    {
      ...record,
      label: result.passed ? "Resolution adopted" : "Resolution withdrawn",
      detail: `${result.favor}/${result.eligible}`,
    },
  );
}
