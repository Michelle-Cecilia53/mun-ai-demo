"use client";
import { Bird, X } from "lucide-react";
import { useRef, useState } from "react";
import { api, authError } from "@/lib/api";
import type { Conference } from "@/lib/types";
import { useLocale } from "@/lib/i18n";

const guidance: Record<Conference["phase"], string> = {
  Opening: "议题准备",
  "Moderated debate": "发言大纲",
  Caucus: "磋商论点",
  Drafting: "协同起草",
  Voting: "梳理表决取舍",
  Closed: "会议复盘",
};

export function PeaceDove({
  conference,
  notes,
  onInsert,
  preview = false,
}: {
  conference: Conference;
  notes: string;
  onInsert?: (text: string) => void;
  preview?: boolean;
}) {
  const { locale, tx } = useLocale();
  const practice = conference.mode === "practice";
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ x: number; y: number }>();
  const [text, setText] = useState("");
  const [stance, setStance] = useState("question");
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

  async function ask() {
    if (busy || (practice && !text.trim())) return;
    const id = ++request.current;
    const input = text.trim();
    setBusy(true);
    setError("");
    try {
      const result = preview
        ? {
            mode: "demo" as const,
            text: practice
              ? "练习对手：你的提案需要哪些资源？能否提出一项可检验的结果？"
              : conference.phase === "Opening"
                ? "先梳理议题背景、各方利益，以及需要核实的事实。"
                : "请明确立场、依据和可执行的下一步。",
          }
        : await api<{ text: string; mode: "demo" | "live" }>(
            `/conferences/${encodeURIComponent(conference.id)}/delegate/assist`,
            {
              method: "POST",
              body: JSON.stringify({
                text: input,
                stance,
                language: locale,
                notes: notes.slice(0, 6000),
                history: practice
                  ? history
                      .slice(-4)
                      .flatMap((turn) => [
                        { user: turn.input },
                        { assistant: turn.reply },
                      ])
                  : [],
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
      {open && (
        <section className="dove-panel" aria-label="和平鸽会议助手">
          <header>
            <strong>
              和平鸽 · {practice ? "自由辩论练习" : guidance[conference.phase]}
            </strong>
            <button
              type="button"
              className="icon-button"
              aria-label="关闭助手"
              onClick={() => setOpen(false)}
            >
              <X size={17} />
            </button>
          </header>
          {mode === "demo" && <small>内置教学示例</small>}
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
            {!practice && conference.phase === "Caucus" && (
              <label>
                立场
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
              {practice ? "你的论点" : "你的想法（可选）"}
              <textarea
                rows={3}
                maxLength={3000}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <div className="dove-buttons">
              <button
                className="button navy small"
                disabled={busy || (practice && !text.trim())}
              >
                {busy
                  ? "正在生成…"
                  : practice
                    ? "发表论点"
                    : "获取当前阶段建议"}
              </button>
              {!practice &&
                onInsert &&
                history.length > 0 &&
                ["Moderated debate", "Caucus", "Drafting"].includes(
                  conference.phase,
                ) && (
                  <button
                    className="button small"
                    type="button"
                    onClick={() => onInsert?.(history.at(-1)!.reply)}
                  >
                    加入可编辑草稿
                  </button>
                )}
            </div>
          </form>
        </section>
      )}
      <button
        type="button"
        className="dove-trigger"
        aria-label="和平鸽会议助手，可拖动"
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
