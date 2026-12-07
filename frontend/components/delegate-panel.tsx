"use client";

import { useEffect, useState } from "react";
import { Download, FlaskConical, Send } from "lucide-react";
import { api, authError } from "@/lib/api";
import { useLocale } from "@/lib/i18n";
import { downloadFile } from "@/lib/repository";
import { Label } from "./ui";

const controls = {
  assertiveness: "Assertiveness",
  cooperativeness: "Cooperation tendency",
  flexibility: "Compromise willingness",
  initiative: "Strategic initiative",
  formality: "Diplomatic formality",
  risk: "Risk tolerance",
} as const;
type Behavior = Record<keyof typeof controls, number>;
const actions: Record<string, string> = {
  opening: "Opening statement",
  speech: "Formal speech",
  reply: "Reply to a delegate",
  clarify: "Request clarification",
  defend: "Defend national position",
  offer: "Negotiation offer",
  amendment: "Amendment proposal",
  vote: "Voting recommendation",
};
const criteria = {
  policy: "National policy consistency",
  style: "Diplomatic style",
  negotiation: "Negotiation quality",
  accuracy: "Factual accuracy",
  procedure: "Procedural correctness",
} as const;
type Scores = Record<keyof typeof criteria, number>;
const defaultScores: Scores = {
  policy: 3,
  style: 3,
  negotiation: 3,
  accuracy: 3,
  procedure: 3,
};
type Source = {
  id: string;
  title: string;
  publisher: string;
  url: string;
  summary: string;
};
type Turn = {
  id: string;
  created_at: number;
  input: string;
  phase: string;
  scenario: string;
  result: {
    text: string;
    summary: string;
    action: string;
    next_action: string;
    mode: "demo" | "live";
    sources: Source[];
  };
  review: null | {
    scores: Scores;
    comment: string;
    preferred_over: string | null;
  };
};
type DelegateState = {
  identity: {
    country: string;
    committee: string;
    agenda: string;
    official_positions: string[];
    sources: Source[];
  };
  behavior: Behavior;
  presets: Record<string, Behavior>;
  actions: string[];
  mode: "demo" | "live";
  history: Turn[];
};

