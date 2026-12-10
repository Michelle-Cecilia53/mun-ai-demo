"use client";

import { useEffect, useRef, useState } from "react";

type GuideStep = { title: string; body: string; target?: string };

const lobby: GuideStep = {
  title: "会前准备",
  body: "进入会场后，左右滑动「各国调研资料」，点击国旗查看历史、过去政策和当前调研重点。然后在「我的准备笔记」里整理立场、证据和提议。可以请右下角的和平鸽列出调研问题或梳理提纲。准备好后再进入立论。真人会议中可从左下角卷宗随时打开和修改笔记。",
};
const progress: GuideStep = {
  title: "顶部 · 会议流程与计时",
  body: "标题下方的流程条显示当前阶段与各阶段用时。会场上方的倒计时显示当前发言或辩论还有多久。个人练习和 AI 观摩可点阶段切换，并选择继续或重新计时。",
  target: ".guided-progress",
};
const participation: GuideStep[] = [
  {
    title: "会场中央 · 立论与字幕",
    body: "中央显示正在发言的代表。轮到你时，在下方输入发言并提交，或点击实时字幕里的麦克风口述，再把识别的文字填入发言框。",
    target: ".guided-floor",
  },
  {
    title: "会场下方 · 自由辩论",
    body: "点击「举手发言」加入队列，轮到你后再发言。你可以回应别人的观点或提出新建议。已提交的发言可以在下方「发言记录」查看。",
    target: ".guided-floor-controls",
  },
  {
    title: "草案审阅 · 提出修改",
    body: "辩论结束后阅读决议草案。你可以认同草案，也可以用自己的席位提交修改。真人会场的其他代表会在各自页面收到投票弹窗，提案人只看票数。其他代表超过半数赞成时，所有人一起回到自由辩论。",
    target: "#guided-amendments",
  },
  {
    title: "正式表决 · 看清倒计时",
    body: "全员认同或审阅时间结束后，进入独立的投票区。选择赞成、反对或弃权。留意剩余时间，超时未投会记为弃权。",
    target: "#guided-ballot",
  },
];
const results: GuideStep = {
  title: "会议结算 · 点评与推演",
  body: "会议结束后，在结算区查看票数、决议和代表点评，也可以把决议草案带入模拟实验室观察不同合作条件下的结果。",
};
const assistant: GuideStep = {
  title: "右下角 · 和平鸽",
  body: "点击可拖动的和平鸽，查看当前阶段的提示，或请它生成发言、辩论和起草建议。之后想重看这些步骤，打开和平鸽并点击「查看会场攻略」。",
  target: ".dove-trigger",
};

const homeSteps: GuideStep[] = [
  {
    title: "首页顶部 · 开始体验",
    body: "第一次来，可以点击「体验互动会场」，试试在模拟联合国如何发言和投票。",
    target: ".hero-actions",
  },
  {
    title: "三种模式 · 按目的选择",
    body: "想与真人开会，选真人对战。想自己练习发言，选个人练习。想观摩两位模拟代表辩论，选 AI × AI。",
    target: "#platform .experience-heading",
  },
  {
    title: "互动会场 · 先看一遍",
    body: "首页中段可以看会场演示。进入会场后还有单独的引导，讲解举手、发言、草案和表决。",
    target: "#chamber .preview-heading",
  },
  {
    title: "首页底部 · 模拟实验室",
    body: "点击网状图里的代表团，可以高亮它的利益关系。进入实验室后，先在关系网选国家，再查看并调整参数。各国快讯和趋势紧跟在运行按钮下方。",
    target: "#simulation-lab .preview-heading",
  },
  {
    title: "右下角 · 随时找和平鸽",
    body: "点击和平鸽可重看首页攻略，也可以把它拖到不挡操作的位置。",
    target: ".dove-trigger",
  },
];

