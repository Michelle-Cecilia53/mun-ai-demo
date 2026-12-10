"use client";
import { Bird, X } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { api, authError } from "@/lib/api";
import type { Conference } from "@/lib/types";
import { useLocale } from "@/lib/i18n";

const guidance: Record<
  Conference["phase"],
  { title: string; hint: string; action: string }
> = {
  Opening: {
    title: "议题准备",
    hint: "了解议题背景，想一想你的代表团希望解决什么问题。",
    action: "生成议题准备建议",
  },
  "Moderated debate": {
    title: "立论发言",
    hint: "先说清你的立场，再给出依据和一项具体提议。",
    action: "生成立论发言稿",
  },
  Caucus: {
    title: "自由辩论",
    hint: "选一个回应方式，针对当前发言说明理由、提出问题或给出替代方案。",
    action: "生成辩论回应",
  },
  Drafting: {
    title: "协同起草",
    hint: "把共识写成条款，明确谁负责、何时完成和如何检查。",
    action: "生成草案条款",
  },
  Voting: {
    title: "表决前梳理",
    hint: "读完草案，比较各选项的收益、代价和执行条件，再决定如何投票。",
    action: "生成表决参考",
  },
  Closed: {
    title: "会议复盘",
    hint: "回顾主要分歧和达成的共识，记下一项下次可以改进的做法。",
    action: "生成复盘建议",
  },
};
const styleOptions = [
  ["assertiveness", "立场坚定度", 50],
  ["cooperativeness", "合作倾向", 70],
  ["flexibility", "妥协意愿", 60],
  ["initiative", "主动性", 60],
  ["formality", "正式程度", 75],
  ["risk", "风险容忍度", 30],
] as const;