export function DelegatePanel({
  id,
  phase,
  notes,
  setupOnly = false,
  onSetupSaved,
}: {
  id: string;
  phase: string;
  notes: string;
  setupOnly?: boolean;
  onSetupSaved?: (behavior: Behavior) => void;
}) {
  const { tx, locale, formatNumber } = useLocale();
  const endpoint = `/conferences/${encodeURIComponent(id)}/delegate`;
  const [state, setState] = useState<DelegateState | null>(null);
  const [behavior, setBehavior] = useState<Behavior | null>(null);
  const [preset, setPreset] = useState("");
  const [action, setAction] = useState("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState("");
  const [scores, setScores] = useState<Scores>(defaultScores);
  const [comment, setComment] = useState("");
  const [preferred, setPreferred] = useState("");
  const turn = state?.history.find((item) => item.id === selected);
  const alternatives =
    state?.history.filter(
      (item) => item.scenario === turn?.scenario && item.id !== selected,
    ) ?? [];

  function choose(item?: Turn) {
    setSelected(item?.id ?? "");
    setScores(item?.review?.scores ?? defaultScores);
    setComment(item?.review?.comment ?? "");
    setPreferred(item?.review?.preferred_over ?? "");
  }

  useEffect(() => {
    let active = true;
    setState(null);
    setError("");
    api<DelegateState>(endpoint)
      .then((value) => {
        if (!active) return;
        setState(value);
        setBehavior(value.behavior);
        setPreset(
          Object.entries(value.presets).find(([, b]) =>
            Object.keys(controls).every(
              (k) =>
                b[k as keyof Behavior] === value.behavior[k as keyof Behavior],
            ),
          )?.[0] ?? "",
        );
        setAction(value.actions[0] ?? "");
        choose(value.history[0]);
      })
      .catch((e) => {
        if (active) setError(authError(e));
      });
    return () => {
      active = false;
    };
  }, [endpoint, phase]);

  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    setError("");
    try {
      await task();
    } catch (e) {
      setError(authError(e));
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    await api(endpoint, { method: "PUT", body: JSON.stringify(behavior) });
  }
  async function generate(repeat?: Turn) {
    await run(async () => {
      if (!repeat) await save();
      const item = await api<Turn>(endpoint + "/turns", {
        method: "POST",
        body: JSON.stringify({
          action: repeat?.result.action ?? action,
          text: input,
          language: locale,
          notes,
          repeat_id: repeat?.id,
        }),
      });
      setState((current) =>
        current ? { ...current, history: [item, ...current.history] } : current,
      );
      choose(item);
      if (!repeat) setInput("");
    });
  }

  const Settings = setupOnly ? "section" : "aside";
  return (
    <section className="delegate-workbench" aria-busy={busy}>
      {error && (
        <p role="alert" className="field-error">
          {tx(error)}
        </p>
      )}
      {!state || !behavior ? (
        !error && <p>{tx("Loading your private workspace…")}</p>
      ) : (
        <>
          <Settings className="panel delegate-settings">
            <Label>{tx("Delegate configuration")}</Label>
            <h2>{state.identity.country}</h2>
            <p>
              {tx(state.identity.committee)} · {tx(state.identity.agenda)}
            </p>
            <p className="pill">
              <FlaskConical size={13} />
              {tx(state.mode === "demo" ? "Rule-based demo" : "Live model")}
            </p>
            <details>
              <summary>{tx("Evidence and past commitments")}</summary>
              {state.identity.official_positions.length === 0 && (
                <p>
                  {tx(
                    "No verified national position is available for this agenda.",
                  )}
                </p>
              )}
              {state.identity.official_positions.map((position) => (
                <p key={position} lang="en" dir="auto">
                  {position}
                </p>
              ))}
              {state.identity.sources.map((source) => (
                <p key={source.id}>
                  <a href={source.url} target="_blank" rel="noreferrer">
                    {source.title} ↗
                  </a>
                </p>
              ))}
            </details>
            <label className="field">
              {tx("Diplomatic style")}
              <select
                value={preset}
                disabled={busy}
                onChange={(e) => {
                  setPreset(e.target.value);
                  if (e.target.value)
                    setBehavior(state.presets[e.target.value]);
                }}
              >
                <option value="">{tx("Custom")}</option>
                {Object.keys(state.presets).map((name) => (
                  <option key={name} value={name}>
                    {tx(name)}
                  </option>
                ))}
              </select>
            </label>
            {Object.entries(controls).map(([key, label]) => (
              <label key={key} className="delegate-slider">
                <span>
                  {tx(label)}{" "}
                  <output>
                    {formatNumber(behavior[key as keyof Behavior])}
                  </output>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={behavior[key as keyof Behavior]}
                  disabled={busy}
                  onChange={(e) => {
                    setPreset("");
                    setBehavior({ ...behavior, [key]: Number(e.target.value) });
                  }}
                />
              </label>
            ))}
            <button
              className="button small"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await save();
                  if (behavior) onSetupSaved?.(behavior);
                  setStatus("Configuration saved.");
                })
              }
            >
              {tx("Save configuration")}
            </button>
          </Settings>
          {setupOnly && status && <p role="status">{tx(status)}</p>}
          {!setupOnly && (
            <div className="delegate-content">
              <form
                className="panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  void generate();
                }}
              >
                <Label>{tx("AI delegate")}</Label>
                <h2>
                  {tx("Meeting phase")} · {tx(phase)}
                </h2>
                <label className="field">
                  {tx("Diplomatic action")}
                  <select
                    value={action}
                    disabled={busy || !state.actions.length}
                    onChange={(e) => setAction(e.target.value)}
                  >
                    {!state.actions.length && (
                      <option value="">{tx("Closed")}</option>
                    )}
                    {state.actions.map((value) => (
                      <option key={value} value={value}>
                        {tx(actions[value])}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  {tx("Statement or proposal")}
                  <textarea
                    dir="auto"
                    rows={3}
                    maxLength={3000}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                  />
                </label>
                <p className="note">
                  {tx(
                    state.mode === "demo"
                      ? "Demo responses are scripted in English."
                      : "Live generation sends your input and recent conference context to the configured provider.",
                  )}
                </p>
                <button
                  type="submit"
                  className="button navy"
                  disabled={busy || !action}
                >
                  <Send size={14} />
                  {tx(busy ? "Generating…" : "Generate response")}
                </button>
              </form>
              {!!state.history.length && (
                <section className="panel">
                  <label className="field">
                    {tx("Delegate history")}
                    <select
                      value={selected}
                      onChange={(e) =>
                        choose(
                          state.history.find(
                            (item) => item.id === e.target.value,
                          ),
                        )
                      }
                    >
                      {state.history.map((item, i) => (
                        <option key={item.id} value={item.id}>
                          {formatNumber(state.history.length - i)} ·{" "}
                          {tx(actions[item.result.action])} · {tx(item.phase)}
                        </option>
                      ))}
                    </select>
                  </label>
                  {turn && (
                    <>
                      <Label>
                        {tx(
                          turn.result.mode === "demo"
                            ? "Rule-based demo"
                            : "Live model",
                        )}
                      </Label>
                      {turn.input && (
                        <p className="note" dir="auto">
                          {turn.input}
                        </p>
                      )}
                      <p className="delegate-response" dir="auto">
                        {turn.result.text}
                      </p>
                      <p dir="auto">
                        <strong>{tx("Decision summary")}</strong>{" "}
                        {turn.result.summary}
                      </p>
                      <p dir="auto">
                        <strong>{tx("Suggested next action")}</strong>{" "}
                        {turn.result.next_action}
                      </p>
                      {turn.result.sources.map((source) => (
                        <p key={source.id}>
                          <a href={source.url} target="_blank" rel="noreferrer">
                            {source.publisher} · {source.title} ↗
                          </a>
                        </p>
                      ))}
                      <button
                        className="button small"
                        disabled={busy || turn.phase !== phase}
                        onClick={() => void generate(turn)}
                      >
                        {tx("Generate comparison")}
                      </button>
                      {alternatives.length > 0 && (
                        <details>
                          <summary>{tx("Compare responses")}</summary>
                          {alternatives.map((item) => (
                            <p key={item.id} dir="auto">
                              {item.result.text}
                            </p>
                          ))}
                        </details>
                      )}
                      <form
                        className="delegate-review"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void run(async () => {
                            const reviewed = await api<Turn>(
                              `${endpoint}/turns/${turn.id}/review`,
                              {
                                method: "PUT",
                                body: JSON.stringify({
                                  scores,
                                  comment,
                                  preferred_over: preferred || null,
                                }),
                              },
                            );
                            setState((current) =>
                              current
                                ? {
                                    ...current,
                                    history: current.history.map((item) =>
                                      item.id === reviewed.id ? reviewed : item,
                                    ),
                                  }
                                : current,
                            );
                            setStatus("Review saved.");
                          });
                        }}
                      >
                        <Label>{tx("Human review")}</Label>
                        <div className="delegate-ratings">
                          {Object.entries(criteria).map(([key, label]) => (
                            <label key={key}>
                              {tx(label)}
                              <select
                                value={scores[key as keyof Scores]}
                                onChange={(e) =>
                                  setScores({
                                    ...scores,
                                    [key]: Number(e.target.value),
                                  })
                                }
                              >
                                {[1, 2, 3, 4, 5].map((n) => (
                                  <option key={n} value={n}>
                                    {formatNumber(n)}
                                  </option>
                                ))}
                              </select>
                            </label>
                          ))}
                        </div>
                        {!!alternatives.length && (
                          <label className="field">
                            {tx("Prefer this response over")}
                            <select
                              value={preferred}
                              onChange={(e) => setPreferred(e.target.value)}
                            >
                              <option value="">{tx("No preference")}</option>
                              {alternatives.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.result.text.slice(0, 70)}…
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        <label className="field">
                          {tx("Review notes")}
                          <textarea
                            dir="auto"
                            rows={2}
                            maxLength={1000}
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                          />
                        </label>
                        <button
                          type="submit"
                          className="button navy small"
                          disabled={busy}
                        >
                          {tx("Save review")}
                        </button>
                      </form>
                    </>
                  )}
                  <button
                    className="button small"
                    disabled={
                      busy || !state.history.some((item) => item.review)
                    }
                    onClick={() =>
                      void run(async () => {
                        if (process.env.NEXT_PUBLIC_STATIC_DEMO === "1") {
                          downloadFile(
                            "mun-delegate-reviewed.jsonl",
                            state.history
                              .filter((item) => item.review)
                              .map((item) => JSON.stringify(item))
                              .join("\n"),
                            "application/x-ndjson",
                          );
                          return;
                        }
                        const response = await fetch(
                          `/api/v1${endpoint}/export`,
                          { cache: "no-store" },
                        );
                        if (!response.ok) throw Error("Export failed");
                        downloadFile(
                          "mun-delegate-reviewed.jsonl",
                          await response.text(),
                          "application/x-ndjson",
                        );
                      })
                    }
                  >
                    <Download size={14} />
                    {tx("Export reviewed interactions")}
                  </button>
                </section>
              )}
              {status && <p role="status">{tx(status)}</p>}
            </div>
          )}
        </>
      )}
    </section>
  );
}
