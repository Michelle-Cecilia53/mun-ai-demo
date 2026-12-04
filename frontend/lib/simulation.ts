import type { DemoState } from "./types";
export function stepSimulation(
  s: DemoState,
  tx: (source: string, options?: Record<string, unknown>) => string = (s) => s,
): DemoState {
  if (s.round >= 60) return s;
  const round = s.round + 1,
    agent = s.agents[(round - 1) % s.agents.length];
  const noise = ((s.seed + round * 9301) % 233280) / 233280;
  const average =
    s.agents.reduce(
      (v, a) =>
        v +
        a.cooperation * 0.55 +
        a.compromise * 0.3 +
        (100 - a.national) * 0.15,
      0,
    ) / s.agents.length;
  const previous = s.points[s.points.length - 1];
  const cooperation = Math.max(
    8,
    Math.min(
      96,
      previous.cooperation +
        (average - 50) * 0.055 +
        (noise - 0.5) * 1.5 -
        (s.crisis ? 0.5 : 0),
    ),
  );
  const stability = Math.max(
    5,
    Math.min(
      98,
      previous.stability + (cooperation - 50) * 0.025 - (s.crisis ? 1 : 0),
    ),
  );
  const text =
    agent.cooperation > 70
      ? tx(
          s.crisis
            ? "proposes a shared adaptation commitment in response to the crisis."
            : "proposes a shared adaptation commitment.",
        )
      : agent.national > 75
        ? tx("requests safeguards for national implementation.")
        : tx("offers conditional support for a revised financing clause.");
  return {
    ...s,
    round,
    events: [
      ...s.events,
      {
        id: `round-${round}`,
        round,
        country: agent.id,
        type: "diplomacy",
        text: `${agent.name} ${text}`,
      },
    ],
    points: [
      ...s.points,
      {
        round,
        cooperation: Number(cooperation.toFixed(2)),
        baseline: Number((54 + round * 0.24).toFixed(2)),
        stability: Number(stability.toFixed(2)),
      },
    ],
  };
}
export function voteResult(votes: DemoState["votes"], eligible = 6) {
  const favor = Object.values(votes).filter((v) => v === "favor").length;
  return {
    favor,
    against: Object.values(votes).filter((v) => v === "against").length,
    abstain: Object.values(votes).filter((v) => v === "abstain").length,
    cast: Object.keys(votes).length,
    eligible,
    passed: favor / eligible > 2 / 3,
  };
}
