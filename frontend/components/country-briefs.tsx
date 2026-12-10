"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { climateBriefs } from "@/lib/country-briefs";
import type { Locale } from "@/lib/locales";
import { PreviewFlag } from "./preview-flag";

export function CountryBriefs({
  countries,
  agenda,
  locale,
  conferenceId,
}: {
  countries: { code: string; name: string }[];
  agenda: string;
  locale: Locale;
  conferenceId?: string;
}) {
  const zh = locale === "zh-CN";
  const rail = useRef<HTMLDivElement>(null);
  const [choice, setChoice] = useState("");
  const [results, setResults] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const country = countries.find(({ code }) => code === choice);
  const brief = /climate|flood|气候|洪涝/i.test(agenda)
    ? climateBriefs[choice]
    : undefined;
  const entries = brief?.[zh ? "zh" : "en"];
  const labels = zh
    ? ["历史背景", "过去的政策或立场", "当前情形与待核实问题"]
    : [
        "Historical background",
        "Past policies or positions",
        "Current context and what to verify",
      ];

  function scroll(direction: number) {
    const panel = rail.current;
    if (!panel) return;
    panel.scrollBy({
      left: direction * panel.clientWidth * 0.73,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }

  async function organize() {
    if (!country || !conferenceId || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await api<{ text: string; mode: "live" | "demo" }>(
        `/conferences/${encodeURIComponent(conferenceId)}/delegate/assist`,
        {
          method: "POST",
          body: JSON.stringify({
            purpose: "country_brief",
            phase: "Opening",
            language: locale,
            text: `${country.name} (${choice})`,
            notes: JSON.stringify({
              agenda,
              verifiedBackground: entries,
              source: brief?.source,
            }).slice(0, 6000),
          }),
        },
      );
      if (result.mode === "live")
        setResults((previous) => ({ ...previous, [choice]: result.text }));
      else
        setError(
          zh
            ? "当前使用内置资料，AI 整理需要连接模型。"
            : "Built-in references are available. AI synthesis requires a connected model.",
        );
    } catch {
      setError(
        zh
          ? "暂时无法生成 AI 摘要，请先查看下方来源。"
          : "The AI brief is unavailable. You can still use the sources below.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="country-briefs"
      aria-label={zh ? "各国调研资料" : "Country research briefs"}
    >
      <h3>{zh ? "各国调研资料" : "Country research briefs"}</h3>
      <p>
        {zh
          ? "左右滑动浏览，点击各国国旗查看历史背景、过去政策和当前调研重点。"
          : "Swipe to browse. Select a flag to see the country's history, past policy and current research priorities."}
      </p>
      <div className="country-brief-nav">
        <button
          type="button"
          className="icon-button"
          aria-label={zh ? "向左浏览国家" : "Scroll countries left"}
          onClick={() => scroll(-1)}
        >
          <ChevronLeft size={22} />
        </button>
        <div className="country-brief-rail" ref={rail}>
          {countries.map(({ code, name }) => (
            <button
              type="button"
              className="country-brief-flag"
              key={code}
              aria-pressed={choice === code}
              aria-controls="country-brief-content"
              onClick={() => {
                setChoice(code);
                setError("");
              }}
            >
              <PreviewFlag country={code} />
              <span>{name}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label={zh ? "向右浏览国家" : "Scroll countries right"}
          onClick={() => scroll(1)}
        >
          <ChevronRight size={22} />
        </button>
      </div>
      <div id="country-brief-content" aria-live="polite">
        {country && (
          <article className="country-brief-content">
            <h4>{country.name}</h4>
            {entries ? (
              <dl>
                {entries.map((entry, index) => (
                  <div key={labels[index]}>
                    <dt>{labels[index]}</dt>
                    <dd>{entry}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>
                {zh
                  ? "本议题暂无预置国别摘要。请查阅原始资料，核对各国过去的公开声明和最新政策日期。"
                  : "No prewritten brief is available for this agenda. Check the original sources for past statements and current policy dates."}
              </p>
            )}
            {conferenceId && (
              <button
                className="button navy"
                type="button"
                onClick={() => void organize()}
                disabled={busy}
              >
                {busy
                  ? zh
                    ? "整理中…"
                    : "Preparing…"
                  : zh
                    ? "请 AI 按本会议议题梳理"
                    : "Ask AI to organize this brief for the agenda"}
              </button>
            )}
            {results[choice] && (
              <p className="country-brief-ai">{results[choice]}</p>
            )}
            {error && <p role="status">{error}</p>}
            <ul className="country-brief-sources">
              {brief && (
                <li>
                  <a href={brief.source} target="_blank" rel="noreferrer">
                    {zh
                      ? "国别政策或风险资料"
                      : "Country policy or risk source"}
                  </a>
                </li>
              )}
              <li>
                <a
                  href="https://unfccc.int/adaptation_country_portal"
                  target="_blank"
                  rel="noreferrer"
                >
                  {zh
                    ? "联合国气候适应国别资料"
                    : "UNFCCC country adaptation profiles"}
                </a>
              </li>
              <li>
                <a
                  href="https://documents.un.org/"
                  target="_blank"
                  rel="noreferrer"
                >
                  {zh ? "联合国正式文件" : "United Nations official documents"}
                </a>
              </li>
            </ul>
          </article>
        )}
      </div>
    </section>
  );
}
