"use client";
import { useLocale } from "@/lib/i18n";
import { useState, useEffect } from "react";
import {
  Play,
  Pause,
  SkipForward,
  RotateCcw,
  Download,
  Zap,
  ArrowRight,
  SlidersHorizontal,
  Info,
  GitBranch,
  Plus,
  Square,
} from "lucide-react";
import { Shell } from "./shell";
import { Modal, Nation, Label } from "./ui";
import { useDemo, useSimulation } from "@/lib/store";
import { stepSimulation } from "@/lib/simulation";
import { downloadFile } from "@/lib/repository";
import { Coalition } from "./coalition";
import { ScenarioChart } from "./scenario-chart";
import type { Country } from "@/lib/types";
export function Laboratory() {
  const { tx, locale, formatNumber } = useLocale();

  const { state, update, notify } = useDemo(),
    [selected, setSelected] = useState("KEN"),
    [running, setRunning] = useState(false),
    [compare, setCompare] = useState(true),
    [eventFilter, setEventFilter] = useState("all"),
    [crisis, setCrisis] = useState(false),
    [configuration, setConfiguration] = useState(false),
    [agentSetupOpen, setAgentSetupOpen] = useState(false),
    [newSeed, setNewSeed] = useState(state.seed),
    [eventType, setEventType] = useState(
      "Severe flooding disrupts regional infrastructure",
    );
  useSimulation(running);
  useEffect(() => {
    if (state.round >= 60) setRunning(false);
  }, [state.round]);
  const agent = state.agents.find((a) => a.id === selected)!,
    last = state.points[state.points.length - 1],
    events = state.events.filter(
      (e) => eventFilter === "all" || e.type === eventFilter,
    );
  function setParameter(
    key: "cooperation" | "compromise" | "national",
    value: number,
  ) {
    update((s) =>
      s.round !== 0 || running
        ? s
        : {
            ...s,
            agents: s.agents.map((a) =>
              a.id === selected ? { ...a, [key]: value } : a,
            ),
            events: [
              ...s.events,
              {
                id: crypto.randomUUID(),
                round: s.round,
                country: "USER",
                type: "intervention",
                text: tx("{{country}}: {{parameter}} changed to {{value}}%.", {
                  country: agent.name,
                  parameter: tx(
                    {
                      cooperation: "Cooperation tendency",
                      compromise: "Compromise willingness",
                      national: "National interest priority",
                    }[key],
                  ),
                  value,
                }),
              },
            ],
          },
    );
  }
  function reset() {
    setRunning(false);
    update((s) => ({
      ...s,
      round: 0,
      crisis: null,
      points: [{ round: 0, cooperation: 54, baseline: 54, stability: 72 }],
      events: [
        {
          id: crypto.randomUUID(),
          round: 0,
          country: "SYS",
          type: "system",
          text: tx(
            "Experiment reset with seed {{seed}} and current agent parameters.",
            { seed: s.seed },
          ),
        },
      ],
    }));
    notify(tx("Run reset. Current agent parameters are preserved."));
  }
  return (
    <Shell>
      <div className="page-heading lab-heading">
        <div>
          <h1>{tx("Simulation lab")}</h1>
          <p>
            {tx(
              "Adjust delegate parameters, run scenarios and compare results.",
            )}
          </p>
        </div>
        <div className="heading-actions">
          <button
            className="button gold"
            onClick={() => setRunning(!running)}
            disabled={state.round >= 60}
          >
            {running ? <Pause size={15} /> : <Play size={15} />}{" "}
            {running
              ? tx("Pause experiment")
              : state.round
                ? tx("Resume experiment")
                : tx("Run experiment")}
          </button>
          <button
            className="icon-button"
            onClick={() => update((s) => stepSimulation(s, tx))}
            aria-label={tx("Step simulation")}
            disabled={running || state.round >= 60}
          >
            <SkipForward size={16} />
          </button>
          <button
            className="icon-button"
            onClick={reset}
            aria-label={tx("Reset simulation")}
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </div>
      <div className="experiment-meta">
        <button onClick={() => setConfiguration(true)}>
          <SlidersHorizontal size={13} />
          {tx("Seed: ")}
          {state.seed}
        </button>
        <span>
          <GitBranch size={13} />
          {tx("6 country agents")}
        </span>
        <span className={running ? "running-status" : ""}>
          <i className="status-dot" />
          {running
            ? tx("Running")
            : state.round >= 60
              ? tx("Completed")
              : tx("Paused")}{" "}
          {tx("· Round ")}
          {String(state.round).padStart(2, "0")}/60
        </span>
        <small>
          <Info size={11} />
          {tx("Hypothetical outcomes. Not a forecast.")}
        </small>
      </div>
      <div className="laboratory-grid">
        <section className="lab-main">
          <div className="network-canvas">
            <div className="network-topline">
              <span>{tx("DIPLOMATIC RELATIONS")}</span>
              <span>
                {tx("ROUND ")}
                {String(state.round).padStart(2, "0")}
              </span>
            </div>
            <div className="network-legend">
              <span>
                <i />
                {tx("Shared priorities")}
              </span>
              <span>
                <i />
                {tx("Conditional alignment")}
              </span>
            </div>
            <div className="network-score">
              <span>{tx("COOPERATION INDEX")}</span>
              <strong>
                {formatNumber(Number(last.cooperation.toFixed(1)), {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
                <small>/100</small>
              </strong>
              <em>
                {last.cooperation >= 54 ? "+" : ""}
                {formatNumber(last.cooperation - 54, {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}{" "}
                {tx("since baseline")}
              </em>
            </div>
            <Coalition
              agents={state.agents}
              selected={selected}
              onSelect={setSelected}
              round={state.round}
            />
            <div className="network-bottom">
              <span>
                <span className="live-dot" />
                {tx("Click a delegation to inspect its parameters")}
              </span>
              <span>{tx("SIMULATED RELATIONSHIPS")}</span>
            </div>
          </div>
          <div className="chart-header">
            <div>
              <Label>{tx("Cooperation over time")}</Label>
              <p>{tx("The effect of your parameters, one round at a time.")}</p>
            </div>
            <button
              className={`compare-toggle ${compare ? "active" : ""}`}
              onClick={() => setCompare(!compare)}
              aria-pressed={compare}
            >
              <span />
              {compare ? tx("Baseline shown") : tx("Show baseline")}
            </button>
          </div>
          <ScenarioChart points={state.points} compare={compare} />
          <div className="chart-legend">
            <span>
              <i />
              {tx("Current scenario")}
            </span>
            {compare && (
              <span>
                <i />
                {tx("Fixed illustrative baseline")}
              </span>
            )}
            <small>{tx("Round")}</small>
          </div>
          <div className="lab-insights">
            <div>
              <span>{tx("ENVIRONMENTAL STABILITY")}</span>
              <strong>
                {formatNumber(Number(last.stability.toFixed(1)), {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
                <small>/100</small>
              </strong>
            </div>
            <div>
              <span>{tx("RECORDED DECISIONS")}</span>
              <strong>
                {state.events
                  .filter((e) => e.type === "diplomacy")
                  .length.toString()
                  .padStart(2, "0")}
                <small>{tx("actions")}</small>
              </strong>
            </div>
            <div>
              <span>{tx("RESEARCHER INTERVENTIONS")}</span>
              <strong>
                {state.events
                  .filter(
                    (e) => e.type === "intervention" || e.type === "crisis",
                  )
                  .length.toString()
                  .padStart(2, "0")}
                <small>{tx("events")}</small>
              </strong>
            </div>
          </div>
        </section>
        <aside className="lab-inspector">
          {!running && state.round === 0 && (
            <button
              className="button small"
              aria-expanded={agentSetupOpen}
              aria-controls="lab-agent-setup"
              onClick={() => setAgentSetupOpen(!agentSetupOpen)}
            >
              <SlidersHorizontal size={15} />
              {tx("Agent parameters")}
            </button>
          )}
          {!running && state.round === 0 && agentSetupOpen && (
            <div id="lab-agent-setup">
              <div className="inspector-header">
                <Label>{tx("Agent parameters")}</Label>
                <SlidersHorizontal size={13} />
              </div>
              <div className="agent-select">
                <Nation id={agent.id} color={agent.color} />
                <select
                  aria-label={tx("Select agent")}
                  value={selected}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {state.agents.map((a) => (
                    <option value={a.id} key={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <p className="agent-priority">{tx(agent.priority)}</p>
              <span className="assumption-label">
                {tx("ILLUSTRATIVE POLICY ASSUMPTION")}
              </span>
              <div className="parameter-sliders">
                {[
                  {
                    key: "cooperation" as const,
                    label: "Cooperation tendency",
                    left: "Independent",
                    right: "Cooperative",
                  },
                  {
                    key: "compromise" as const,
                    label: "Compromise willingness",
                    left: "Firm",
                    right: "Flexible",
                  },
                  {
                    key: "national" as const,
                    label: "National interest priority",
                    left: "Shared interests",
                    right: "National interests",
                  },
                ].map((p) => (
                  <div
                    className={`parameter ${p.key === "national" ? "gold" : ""}`}
                    key={p.key}
                  >
                    <label htmlFor={p.key}>
                      {tx(p.label)}
                      <span>
                        {formatNumber(agent[p.key] / 100, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </label>
                    <input
                      id={p.key}
                      type="range"
                      min="0"
                      max="100"
                      value={agent[p.key]}
                      onChange={(e) =>
                        setParameter(p.key, Number(e.target.value))
                      }
                      style={
                        {
                          "--range-progress": `${agent[p.key]}%`,
                        } as React.CSSProperties
                      }
                    />
                    <div>
                      <span>{tx(p.left)}</span>
                      <span>{tx(p.right)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="scenario-tools">
            <Label>{tx("Change the context")}</Label>
            <button
              className="button gold full"
              onClick={() => setCrisis(true)}
            >
              <Zap size={15} />
              {tx("Inject a crisis")}
              <ArrowRight size={15} />
            </button>
            {state.crisis && (
              <p className="active-crisis">
                <Zap size={12} />
                {state.crisis}
              </p>
            )}
            <button
              className="button full"
              onClick={() =>
                downloadFile(
                  "MUN-AI-experiment.json",
                  JSON.stringify(
                    {
                      disclosure:
                        "Hypothetical rule-based educational simulation, not a forecast.",
                      seed: state.seed,
                      parameters: state.agents,
                      events: state.events,
                      points: state.points,
                    },
                    null,
                    2,
                  ),
                )
              }
            >
              <Download size={14} />
              {tx("Export experiment")}
            </button>
            <p className="note">
              {tx(
                "Set delegate parameters before the exercise starts. The run ends after 60 rounds.",
              )}
            </p>
          </div>
          <section className="event-timeline">
            <div className="section-heading">
              <Label>{tx("Decision timeline")}</Label>
              <select
                aria-label={tx("Filter timeline")}
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
              >
                <option value="all">{tx("All events")}</option>
                <option value="diplomacy">{tx("Diplomacy")}</option>
                <option value="intervention">{tx("Interventions")}</option>
                <option value="crisis">{tx("Crises")}</option>
              </select>
            </div>
            <div className="timeline-list" aria-live="polite">
              {[...events]
                .reverse()
                .slice(0, 15)
                .map((e) => (
                  <div className={`lab-event ${e.type}`} key={e.id}>
                    <span className="mono">
                      {String(e.round).padStart(2, "0")}
                    </span>
                    <span className="timeline-dot" />
                    <div>
                      <span>
                        {e.type === "intervention"
                          ? tx("RESEARCHER")
                          : e.country}
                      </span>
                      <p dir="auto">{e.text}</p>
                    </div>
                  </div>
                ))}
              {events.length === 0 && (
                <p className="note">
                  {tx(
                    "No matching events yet. Step the simulation or adjust a parameter.",
                  )}
                </p>
              )}
            </div>
          </section>
        </aside>
      </div>
      {crisis && (
        <Modal title={tx("A turning point.")} onClose={() => setCrisis(false)}>
          <p>
            {tx(
              "A controlled event changes the conditions of this local experiment. The intervention and subsequent responses are recorded separately.",
            )}
          </p>
          <div className="field">
            <label htmlFor="crisis-type">{tx("Simulated event")}</label>
            <select
              id="crisis-type"
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
            >
              <option value="Severe flooding disrupts regional infrastructure">
                {tx("Severe flooding disrupts regional infrastructure")}
              </option>
              <option value="Funding shortfall delays adaptation projects">
                {tx("Funding shortfall delays adaptation projects")}
              </option>
              <option value="Breakthrough lowers clean energy costs">
                {tx("Breakthrough lowers clean energy costs")}
              </option>
            </select>
          </div>
          <p className="note">
            {tx(
              "In this simplified model, adverse events reduce stability each round. A breakthrough increases cooperative behavior by 8 points for all agents.",
            )}
          </p>
          <div className="modal-footer">
            <button
              className="button navy"
              onClick={() => {
                update((s) => ({
                  ...s,
                  crisis: eventType.startsWith("Breakthrough")
                    ? null
                    : tx(eventType),
                  agents: eventType.startsWith("Breakthrough")
                    ? s.agents.map((a) => ({
                        ...a,
                        cooperation: Math.min(100, a.cooperation + 8),
                      }))
                    : s.agents,
                  events: [
                    ...s.events,
                    {
                      id: crypto.randomUUID(),
                      round: s.round,
                      country: "USER",
                      type: "crisis",
                      text: tx("Researcher injected: {{event}}.", {
                        event: tx(eventType),
                      }),
                    },
                  ],
                }));
                setCrisis(false);
                notify(
                  tx(
                    "Crisis intervention recorded. Step or resume to observe the response.",
                  ),
                );
              }}
            >
              <Zap size={14} />
              {tx("Inject event")}
            </button>
          </div>
        </Modal>
      )}
      {configuration && (
        <Modal
          title={tx("Set the starting conditions.")}
          onClose={() => setConfiguration(false)}
        >
          <p>
            {tx(
              "Set a reproducible seed. Applying a seed resets the run and preserves the agent parameters.",
            )}
          </p>
          <div className="field">
            <label htmlFor="seed">{tx("Random seed (0–999999)")}</label>
            <input
              id="seed"
              type="number"
              min="0"
              max="999999"
              value={newSeed}
              onChange={(e) => setNewSeed(Number(e.target.value))}
            />
          </div>
          <div className="modal-footer">
            <button
              className="button navy"
              disabled={
                !Number.isInteger(newSeed) || newSeed < 0 || newSeed > 999999
              }
              onClick={() => {
                setRunning(false);
                update((s) => ({
                  ...s,
                  seed: newSeed,
                  round: 0,
                  crisis: null,
                  points: [
                    { round: 0, cooperation: 54, baseline: 54, stability: 72 },
                  ],
                  events: [
                    {
                      id: crypto.randomUUID(),
                      round: 0,
                      country: "SYS",
                      type: "system",
                      text: tx("New run configured with seed {{seed}}.", {
                        seed: newSeed,
                      }),
                    },
                  ],
                }));
                setConfiguration(false);
                notify(tx("Seed applied. The new experiment is ready."));
              }}
            >
              {tx("Apply seed")}
              <ArrowRight size={14} />
            </button>
          </div>
        </Modal>
      )}
    </Shell>
  );
}
