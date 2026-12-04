import type { DemoState, MeetingSnapshot } from "./types";
import { proceedingsSchema } from "./meeting";
export function snapshotMeeting(s: DemoState): MeetingSnapshot {
  return {
    messages: s.messages,
    queue: s.queue,
    phase: s.phase,
    paused: s.paused,
    seconds: s.seconds,
    document: s.document,
    documentVersion: s.documentVersion,
    offers: s.offers,
    votes: s.votes,
    crisis: s.crisis,
    proceedings: s.proceedings,
  };
}
export function activateConference(
  s: DemoState,
  id: string,
  tx: (source: string, options?: Record<string, unknown>) => string = (s) => s,
): DemoState {
  const conference = s.conferences.find((c) => c.id === id);
  if (!conference) return s;
  if (id === s.activeConferenceId) {
    if (s.phase === conference.phase) return s;
    return {
      ...s,
      phase: conference.phase,
      paused: true,
      proceedings: { ...s.proceedings, speaker: null, deadline: null },
    };
  }
  const next: MeetingSnapshot = s.sessions[id] ?? {
    messages: [],
    queue: [],
    phase: conference.phase,
    paused: true,
    seconds: 90,
    document: `${tx(conference.committee)}\n${tx("Working draft")}\n${tx(conference.agenda)}\n\n${tx("The committee,\n\nRecognizing the need for shared understanding,\n\n1. [Add a concrete proposal for the committee to consider.]\n\nEducational local draft. Verify facts and sources before use.")}`,
    documentVersion: 1,
    offers: [],
    votes: {},
    crisis: null,
    proceedings: proceedingsSchema.parse({}),
  };
  return {
    ...s,
    ...next,
    phase: conference.phase,
    ...(conference.phase !== next.phase && {
      paused: true,
      proceedings: { ...next.proceedings, speaker: null, deadline: null },
    }),
    activeConferenceId: id,
    sessions: { ...s.sessions, [s.activeConferenceId]: snapshotMeeting(s) },
  };
}