const labSteps: GuideStep[] = [
  {
    title: "先看外交关系网",
    body: "点击国家节点，下方会切换到该代表团的参数。实线表示共同优先事项，虚线表示有条件的合作。",
    target: ".lab-network",
  },
  {
    title: "查看并调整参数",
    body: "选择一个代表团，直接调整它的合作倾向、妥协意愿和国家利益优先级。",
    target: "#lab-agent-setup",
  },
  {
    title: "接着开始实验",
    body: "参数下面可设置实验轮数（默认 50 轮），并运行、暂停、单步、重置或调节倍率。重置到零轮后可以重新调参。",
    target: ".lab-run",
  },
  {
    title: "查看各国快讯和趋势",
    body: "本轮的代表和国旗会出现在快讯头条。趋势图用同一轮次比较合作、政治、经济和社会，各国最新消息默认展开，详细记录可查看每轮回应和指标变化。",
    target: ".lab-results",
  },
  {
    title: "最后注入危机或扰动",
    body: "在结果下面加入洪涝、资金短缺或技术进展，再继续运行，观察各国回应和指标怎么变化。",
    target: ".lab-interventions",
  },
];

export function MeetingGuide({
  requested,
  spectator,
  home = false,
  lab = false,
}: {
  requested: number;
  spectator?: boolean;
  home?: boolean;
  lab?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const steps = lab
    ? labSteps
    : home
      ? homeSteps
      : spectator
        ? [
            lobby,
            progress,
            {
              title: "会场中央 · 观摩辩论",
              body: "中央显示当前 AI 代表及其发言。流程会自动推进，草案表决后可以查看结算。",
              target: ".guided-floor",
            },
            results,
          ]
        : [lobby, progress, ...participation, results, assistant];
  const step = steps[index];
  const storageKey = lab
    ? "mun-guide-lab-v1"
    : home
      ? "mun-guide-home-v1"
      : spectator
        ? "mun-guide-spectator-v1"
        : "mun-guide-delegate-v1";

  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(storageKey) === "seen";
    } catch {}
    if (requested || !seen) {
      setIndex(0);
      if (!dialog.current?.open) dialog.current?.showModal();
    }
  }, [requested, storageKey]);

  useEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    function highlight() {
      const target =
        step.target && panel?.parentElement?.querySelector(step.target);
      if (!panel?.open || !target) return;
      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      target.scrollIntoView({
        block: "center",
        behavior: reduceMotion ? "instant" : "smooth",
      });
      target.classList.add("guide-target-active");
      return () => target.classList.remove("guide-target-active");
    }
    let clear = highlight();
    const onClose = () => clear?.();
    panel.addEventListener("close", onClose);
    return () => {
      onClose();
      panel.removeEventListener("close", onClose);
    };
  }, [step, requested]);

  function remember() {
    try {
      localStorage.setItem(storageKey, "seen");
    } catch {}
  }

  function locate() {
    const target =
      step.target && dialog.current?.parentElement?.querySelector(step.target);
    dialog.current?.close();
    target && target.scrollIntoView({ block: "center" });
    if (target instanceof HTMLButtonElement)
      target.focus({ preventScroll: true });
  }

  return (
    <dialog
      ref={dialog}
      className="guided-amendment-dialog meeting-guide"
      aria-labelledby="meeting-guide-title"
      onClose={remember}
    >
      <header>
        <p>
          {lab ? "实验室教程" : home ? "首页攻略" : "会场攻略"}{" "}
          <span aria-label={`第 ${index + 1} 步，共 ${steps.length} 步`}>
            {index + 1} / {steps.length}
          </span>
        </p>
        <progress
          max={steps.length}
          value={index + 1}
          aria-label="新手引导进度"
        />
        <h2
          className="guide-step-enter"
          key={step.title}
          id="meeting-guide-title"
        >
          {step.title}
        </h2>
      </header>
      <p key={step.body} className="guide-step-enter" aria-live="polite">
        {step.body}
      </p>
      <div className="guided-actions">
        <button
          type="button"
          className="button"
          onClick={() => dialog.current?.close()}
        >
          关闭引导
        </button>
        {index > 0 && (
          <button
            type="button"
            className="button"
            onClick={() => setIndex(index - 1)}
          >
            上一步
          </button>
        )}
        {step.target &&
          dialog.current?.parentElement?.querySelector(step.target) && (
            <button type="button" className="button" onClick={locate}>
              查看位置
            </button>
          )}
        <button
          type="button"
          className="button navy"
          onClick={() =>
            index + 1 === steps.length
              ? dialog.current?.close()
              : setIndex(index + 1)
          }
        >
          {index + 1 === steps.length ? "完成引导" : "下一步"}
        </button>
      </div>
    </dialog>
  );
}
