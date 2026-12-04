import { describe, expect, it } from "vitest";
import { countries, initialState } from "../lib/data";
import { activateConference } from "../lib/conferences";
import {
  applyMotion,
  closeBallot,
  decideAmendment,
  grantFloor,
  type MeetingRecord,
} from "../lib/meeting";
import { workspaceSchema } from "../lib/schema";
import type { DemoState } from "../lib/types";

const record: MeetingRecord = {
  id: "event",
  at: "2026-12-04T00:00:00.000Z",
  type: "Procedure",
  label: "Test",
  detail: "",
};

describe("private meeting procedure", () => {
  it("loads older workspaces and isolates the selected floor", () => {
    const { proceedings: _, ...legacy } = initialState();
    const state = workspaceSchema.parse({ ...legacy, queue: ["KEN"] });
    const speaking = grantFloor(state, record);
    expect(speaking.proceedings.speaker).toBe("KEN");
    expect(speaking.proceedings.deadline).toBe(Date.parse(record.at) + 90_000);
    expect(speaking.queue).toEqual([]);
    const changed = activateConference(speaking, "digital-02");
    expect(changed.proceedings.speaker).toBeNull();
    expect(activateConference(changed, "climate-01").proceedings.speaker).toBe(
      "KEN",
    );
  });

  it("requires a second before approval and rejects motions outside debate", () => {
    const state = initialState();
    const proposal = {
      id: "motion",
      proposer: "FRA",
      topic: "Financing",
      status: "Proposed",
    } as const;
    const proposed = applyMotion(state, proposal, record);
    expect(proposed.proceedings.motion).toEqual(proposal);
    expect(
      applyMotion(proposed, { ...proposal, status: "Approved" }, record),
    ).toBe(proposed);
    const seconded = applyMotion(
      proposed,
      { ...proposal, status: "Seconded" },
      record,
    );
    expect(
      applyMotion(seconded, { ...proposal, status: "Approved" }, record)
        .proceedings.motion?.status,
    ).toBe("Approved");
    const voting = { ...state, phase: "Voting" } as const;
    expect(applyMotion(voting, proposal, record)).toBe(voting);
  });

  it("applies an amendment atomically to its base revision only once", () => {
    const state = initialState();
    state.proceedings.amendments = [
      {
        id: "proposal",
        country: "FRA",
        text: "Add transparency.",
        status: "pending",
        baseVersion: state.documentVersion,
      },
    ];
    const stale = { ...state, documentVersion: state.documentVersion + 1 };
    expect(decideAmendment(stale, "proposal", true, record)).toBe(stale);
    const next = decideAmendment(state, "proposal", true, record);
    expect(next.document).toContain("Add transparency.");
    expect(
      next.proceedings.revisions.map((version) => version.version),
    ).toEqual([1, 2]);
    expect(next.proceedings.amendments[0].status).toBe("accepted");
    expect(decideAmendment(next, "proposal", true, record)).toBe(next);
  });

  it.each([
    [4, "Resolution withdrawn"],
    [5, "Resolution adopted"],
  ] as const)("locks the ballot with %s votes in favor", (favor, outcome) => {
    const roster = countries.map((country) => country.id);
    const state: DemoState = {
      ...initialState(),
      phase: "Voting",
      votes: Object.fromEntries(
        roster.map((id, index) => [id, index < favor ? "favor" : "abstain"]),
      ),
    };
    const closed = closeBallot(state, roster, record);
    expect(closed.proceedings.ballot).toMatchObject({
      revision: state.documentVersion,
      text: state.document,
      votes: state.votes,
    });
    expect(closed.proceedings.records.at(-1)?.label).toBe(outcome);
    expect(closeBallot(closed, roster, record)).toBe(closed);
  });
});