export function PeaceDove({
  conference,
  notes,
  onInsert,
  onOpenGuide,
  preview = false,
  latestStatement,
  simulatedPhase = false,
}: {
  conference?: Conference;
  notes: string;
  onOpenGuide?: () => void;
  onInsert?: (text: string) => void;
  preview?: boolean;
  latestStatement?: string;
  simulatedPhase?: boolean;
}) {
  const { locale, tx } = useLocale();
  const stage = conference && guidance[conference.phase];
  const showStance = conference?.phase === "Caucus";
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ x: number; y: number }>();
  const [text, setText] = useState("");
  const [stance, setStance] = useState("question");
  const [behavior, setBehavior] = useState<Record<string, number>>(() =>
    Object.fromEntries(styleOptions.map(([key, , value]) => [key, value])),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"demo" | "live">();
  const [history, setHistory] = useState<{ input: string; reply: string }[]>(
    [],
  );
  const drag = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
    moved: boolean;
  } | null>(null);
  const request = useRef(0);

  useLayoutEffect(() => {
    setHistory([]);
    setError("");
    setMode(undefined);
    setBusy(false);
    return () => {
      request.current += 1;
    };
  }, [conference?.id, conference?.phase]);

  async function ask() {
    if (busy || !conference) return;
    const id = ++request.current;
    const input = text.trim();
    setBusy(true);
    setError("");
    try {
      const result = preview
        ? {
            mode: "demo" as const,
            text:
              conference.phase === "Opening"
                ? `围绕「${input || conference.agenda}」准备：先说明谁受影响，再列出两项需要核实的事实，最后准备一个可执行的提议。`
                : conference.phase === "Caucus"
                  ? `${latestStatement ? `针对「${latestStatement.slice(0, 120)}」：` : ""}${input ? `结合你的思路「${input.slice(0, 120)}」：` : ""}${stance === "support" ? "说明你支持的条款、预期收益和实施条件。" : stance === "oppose" ? "指出实施难点，给出可核查的理由和一条可替代的条款。" : "追问资金从哪里来、由谁负责，以及如何审查进展。"}`
                  : conference.phase === "Voting"
                    ? `表决参考：围绕「${input || conference.agenda}」，核对方案的执行成本、预期收益和待澄清的条件，再决定是否支持。`
                    : conference.phase === "Closed"
                      ? `复盘建议：回顾「${input || conference.agenda}」中的主要分歧、回应和共识，记下一项下次可以改进的做法。`
                      : conference.phase === "Drafting"
                        ? `可编辑草案建议：建议就「${input || conference.agenda}」确定负责主体、执行期限和定期报告机制。具体期限与资金安排留待代表商定。`
                        : `主席、各位代表：关于「${input || conference.agenda}」，${behavior.assertiveness >= 65 ? "本代表团主张尽快明确可执行的承诺。" : "本代表团建议先共同厘清执行条件。"}${behavior.cooperativeness >= 60 ? "我们愿与各代表共同起草条款。" : "在承诺之前，我们希望先明确各方责任。"}${behavior.flexibility >= 60 ? "可先开展试点，再根据进展调整。" : "请在草案中明确负责主体和审查安排。"}`,
          }
        : await api<{ text: string; mode: "demo" | "live" }>(
            `/conferences/${encodeURIComponent(conference.id)}/delegate/assist`,
            {
              method: "POST",
              body: JSON.stringify({
                text: input,
                purpose: "assist",
                behavior,
                ...(simulatedPhase ? { phase: conference.phase } : {}),
                ...(showStance ? { stance } : {}),
                language: locale,
                notes: notes.slice(0, 6000),
              }),
            },
          );
      if (id !== request.current) return;
      setHistory((turns) => [...turns, { input, reply: result.text }]);
      setMode(result.mode);
      setText("");
    } catch (err) {
      if (id === request.current) setError(tx(authError(err)));
    } finally {
      if (id === request.current) setBusy(false);
    }
  }

  return (
    <div className="dove-widget">
      {open &&
        (!conference || !stage ? (
          <section className="dove-panel" aria-label="和平鸽首页向导">
            <header>
              <strong>和平鸽 · 首页向导</strong>
              <button
                type="button"
                className="icon-button"
                aria-label="关闭助手"
                onClick={() => setOpen(false)}
              >
                <X size={17} />
              </button>
            </header>
            <p className="dove-stage-hint">
              从选择模式到进入会场，跟着指引找到每个入口。
            </p>
            <button
              type="button"
              className="button navy"
              onClick={() => {
                setOpen(false);
                onOpenGuide?.();
              }}
            >
              查看首页攻略
            </button>
          </section>
        ) : (
          <section className="dove-panel" aria-label="和平鸽会议助手">
            <header>
              <strong>和平鸽 · {stage.title}</strong>
              <button
                type="button"
                className="icon-button"
                aria-label="关闭助手"
                onClick={() => setOpen(false)}
              >
                <X size={17} />
              </button>
            </header>
            {onOpenGuide && (
              <button
                type="button"
                className="button small"
                onClick={onOpenGuide}
              >
                查看会场攻略
              </button>
            )}
            {mode === "demo" && <small>内置教学示例</small>}
            <p className="dove-stage-hint">{stage.hint}</p>
            {showStance && latestStatement && (
              <p className="note" dir="auto">
                当前发言：{latestStatement.slice(0, 160)}
              </p>
            )}
            <div className="dove-history" aria-live="polite">
              {history.map(({ input, reply }, index) => (
                <div key={index}>
                  {input && (
                    <p dir="auto">
                      <strong>你：</strong>
                      {input}
                    </p>
                  )}
                  <p dir="auto">{reply}</p>
                </div>
              ))}
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void ask();
              }}
            >
              {showStance && (
                <label>
                  回应方式
                  <select
                    value={stance}
                    onChange={(e) => setStance(e.target.value)}
                  >
                    <option value="support">赞成</option>
                    <option value="question">追问</option>
                    <option value="oppose">反对</option>
                  </select>
                </label>
              )}
              <label>
                你的思路
                <textarea
                  rows={3}
                  placeholder="可以不写，你的思路会影响生成的回答"
                  maxLength={3000}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
              {error && <p role="alert">{error}</p>}
              <div className="dove-buttons">
                <button
                  type="submit"
                  className="button navy dove-generate"
                  disabled={busy}
                >
                  {busy ? "正在生成…" : stage.action}
                </button>
                {onInsert &&
                  history.length > 0 &&
                  [
                    "Opening",
                    "Moderated debate",
                    "Caucus",
                    "Drafting",
                    "Voting",
                  ].includes(conference.phase) && (
                    <button
                      className="button small"
                      type="button"
                      onClick={() => onInsert?.(history.at(-1)!.reply)}
                    >
                      {conference.phase === "Opening"
                        ? "加入准备笔记"
                        : "加入可编辑草稿"}
                    </button>
                  )}
              </div>
            </form>
            <details className="dove-tuning">
              <summary>发言参数</summary>
              {styleOptions.map(([key, label]) => (
                <label key={key}>
                  <span>
                    {label} <output>{behavior[key]}</output>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    aria-label={label}
                    value={behavior[key]}
                    onChange={(event) =>
                      setBehavior((current) => ({
                        ...current,
                        [key]: Number(event.target.value),
                      }))
                    }
                  />
                </label>
              ))}
            </details>
          </section>
        ))}
      <button
        type="button"
        className="dove-trigger"
        aria-label={
          conference ? "和平鸽会议助手，可拖动" : "和平鸽首页向导，可拖动"
        }
        aria-expanded={open}
        style={
          position
            ? {
                left: position.x,
                top: position.y,
                right: "auto",
                bottom: "auto",
              }
            : undefined
        }
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const box = e.currentTarget.getBoundingClientRect();
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            left: box.left,
            top: box.top,
            moved: false,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const start = drag.current;
          if (!start || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const dx = e.clientX - start.x,
            dy = e.clientY - start.y;
          if (!start.moved && Math.hypot(dx, dy) < 6) return;
          start.moved = true;
          setPosition({
            x: Math.max(0, Math.min(innerWidth - 56, start.left + dx)),
            y: Math.max(0, Math.min(innerHeight - 56, start.top + dy)),
          });
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onClick={(e) => {
          if (e.detail === 0 || !drag.current?.moved) setOpen(!open);
          drag.current = null;
        }}
      >
        <Bird size={29} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </div>
  );
}
