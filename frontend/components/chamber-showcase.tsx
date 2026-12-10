"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/lib/i18n";

const frames = [
  [
    "会议准备",
    "选择代表团",
    "在准备页选定代表国，阅读议题和背景资料。",
    "Preparation",
    "Choose a delegation",
    "Choose a country and read the agenda and background.",
  ],
  [
    "立论",
    "提交开场发言",
    "轮到你时，在会场下方输入发言，也可以使用实时字幕口述。",
    "Opening positions",
    "Submit your opening statement",
    "When called, type your statement or dictate it using live captions.",
  ],
  [
    "自由辩论",
    "举手加入发言队列",
    "先听正在发言的代表，再举手回应或提出建议。",
    "Open debate",
    "Raise your hand",
    "Listen to the current delegate, then queue to respond or make a proposal.",
  ],
  [
    "草案审阅",
    "认同草案或提出修改",
    "在审阅倒计时结束前阅读条款。修改动议获得过半支持后，可重开辩论。",
    "Draft review",
    "Accept or propose a change",
    "Read the draft before time runs out. A majority can reopen debate on an amendment.",
  ],
  [
    "正式表决",
    "投出你的一票",
    "留意投票倒计时，选择赞成、反对或弃权。",
    "Final vote",
    "Cast your ballot",
    "Watch the timer and vote in favor, against or abstain.",
  ],
  [
    "会议点评",
    "查看表决与代表点评",
    "在结算区查看票数和发言点评，也可以把草案带入实验室。",
    "Debrief",
    "Review results and feedback",
    "See the tally and delegate feedback, or take the draft into the lab.",
  ],
] as const;

const screenshots = [
  "preparation",
  "opening",
  "debate",
  "draft",
  "vote",
  "review",
] as const;

export function ChamberShowcase() {
  const { locale } = useLocale();
  const zh = locale === "zh-CN";
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const offset = zh ? 0 : 3;
  const frame = frames[current];

  useEffect(() => {
    if (!panel.current || typeof IntersectionObserver === "undefined") return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPlaying(!motion.matches);
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.25 },
    );
    observer.observe(panel.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !visible) return;
    const timer = window.setTimeout(
      () => setCurrent((index) => (index + 1) % frames.length),
      5200,
    );
    return () => window.clearTimeout(timer);
  }, [current, playing, visible]);

  return (
    <figure className="chamber-showcase" ref={panel} data-landing-reveal="up">
      <div className="chamber-showcase-scene">
        <div className="chamber-showcase-art" key={current}>
          <img
            src={`${process.env.NEXT_PUBLIC_DEMO_BASE ?? ""}/images/chamber-stages/${screenshots[current]}.png`}
            alt={
              zh
                ? `${frame[0]}阶段的站内会场界面`
                : `In-app chamber screenshot: ${frame[3]}`
            }
            loading="lazy"
            decoding="async"
          />
        </div>
        <div
          className="chamber-showcase-caption"
          key={`caption-${current}`}
          aria-live={playing ? "off" : "polite"}
        >
          <span>
            {String(current + 1).padStart(2, "0")} / 06 · {frame[offset]}
          </span>
          <h3>{frame[offset + 1]}</h3>
          <p>{frame[offset + 2]}</p>
        </div>
      </div>
      <div className="chamber-showcase-controls">
        <div
          className="chamber-showcase-phases"
          role="group"
          aria-label={zh ? "演示阶段" : "Demo stages"}
        >
          {frames.map((item, index) => (
            <button
              key={item[0]}
              type="button"
              aria-pressed={index === current}
              onClick={() => {
                setPlaying(false);
                setCurrent(index);
              }}
            >
              {item[offset]}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="chamber-showcase-play"
          aria-label={
            playing
              ? zh
                ? "暂停演示"
                : "Pause demo"
              : zh
                ? "播放演示"
                : "Play demo"
          }
          onClick={() => setPlaying(!playing)}
        >
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
      </div>
    </figure>
  );
}
