import type { DemoState } from "./types";
export const maxSimulationRounds = 120;
export const initialWorld = { trust: 55, fiscalSpace: 65, coverage: 40 };

function score(value: number) {
  return Math.round(Math.max(0, Math.min(100, value)) * 100) / 100;
}

export function stepSimulation(
  s: DemoState,
  tx: (source: string, options?: Record<string, unknown>) => string = (s) => s,
  roundLimit = 60,
): DemoState {
  if (s.round >= roundLimit) return s;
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
  const priorWorld = previous.world ?? initialWorld;
  const crisisPressure = s.crisis ? 1 : 0;
  const fundingShock =
    s.crisis === "Funding shortfall delays adaptation projects";
  const floodShock =
    s.crisis === "Severe flooding disrupts regional infrastructure";
  const world = {
    trust: score(
      priorWorld.trust +
        (cooperation - 50) * 0.05 +
        (agent.compromise - 50) * 0.012 -
        crisisPressure * 0.9,
    ),
    fiscalSpace: score(
      priorWorld.fiscalSpace +
        (priorWorld.trust - 50) * 0.022 -
        0.16 -
        crisisPressure * 1.25 -
        (fundingShock ? 0.8 : 0),
    ),
    coverage: score(
      priorWorld.coverage +
        (priorWorld.fiscalSpace - 30) * 0.022 +
        (cooperation - 50) * 0.021 -
        crisisPressure * 1.05 -
        (floodShock ? 0.8 : 0),
    ),
  };
  const text =
    world.fiscalSpace < 45 && (agent.national >= 65 || world.fiscalSpace < 30)
      ? tx("asks to phase spending because fiscal capacity is under pressure.")
      : world.coverage < priorWorld.coverage && agent.cooperation >= 65
        ? tx(
            "requests targeted aid because the crisis is shrinking public-service coverage.",
          )
        : world.trust < 48
          ? tx(
              "requests transparent reporting because diplomatic trust is low.",
            )
          : world.coverage >= 65 && agent.compromise >= 60
            ? tx(
                "proposes expanding the pilot as public-service coverage improves.",
              )
            : agent.cooperation > 70
              ? tx(
                  s.crisis
                    ? "proposes a shared adaptation commitment in response to the crisis."
                    : "proposes a shared adaptation commitment.",
                )
              : agent.national > 75
                ? tx("requests safeguards for national implementation.")
                : tx(
                    "offers conditional support for a revised financing clause.",
                  );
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
        world,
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
