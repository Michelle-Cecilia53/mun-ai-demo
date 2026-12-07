"use client";
import { useLocale } from "@/lib/i18n";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Download,
  FileText,
  Search,
  ExternalLink,
  GitBranch,
} from "lucide-react";
import { Shell } from "./shell";
import { Label, Nation } from "./ui";
import { countries } from "@/lib/data";
import { useDemo } from "@/lib/store";
import { downloadFile } from "@/lib/repository";
import { conferencePath } from "@/lib/conference-flow";
import dynamic from "next/dynamic";
const ScenarioChart = dynamic(
  () => import("./scenario-chart").then((m) => m.ScenarioChart),
  {
    ssr: false,
    loading: ChartLoading,
  },
);
function ChartLoading() {
  const { tx } = useLocale();
  return (
    <div className="scenario-chart" aria-label={tx("Loading scenario chart")} />
  );
}
import { voteResult } from "@/lib/simulation";
export function Research() {
  const { tx, locale, formatNumber } = useLocale();

  const { state, update, notify } = useDemo(),
    [tab, setTab] = useState("Country notebook"),
    [selected, setSelected] = useState("KEN"),
    [conference, setConference] = useState<string | null>(null),
    [query, setQuery] = useState(""),
    [paper, setPaper] = useState(state.paper);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("country");
    setConference(params.get("conference"));
    if (id && countries.some((c) => c.id === id)) setSelected(id);
  }, []);
  const withinConference = Boolean(
    conference && conference === state.activeConferenceId,
  );
  const savedPaper = withinConference
    ? (state.proceedings.briefing ?? "")
    : state.paper;
  useEffect(() => setPaper(savedPaper), [savedPaper]);
  const country = countries.find((c) => c.id === selected)!,
    result = voteResult(state.votes),
    last = state.points.at(-1)!;
  return (
    <Shell>
      <div className="page-heading">
        <div>
          <h1>{tx("Research")}</h1>
        </div>
        <div className="heading-actions">
          {conference &&
            state.conferences.some((item) => item.id === conference) && (
              <Link
                className="button navy"
                href={conferencePath(conference, "briefing")}
              >
                {tx("Return to preparation")}
              </Link>
            )}
          <button
            className="button"
            onClick={() =>
              downloadFile(
                "MUN-AI-research-report.json",
                JSON.stringify(
                  {
                    disclosure:
                      "Browser-local educational demonstration. Profiles are simulated assumptions. No real-world forecasts.",
                    country,
                    metrics: {
                      statements: state.messages.length,
                      offers: state.offers.length,
                      acceptedAgreements: state.offers.filter(
                        (o) => o.status === "accepted",
                      ).length,
                      voting: result,
                    },
                    experiment: {
                      seed: state.seed,
                      rounds: state.round,
                      parameters: state.agents,
                      outcomes: state.points,
                      events: state.events,
                    },
                  },
                  null,
                  2,
                ),
              )
            }
          >
            <Download size={14} />
            {tx("Export report")}
          </button>
        </div>
      </div>
      <div
        className="tabs"
        role="tablist"
        aria-label={tx("Research workspace")}
      >
        {["Country notebook", "Position paper", "Results & analysis"].map(
          (t) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              className={tab === t ? "active" : ""}
              onClick={() => setTab(t)}
            >
              {tx(t)}
            </button>
          ),
        )}
      </div>
      {tab === "Country notebook" && (
        <div className="research-layout">
          <aside className="research-index">
            <Label>{tx("Country index")}</Label>
            <label className="search-input">
              <Search size={13} />
              <input
                placeholder={tx("Find a delegation")}
                aria-label={tx("Search country profiles")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <div>
              {countries
                .filter((c) =>
                  c.name.toLowerCase().includes(query.toLowerCase()),
                )
                .map((c) => (
                  <button
                    className={selected === c.id ? "selected" : ""}
                    onClick={() => setSelected(c.id)}
                    key={c.id}
                  >
                    <Nation id={c.id} color={c.color} size="small" />
                    <span>{c.name}</span>
                    <Chevron country={selected === c.id} />
                  </button>
                ))}
              {!countries.some((c) =>
                c.name.toLowerCase().includes(query.toLowerCase()),
              ) && <p className="note">{tx("No matching delegations.")}</p>}
            </div>
            <div className="research-index-note">
              <FileText size={16} />
              <p>
                {tx(
                  "Profiles are illustrative policy assumptions created for this educational scenario.",
                )}
              </p>
            </div>
          </aside>
          <article className="country-notebook">
            <div className="notebook-topline">
              <span>
                {tx("COUNTRY BRIEF / ")}
                {country.id}
              </span>
              <span>{tx("CLIMATE RESILIENCE")}</span>
            </div>
            <div className="country-title">
              <div>
                <span>{tx(country.region)}</span>
                <h2>
                  {country.name}
                  <em>{tx("at the table.")}</em>
                </h2>
              </div>
              <Nation id={country.id} color={country.color} size="large" />
            </div>
            <p className="notebook-lead">
              {tx("Every position has a context.")}
              <br />
              {tx("Start by understanding the interests behind it.")}
            </p>
            <div className="notebook-assumption">
              <span className="pill gold">{tx("Simulated profile")}</span>
              <p>
                {tx(
                  "This is an educational role-play, not a verified statement of current national policy.",
                )}
              </p>
            </div>
            <section>
              <Label>{tx("01 / Core objective")}</Label>
              <h3>{tx("A position to work from.")}</h3>
              <p>{tx(country.priority)}</p>
            </section>
            <section>
              <Label>{tx("02 / Negotiation map")}</Label>
              <h3>{tx("Where common ground might emerge.")}</h3>
              <p>
                {tx(
                  "Explore a shared adaptation framework with delegations that value practical implementation. Ask how transparent reporting can coexist with nationally determined priorities.",
                )}
              </p>
              <div className="alignment-list">
                {countries
                  .filter((c) => c.id !== selected)
                  .slice(0, 3)
                  .map((c) => (
                    <div key={c.id}>
                      <Nation id={c.id} color={c.color} size="small" />
                      <span>{c.name}</span>
                      <span>
                        {c.cooperation > 70
                          ? tx("Potential partner")
                          : tx("Explore safeguards")}
                      </span>
                    </div>
                  ))}
              </div>
            </section>
            <section>
              <Label>{tx("03 / Questions to take to the chamber")}</Label>
              <ol className="research-questions">
                <li>
                  {tx(
                    "What would make this proposal implementable for your delegation?",
                  )}
                </li>
                <li>
                  {tx(
                    "Which safeguards are essential, and which details are negotiable?",
                  )}
                </li>
                <li>
                  {tx("What evidence would strengthen a shared commitment?")}
                </li>
              </ol>
            </section>
            <Link className="button navy" href="/conference">
              {tx("Bring your perspective to the chamber")}
              <ArrowRight size={14} />
            </Link>
          </article>
          <aside className="research-reading">
            <Label>{tx("Read beyond the brief")}</Label>
            <h3>
              {tx("A stronger argument")}
              <br />
              {tx("has a source.")}
            </h3>
            <p>
              {tx(
                "Use primary sources to verify facts before making a claim. These links are background reading; they do not substantiate the simulated profiles.",
              )}
            </p>
            {[
              {
                title: "The Paris Agreement",
                org: "UNFCCC",
                href: "https://unfccc.int/process-and-meetings/the-paris-agreement",
              },
              {
                title: "Sustainable Development Goals",
                org: "UNITED NATIONS",
                href: "https://sdgs.un.org/goals",
              },
              {
                title: "Climate adaptation",
                org: "UN ENVIRONMENT PROGRAMME",
                href: "https://www.unep.org/topics/climate-action/adaptation",
              },
            ].map((x) => (
              <a href={x.href} target="_blank" rel="noreferrer" key={x.href}>
                <span>{tx(x.org)}</span>
                <strong>{tx(x.title)}</strong>
                <ExternalLink size={13} />
              </a>
            ))}
            <div className="evidence-check">
              <Label>{tx("Evidence checklist")}</Label>
              <p>
                {tx("Who published it?")}
                <br />
                {tx("When was it updated?")}
                <br />
                {tx("Does it support your claim?")}
                <br />
                {tx("What remains uncertain?")}
              </p>
            </div>
          </aside>
        </div>
      )}
      {tab === "Position paper" && (
        <div className="paper-workspace">
          <div className="document-toolbar">
            <div>
              <Label>{tx("Your working position")}</Label>
              <p>{tx("Editable outline · Account storage")}</p>
            </div>
            <div className="button-row">
              <button
                className="button small"
                onClick={() =>
                  downloadFile("MUN-AI-position-paper.txt", paper, "text/plain")
                }
              >
                <Download size={13} />
                {tx("Export paper")}
              </button>
              <button
                className="button navy small"
                onClick={() => {
                  update((s) =>
                    withinConference && s.activeConferenceId === conference
                      ? {
                          ...s,
                          proceedings: {
                            ...s.proceedings,
                            briefing: paper.slice(0, 12000),
                          },
                        }
                      : { ...s, paper },
                  );
                  notify(tx("Position paper saved to your workspace."));
                }}
              >
                <Check size={13} />
                {tx("Save paper")}
              </button>
            </div>
          </div>
          <div className="paper-layout">
            <textarea
              dir="auto"
              className="resolution-editor"
              aria-label={tx("Position paper")}
              value={paper}
              onChange={(e) => setPaper(e.target.value)}
            />
            <aside className="paper-guidance">
              <Label>{tx("Make your case")}</Label>
              <h3>{tx("Clarity is a diplomatic advantage.")}</h3>
              <p>
                {tx(
                  "Begin with the problem. Explain your delegation’s interests. Offer a practical path forward.",
                )}
              </p>
              <div className="divider" />
              <Label>{tx("A useful structure")}</Label>
              <ol>
                <li>{tx("The shared challenge")}</li>
                <li>{tx("Your delegation’s priorities")}</li>
                <li>{tx("Evidence and past commitments")}</li>
                <li>{tx("Concrete proposals")}</li>
              </ol>
              <button
                className="button full"
                onClick={() => {
                  setPaper(
                    (p) =>
                      p +
                      tx(
                        "\n\nAdditional talking points — {{country}}\n\n{{priority}}\n\nEvidence needed: Find and cite a primary policy source.\n\nPossible compromise: Pair national implementation flexibility with shared public reporting.",
                        {
                          country: country.name,
                          priority: tx(country.priority),
                        },
                      ),
                  );
                  notify(tx("Simulated talking points added for your review."));
                }}
              >
                <PlusIcon />
                {tx("Add outline suggestions")}
              </button>
              <p className="note">
                {tx(
                  "Rule-based suggestions. Check factual claims and edit before use.",
                )}
              </p>
            </aside>
          </div>
        </div>
      )}
      {tab === "Results & analysis" && (
        <section className="results-workspace">
          <div className="results-intro">
            <div>
              <Label>{tx("A record of choices")}</Label>
              <h2>
                {tx("What the conversation")}
                <br />
                <em>{tx("made possible.")}</em>
              </h2>
              <p>
                {tx("These indicators reflect your local demo activity.")}
                <br />
                {tx("They measure participation, not diplomatic merit.")}
              </p>
            </div>
            <div className="results-stat">
              <strong>
                {state.messages.length.toString().padStart(2, "0")}
              </strong>
              <span>{tx("statements recorded")}</span>
            </div>
            <div className="results-stat">
              <strong>
                {state.offers
                  .filter((o) => o.status === "accepted")
                  .length.toString()
                  .padStart(2, "0")}
              </strong>
              <span>{tx("accepted local agreements")}</span>
            </div>
          </div>
          <div className="results-grid">
            <section>
              <div className="section-heading">
                <h3>{tx("A question of cooperation.")}</h3>
                <span>
                  {tx("SEED ")}
                  {state.seed}
                </span>
              </div>
              <ScenarioChart points={state.points} />
              <div className="chart-legend">
                <span>
                  <i />
                  {tx("Your scenario")}
                </span>
                <span>
                  <i />
                  {tx("Illustrative baseline")}
                </span>
              </div>
              <div className="outcome-summary">
                <p>
                  <strong>
                    {formatNumber(Number(last.cooperation.toFixed(1)), {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                    %
                  </strong>
                  <span>{tx("Cooperation index")}</span>
                </p>
                <p>
                  <strong>
                    {formatNumber(Number(last.stability.toFixed(1)), {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                    %
                  </strong>
                  <span>{tx("Environmental stability")}</span>
                </p>
                <p>
                  <strong>{state.round}</strong>
                  <span>{tx("Simulated rounds")}</span>
                </p>
              </div>
              <p className="note">
                {tx(
                  "A simplified rule-based model. Outcomes are hypothetical and must not be interpreted as geopolitical predictions.",
                )}
              </p>
            </section>
            <section className="results-voting">
              <Label>{tx("Resolution vote")}</Label>
              <h3>
                {tx("Every position")}
                <br />
                {tx("counts.")}
              </h3>
              <div className="result-vote-total">
                {result.favor}
                <span>{tx("of 6 in favor")}</span>
              </div>
              <div className="result-vote-strip">
                {Array.from({ length: 6 }, (_, i) => (
                  <i
                    key={i}
                    className={
                      i < result.favor
                        ? "favor"
                        : i < result.favor + result.against
                          ? "against"
                          : i < result.cast
                            ? "abstain"
                            : ""
                    }
                  />
                ))}
              </div>
              <p>
                {result.cast === 0
                  ? tx("No votes recorded yet.")
                  : result.passed
                    ? tx("The configured passage threshold has been reached.")
                    : tx(
                        "The configured passage threshold has not been reached.",
                      )}
              </p>
              <span className="note">
                {tx(
                  "Passage: more than ⅔ of all 6 eligible delegations. At least 5 votes in favor.",
                )}
              </span>
              <Link href="/conference" className="text-link">
                {tx("Review the resolution")}
                <ArrowRight size={14} />
              </Link>
            </section>
          </div>
          <section className="reflection-section">
            <Label>{tx("Reflection, not a ranking")}</Label>
            <h3>{tx("The most useful question is what comes next.")}</h3>
            <div>
              <p>
                <strong>{tx("Listen for interests.")}</strong>{" "}
                {tx(
                  "Which statement changed how you understood another delegation’s position?",
                )}
              </p>
              <p>
                <strong>{tx("Make a concrete offer.")}</strong>{" "}
                {tx(
                  "Can you translate a shared principle into an actionable clause?",
                )}
              </p>
              <p>
                <strong>{tx("Check the evidence.")}</strong>{" "}
                {tx(
                  "Which claims still need a reliable source before your next session?",
                )}
              </p>
            </div>
          </section>
        </section>
      )}
    </Shell>
  );
}
function Chevron({ country }: { country: boolean }) {
  return country ? <ArrowRight size={12} /> : null;
}
function PlusIcon() {
  return <span aria-hidden="true">+</span>;
}
