"use client";
import { useMemo, useState } from "react";
import { useDemo } from "@/lib/store";
import { stepSimulation } from "@/lib/simulation";
import type { DemoState } from "@/lib/types";
import { ScenarioChart } from "./scenario-chart";

function simulate(state: DemoState, seed: number, cooperation: number) {
  let run: DemoState = {
    ...state,
    seed,
    round: 0,
    events: [],
    points: [{ round: 0, cooperation: 54, baseline: 54, stability: 72 }],
    crisis: null,
    agents: state.agents.map((agent) => ({
      ...agent,
      cooperation: Math.max(0, Math.min(100, agent.cooperation + cooperation)),
    })),
  };
  for (let round = 0; round < 60; round++) run = stepSimulation(run);
  return run.points;
}

export function DraftProjection({ draft }: { draft: string }) {
  const { state } = useDemo();
  const [cooperation, setCooperation] = useState(15);
  const points = useMemo(() => {
    const seed = Array.from(draft).reduce(
      (hash, character) => (hash * 31 + character.codePointAt(0)!) % 1_000_000,
      2048,
    );
    const baseline = simulate(state, seed, 0);
    return simulate(state, seed, cooperation).map((point, i) => ({
      ...point,
      baseline: baseline[i].cooperation,
    }));
  }, [state, draft, cooperation]);
  const last = points.at(-1)!;
  return (
    <section
      className="guided-panel draft-projection"
      aria-label="草案实验室推演"
    >
      <h3>草案实验室推演</h3>
      <p>
        假设草案进入执行，观察各方合作意愿的变化会如何影响接下来 60
        轮的合作度。图中实线是调整后的情景，虚线是合作意愿保持原样的情景。结果来自模拟规则。
      </p>
      <label className="field">
        各代表团的合作意愿调整{" "}
        <output>
          {cooperation > 0 ? "+" : ""}
          {cooperation} 点
        </output>
        <input
          type="range"
          min={-25}
          max={25}
          aria-describedby="draft-cooperation-help"
          value={cooperation}
          onChange={(event) => setCooperation(Number(event.target.value))}
        />
      </label>
      <p id="draft-cooperation-help">
        向左假设各方更难配合，向右假设各方更愿意配合。0 点表示维持原设定。
      </p>
      <ScenarioChart points={points} />
      <p>
        第 60 轮合作度 {last.cooperation}%（基线 {last.baseline}%），稳定度{" "}
        {last.stability}%。
      </p>
    </section>
  );
}
