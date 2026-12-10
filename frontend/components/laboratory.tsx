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
  Plus,
  Square,
} from "lucide-react";
import { Shell } from "./shell";
import { Modal, Nation, Label } from "./ui";
import { useDemo, useSimulation } from "@/lib/store";
import { PreviewFlag } from "./preview-flag";
import {
  initialWorld,
  maxSimulationRounds,
  stepSimulation,
} from "@/lib/simulation";
import { downloadFile } from "@/lib/repository";
import { Coalition } from "./coalition";
import { ScenarioChart } from "./scenario-chart";
import type { Country } from "@/lib/types";
import { readLabResolution } from "@/lib/draft-lab";
import { MeetingGuide } from "./meeting-guide";
import { DraftProjection } from "./draft-projection";
export function Laboratory() {
  const { tx, locale, formatNumber } = useLocale();

  const { state, update, notify, ready } = useDemo(),
    [selected, setSelected] = useState("KEN"),
    [running, setRunning] = useState(false),
    [compare, setCompare] = useState(true),
    [eventFilter, setEventFilter] = useState("all"),
    [crisis, setCrisis] = useState(false),
    [configuration, setConfiguration] = useState(false),
    [agentSetupOpen, setAgentSetupOpen] = useState(true),
    [newSeed, setNewSeed] = useState(state.seed),
    [eventType, setEventType] = useState(
      "Severe flooding disrupts regional infrastructure",
    );
  const [speed, setSpeed] = useState(2);
  const [guideRequest, setGuideRequest] = useState(0);
  const zh = locale === "zh-CN";
  const [roundInput, setRoundInput] = useState("50");
  const rounds = Number(roundInput);
  const validRounds =
    Number.isInteger(rounds) && rounds >= 1 && rounds <= maxSimulationRounds;
  const roundLimit = validRounds ? rounds : 50;
  useSimulation(running, speed, roundLimit);
  const reactions = new Map(
    state.events
      .filter((event) => event.type === "diplomacy")
      .map((event) => [event.country, event]),
  );
  const [meetingDraft, setMeetingDraft] =
    useState<ReturnType<typeof readLabResolution>>(null);
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("from") === "meeting")
      setMeetingDraft(readLabResolution());
  }, []);
  useEffect(() => {
    if (!ready) return;
    update((s) =>
      s.round || s.events.length || s.crisis
        ? {
            ...s,
            round: 0,
            events: [],
            crisis: null,
            points: [
              { round: 0, cooperation: 54, baseline: 54, stability: 72 },
            ],
          }
        : s,
    );
  }, [ready]);
  useEffect(() => {
    if (state.round >= roundLimit) setRunning(false);
  }, [state.round, roundLimit]);
  const agent = state.agents.find((a) => a.id === selected)!,
    last = state.points[state.points.length - 1],
    events = state.events.filter(
      (e) => eventFilter === "all" || e.type === eventFilter,
    );
  const world = last.world ?? initialWorld;
  const latest = [...reactions.values()].reduce<
    (typeof state.events)[number] | undefined
  >(
    (newest, event) => (!newest || event.round > newest.round ? event : newest),
    undefined,
  );
  const speaker = state.agents.find(
    (delegate) => delegate.id === latest?.country,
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
      <div className="lab-guide-root">
        <MeetingGuide lab requested={guideRequest} />
        <div className="page-heading lab-heading">
          <div>
            <h1>{tx("Simulation lab")}</h1>
            <p>
              {tx(
                "Adjust delegate parameters, run scenarios and compare results.",
              )}
            </p>
          </div>
        </div>
        <div className="laboratory-grid lab-stacked">
          <section className="lab-network">
            <h2>{zh ? "外交关系网" : "Diplomatic network"}</h2>
            <p>
              {zh
                ? "点选一个国家，下面会切换到它的参数。"
                : "Select a country to view its parameters below."}
            </p>
            <div className="network-canvas">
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
              <Coalition
                focused
                agents={state.agents}
                selected={selected}
                onSelect={setSelected}
                round={state.round}
              />
            </div>
          </section>
          <section className="lab-inspector lab-controls">
            <h2>{zh ? "查看与调整参数" : "Review and adjust parameters"}</h2>
            <button
              className="button"
              aria-expanded={agentSetupOpen}
              aria-controls="lab-agent-setup"
              onClick={() => setAgentSetupOpen(!agentSetupOpen)}
            >
              <SlidersHorizontal size={15} />
              {tx("Agent parameters")}
            </button>
            {agentSetupOpen && (
              <div id="lab-agent-setup">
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

                {(running || state.round > 0) && (
                  <p className="lab-parameter-lock" role="status">
                    {zh
                      ? "参数已锁定，重置到第 0 轮后可调整。"
                      : "Parameters are locked. Reset to round 0 to edit them."}
                  </p>
                )}
                <div
                  className="parameter-sliders"
                  data-locked={running || state.round > 0}
                >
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
                        disabled={running || state.round !== 0}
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

            <div className="lab-run">
              <h2>{zh ? "开始实验" : "Start experiment"}</h2>
              <div className="experiment-meta">
                <span className={running ? "running-status" : ""}>
                  <i className="status-dot" />
                  {running
                    ? tx("Running")
                    : state.round >= roundLimit
                      ? tx("Completed")
                      : tx("Paused")}{" "}
                  {tx("· Round ")}
                  {String(state.round).padStart(2, "0")}/{roundLimit}
                </span>
              </div>
              <label className="lab-round-limit">
                {zh ? "实验轮数" : "Experiment rounds"}
                <input
                  type="number"
                  min={1}
                  max={maxSimulationRounds}
                  step={1}
                  value={roundInput}
                  disabled={running || state.round > 0}
                  aria-invalid={!validRounds}
                  aria-describedby={
                    !validRounds ? "lab-round-error" : undefined
                  }
                  onChange={(event) => setRoundInput(event.target.value)}
                />
              </label>
              {!validRounds && (
                <p id="lab-round-error" role="alert">
                  {zh
                    ? "请输入 1 至 120 的整数。"
                    : "Enter a whole number from 1 to 120."}
                </p>
              )}
              <div className="heading-actions">
                <button
                  className="button gold"
                  disabled={!validRounds}
                  onClick={() => {
                    if (state.round >= roundLimit) reset();
                    setRunning(!running);
                  }}
                >
                  {running ? <Pause size={15} /> : <Play size={15} />}{" "}
                  {running
                    ? tx("Pause experiment")
                    : state.round > 0 && state.round < roundLimit
                      ? tx("Resume experiment")
                      : tx("Run experiment")}
                </button>
                <button
                  className="button"
                  onClick={() =>
                    update((s) => stepSimulation(s, tx, roundLimit))
                  }
                  aria-label={tx("Step simulation")}
                  disabled={
                    !validRounds || running || state.round >= roundLimit
                  }
                >
                  <SkipForward size={16} /> {zh ? "单步" : "Step"}
                </button>
                <button
                  className="button"
                  onClick={reset}
                  aria-label={tx("Reset simulation")}
                >
                  <RotateCcw size={15} /> {tx("Reset simulation")}
                </button>
              </div>
              <div
                className="lab-speed"
                role="group"
                aria-label={zh ? "推演速度" : "Simulation speed"}
              >
                <strong>{zh ? "推演速度" : "Simulation speed"}</strong>
                {[1, 2, 4, 8].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    className={speed === rate ? "button navy" : "button"}
                    aria-pressed={speed === rate}
                    onClick={() => setSpeed(rate)}
                  >
                    ×{rate}
                  </button>
                ))}
              </div>
              <div className="lab-utilities">
                <button
                  className="button"
                  onClick={() => setConfiguration(true)}
                >
                  <SlidersHorizontal size={13} />
                  {tx("Seed: ")}
                  {state.seed}
                </button>
                <button
                  type="button"
                  className="button"
                  onClick={() => setGuideRequest((count) => count + 1)}
                >
                  {zh ? "查看实验室教程" : "View lab tutorial"}
                </button>
              </div>
            </div>
          </section>
          <div className="lab-results">
            <section
              className="lab-reactions"
              aria-label={zh ? "各国反应" : "Delegate reactions"}
            >
              <h2>{zh ? "各国反应" : "Delegate reactions"}</h2>
              <div className="lab-news">
                <div className="lab-news-bar">
                  <span>{zh ? "会场快讯" : "Chamber news"}</span>
                  <span>
                    {zh
                      ? `第 ${state.round} / ${roundLimit} 轮`
                      : `Round ${state.round} / ${roundLimit}`}
                  </span>
                </div>
                <div className="lab-news-lead" key={latest?.id}>
                  {speaker && <PreviewFlag country={speaker.id} />}
                  <div>
                    {speaker && <h3>{tx(speaker.name)}</h3>}
                    <p dir="auto">
                      {latest?.text ??
                        (zh
                          ? "实验开始后，这里播报当前代表的回应。"
                          : "The latest delegate response will appear here when the experiment starts.")}
                    </p>
                  </div>
                </div>
                <details className="lab-news-details" open>
                  <summary>
                    {zh ? "查看各国最新消息" : "Latest updates by delegation"}
                    <span className="lab-news-flags">
                      {state.agents.map((delegate) => (
                        <PreviewFlag key={delegate.id} country={delegate.id} />
                      ))}
                    </span>
                  </summary>
                  <ul
                    className="lab-news-wire"
                    aria-label={
                      zh ? "各代表团最新消息" : "Latest updates by delegation"
                    }
                  >
                    {state.agents.map((delegate) => {
                      const reaction = reactions.get(delegate.id);
                      return (
                        <li
                          key={delegate.id}
                          data-current={
                            reaction?.id === latest?.id && Boolean(reaction)
                          }
                        >
                          <PreviewFlag country={delegate.id} />
                          <strong>{tx(delegate.name)}</strong>
                          <span dir="auto">
                            {reaction?.text ??
                              (zh ? "等待回应" : "Awaiting response")}
                          </span>
                          {reaction && (
                            <small>
                              {zh
                                ? `第 ${reaction.round} 轮`
                                : `Round ${reaction.round}`}
                            </small>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </details>
              </div>
            </section>
            <section className="lab-world">
              <div className="lab-world-heading">
                <div>
                  <h2>{zh ? "全球局势趋势" : "Global scenario trends"}</h2>
                  <p>
                    {zh
                      ? "在同一轮次比较合作、政治、经济和社会。各项使用 0–100 的模拟指数。"
                      : "Compare cooperation, politics, the economy and society by round. Each is a simulated index from 0 to 100."}
                  </p>
                </div>
                <button
                  type="button"
                  className="button lab-baseline"
                  aria-pressed={compare}
                  onClick={() => setCompare(!compare)}
                >
                  <span />
                  {zh ? "合作度基线" : "Cooperation baseline"}
                </button>
              </div>
              <dl>
                <div>
                  <dt>
                    {zh
                      ? "合作 · 国际合作度"
                      : "Cooperation · International cooperation"}
                  </dt>
                  <dd>
                    {formatNumber(last.cooperation, {
                      maximumFractionDigits: 1,
                    })}
                  </dd>
                </div>
                <div>
                  <dt>
                    {zh ? "政治 · 外交信任" : "Politics · Diplomatic trust"}
                  </dt>
                  <dd>
                    {formatNumber(world.trust, { maximumFractionDigits: 1 })}
                  </dd>
                </div>
                <div>
                  <dt>
                    {zh ? "经济 · 财政承压能力" : "Economy · Fiscal capacity"}
                  </dt>
                  <dd>
                    {formatNumber(world.fiscalSpace, {
                      maximumFractionDigits: 1,
                    })}
                  </dd>
                </div>
                <div>
                  <dt>
                    {zh
                      ? "社会 · 公共服务覆盖"
                      : "Society · Public-service coverage"}
                  </dt>
                  <dd>
                    {formatNumber(world.coverage, { maximumFractionDigits: 1 })}
                  </dd>
                </div>
              </dl>
              <ScenarioChart
                points={state.points}
                world
                detail
                compare={compare}
              />
            </section>
          </div>
          <section className="lab-interventions">
            <div className="scenario-tools">
              <h2>{zh ? "注入危机或扰动" : "Scenario interventions"}</h2>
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
                  {tx(state.crisis)}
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
                        roundLimit,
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
            </div>
          </section>
          <details className="lab-optional" open>
            <summary>{zh ? "详细记录" : "Detailed records"}</summary>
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
                  .map((e) => {
                    const point = state.points[e.round];
                    const before = state.points[e.round - 1];
                    const change = (value: number, prior: number) =>
                      formatNumber(value - prior, {
                        signDisplay: "always",
                        maximumFractionDigits: 2,
                      });
                    const metrics =
                      point?.world && before
                        ? [
                            [
                              zh ? "合作度" : "Cooperation",
                              change(point.cooperation, before.cooperation),
                            ],
                            [
                              zh ? "外交信任" : "Trust",
                              change(
                                point.world.trust,
                                (before.world ?? initialWorld).trust,
                              ),
                            ],
                            [
                              zh ? "财政承压能力" : "Fiscal capacity",
                              change(
                                point.world.fiscalSpace,
                                (before.world ?? initialWorld).fiscalSpace,
                              ),
                            ],
                            [
                              zh ? "服务覆盖" : "Service coverage",
                              change(
                                point.world.coverage,
                                (before.world ?? initialWorld).coverage,
                              ),
                            ],
                          ]
                        : [];
                    return (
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
                          {e.type === "diplomacy" && metrics.length > 0 && (
                            <dl
                              className="lab-round-changes"
                              aria-label={
                                zh ? "本轮指数变化" : "Index changes this round"
                              }
                            >
                              {metrics.map(([label, value]) => (
                                <div key={label}>
                                  <dt>{label}</dt>
                                  <dd>{value}</dd>
                                </div>
                              ))}
                            </dl>
                          )}
                        </div>
                      </div>
                    );
                  })}
                {events.length === 0 && (
                  <p className="note">
                    {tx(
                      "No matching events yet. Step the simulation or adjust a parameter.",
                    )}
                  </p>
                )}
              </div>
            </section>
            {meetingDraft && (
              <section className="guided-panel">
                <h2>{meetingDraft.title} · 结算草案</h2>
                <details>
                  <summary>查看带入的决议草案</summary>
                  <p style={{ whiteSpace: "pre-wrap" }}>{meetingDraft.draft}</p>
                </details>
                <DraftProjection draft={meetingDraft.draft} />
              </section>
            )}
          </details>
        </div>
        {crisis && (
          <Modal
            title={tx("A turning point.")}
            onClose={() => setCrisis(false)}
          >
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
                      : eventType,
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
                      {
                        round: 0,
                        cooperation: 54,
                        baseline: 54,
                        stability: 72,
                      },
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
      </div>
    </Shell>
  );
}
