"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  Hand,
  Landmark,
  Radio,
} from "lucide-react";
import { api, ApiError, authError } from "@/lib/api";
import { countries } from "@/lib/data";
import { useLocale } from "@/lib/i18n";
import { downloadFile } from "@/lib/repository";
import { saveDemoConference } from "@/lib/conference-history";
import { useDemo } from "@/lib/store";
import { delegatePortrait } from "@/lib/avatar";
import { AvatarPortrait } from "./avatar-portrait";
import type { Conference } from "@/lib/types";
import { LiveCaptions } from "./live-captions";
import { Nation } from "./ui";

type Stage = "lobby" | "opening" | "debate" | "vote" | "review";
type Vote = "favor" | "against" | "abstain";
type Seat = { id: string; name: string; country: string; ai: boolean };
type PreviewSetup = {
  firstCountry: string;
  secondCountry: string;
  firstModel: string;
  secondModel: string;
};
const defaultPreviewSetup: PreviewSetup = {
  firstCountry: "FRA",
  secondCountry: "KEN",
  firstModel: "rules",
  secondModel: "rules",
};
const previewModels = [
  ["rules", "Rule-based simulation"],
  ["gpt-4o-mini", "GPT-4o mini"],
  ["deepseek-v3", "DeepSeek-V3"],
  ["qwen3", "Qwen3"],
] as const;
const onlineActions = [
  { action: "match", label: "Quick match", detail: "Find another player" },
  {
    action: "create",
    label: "Create an invitation room",
    detail: "Invite 2–6 players",
  },
  {
    action: "join",
    label: "Join by invitation code",
    detail: "Use a code from a friend",
  },
] as const;
type Speech = {
  id: number;
  speaker: string;
  stage: "opening" | "debate";
  text: string;
};
type Room = {
  stage: Stage;
  matching: boolean;
  matching_ends?: number | null;
  seats: Seat[];
  queue: string[];
  turn: { id: number; speaker: string; deadline: number } | null;
  debate_ends: number | null;
  end_agreements: string[];
  end_reason?: "unanimous" | "time";
  statements: Speech[];
  draft: string;
  my_vote: Vote | null;
  vote_count: number;
  review: {
    adopted: boolean;
    counts: Record<Vote, number>;
    delegations: {
      id: string;
      opening: boolean;
      debate_turns: number;
      excerpt: string;
    }[];
  } | null;
  ai_cooperation: number;
  join_code: string | null;
  can_start: boolean;
  server_now: number;
  version: number;
  me: string;
};

const phases = [
  ["lobby", "Conference lobby"],
  ["opening", "Opening positions"],
  ["debate", "Free debate"],
  ["vote", "Draft and vote"],
  ["review", "Meeting feedback"],
] as const;
const voteLabels = {
  favor: "In favor",
  against: "Against",
  abstain: "Abstain",
} as const;
const chineseCountries: Record<string, string> = {
  FRA: "法国",
  BRA: "巴西",
  KEN: "肯尼亚",
  CHN: "中国",
  USA: "美国",
  IND: "印度",
};

function clock(deadline: number, now: number) {
  const seconds = Math.max(0, Math.ceil(deadline - now));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function TypedStatement({ text }: { text: string }) {
  const characters = useMemo(() => Array.from(text), [text]);
  const [length, setLength] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setLength(characters.length);
      return;
    }
    const started = performance.now();
    const speed = Math.max(1, Math.ceil(characters.length / 105));
    const timer = window.setInterval(() => {
      const count = Math.min(
        characters.length,
        Math.ceil((performance.now() - started) / 24) * speed,
      );
      setLength(count);
      if (count === characters.length) window.clearInterval(timer);
    }, 24);
    return () => window.clearInterval(timer);
  }, [characters.length]);
  return (
    <span className="guided-typed-statement">
      <span className="sr-only">{text}</span>
      <span className="guided-typed-placeholder" aria-hidden="true">
        {text}
      </span>
      <span aria-hidden="true" data-typing={length < characters.length}>
        {characters.slice(0, length).join("")}
      </span>
    </span>
  );
}

function PreviewFlag({ country }: { country: string }) {
  const hasFlag = ["FRA", "KEN", "BRA", "IND", "CHN", "USA"].includes(country);
  return (
    <span className="preview-flag" data-country={country} aria-hidden="true">
      {hasFlag ? <i /> : country}
    </span>
  );
}

function PreviewFlagMotion({
  speaker,
  seats,
}: {
  speaker?: Seat;
  seats: Seat[];
}) {
  const anchor = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const target = anchor.current;
    const room = target?.closest(".guided-room");
    if (!target || !room) return;
    const placeFlags = () => {
      const destination = target.getBoundingClientRect();
      target
        .querySelectorAll<HTMLElement>("[data-flying-seat]")
        .forEach((flag) => {
          const seat = Array.from(
            room.querySelectorAll<HTMLElement>("[data-delegate-seat]"),
          ).find(
            (element) =>
              element.dataset.delegateSeat === flag.dataset.flyingSeat,
          );
          const origin = seat
            ?.querySelector(".preview-flag")
            ?.getBoundingClientRect();
          if (!origin || !destination.width) return;
          flag.style.setProperty(
            "--seat-x",
            `${origin.left - destination.left + (origin.width - destination.width) / 2}px`,
          );
          flag.style.setProperty(
            "--seat-y",
            `${origin.top - destination.top + (origin.height - destination.height) / 2}px`,
          );
          flag.style.setProperty(
            "--seat-scale",
            String(origin.width / destination.width),
          );
        });
    };
    placeFlags();
    const observer = new ResizeObserver(placeFlags);
    observer.observe(room);
    observer.observe(target);
    const rail = room.querySelector(".guided-seats");
    if (rail) observer.observe(rail);
    return () => observer.disconnect();
  }, [seats]);

  return (
    <div className="preview-flag-anchor" ref={anchor} aria-hidden="true">
      {seats.map((seat) => (
        <div
          className="preview-flying-flag"
          data-flying-seat={seat.id}
          data-on-floor={seat.id === speaker?.id}
          key={seat.id}
        >
          <PreviewFlag country={seat.country} />
        </div>
      ))}
      {!speaker && <Landmark size={50} strokeWidth={1} />}
    </div>
  );
}

export function GuidedMeetingPreview() {
  const { locale } = useLocale();
  const params = useSearchParams();
  const requestedMode = params.get("mode");
  const mode =
    requestedMode === "human" || requestedMode === "research"
      ? requestedMode
      : "practice";
  const zh = locale === "zh-CN";
  const designSample = mode === "human" && params.get("design") === "1";
  return (
    <main className="guided-preview-page">
      <PreviewSession
        key={mode + locale + designSample}
        designSample={designSample}
        conference={{
          id: "chamber-preview",
          mode,
          country: "FRA",
          phase: "Moderated debate",
          status: "active",
          title: zh
            ? "沿海城市气候适应会议"
            : "Climate adaptation in coastal cities",
          agenda: zh
            ? "联合议题 · 区域洪涝预警与信息共享"
            : "Agenda · Regional flood alerts and shared reporting",
          committee: "General Assembly",
        }}
      />
    </main>
  );
}

function PreviewSession({
  conference,
  designSample,
}: {
  conference: Conference;
  designSample: boolean;
}) {
  const { tx, locale } = useLocale();
  const [setup, setSetup] = useState(defaultPreviewSetup);
  const [started, setStarted] = useState(false);
  if (started) {
    return (
      <GuidedMeeting
        preview
        previewSetup={setup}
        onPrepare={() => setStarted(false)}
        conference={{ ...conference, country: setup.firstCountry }}
      />
    );
  }

  const hasAI = conference.mode !== "human";
  const spectator = conference.mode === "research";
  const countryOptions = (exclude?: string) =>
    countries
      .filter(({ id }) => id !== exclude)
      .map(({ id, name }) => (
        <option key={id} value={id}>
          {locale === "zh-CN" ? (chineseCountries[id] ?? name) : tx(name)}
        </option>
      ));
  const chooseCountry = (
    <select
      value={setup.firstCountry}
      onChange={(event) =>
        setSetup({ ...setup, firstCountry: event.target.value })
      }
    >
      {countryOptions(hasAI ? setup.secondCountry : undefined)}
    </select>
  );

  if (designSample) {
    return (
      <div className="meeting-design-sample">
        <header className="meeting-design-poster">
          <div
            className="meeting-design-visual"
            style={{
              backgroundImage: `url("${process.env.NEXT_PUBLIC_DEMO_BASE ?? ""}/images/chamber-design-sample.webp")`,
            }}
            aria-hidden="true"
          />
          <div className="meeting-design-title">
            <p>{tx("Human × Human match")}</p>
            <h1>
              {locale === "zh-CN" ? (
                <>
                  <span>沿海城市</span>
                  <span>气候适应会议</span>
                </>
              ) : (
                conference.title
              )}
            </h1>
            <p>{tx("Regional flood alerts and shared reporting")}</p>
          </div>
        </header>
        <section
          className="meeting-design-actions"
          aria-labelledby="meeting-design-online"
        >
          <h2 id="meeting-design-online">{tx("Online play")}</h2>
          <ul>
            {onlineActions.map(({ action, label, detail }) => (
              <li key={action}>
                <Link
                  href={`/dashboard?mode=human&action=${action}`}
                  className={
                    action === "match" ? "meeting-design-primary" : undefined
                  }
                >
                  <span>
                    <strong>{tx(label)}</strong>
                    <small>{tx(detail)}</small>
                  </span>
                  <ArrowUpRight size={21} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setStarted(true);
            }}
          >
            <label>
              {tx("Represented country")}
              <span className="meeting-design-country">
                <PreviewFlag country={setup.firstCountry} />
                {chooseCountry}
              </span>
            </label>
            <button type="submit" className="meeting-design-solo">
              {tx("Start solo demo")}
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>
        </section>
      </div>
    );
  }

  return (
    <div className="guided-room preview-prepare">
      <header className="guided-heading">
        <div>
          <h1>{tx("Conference lobby")}</h1>
          <p>
            {conference.title} · {conference.agenda}
          </p>
        </div>
        <Link className="button" href={`/dashboard?mode=${conference.mode}`}>
          {tx(
            spectator
              ? "Open AI research workspace"
              : "Open conference workspace",
          )}
        </Link>
      </header>
      {!hasAI && (
        <section
          className="preview-online-actions"
          aria-label={tx("Online play")}
        >
          <h2>{tx("Online play")}</h2>
          <div className="guided-actions">
            {onlineActions.map(({ action, label }) => (
              <Link
                key={action}
                className={action === "match" ? "button navy" : "button"}
                href={`/dashboard?mode=human&action=${action}`}
              >
                {tx(label)}
              </Link>
            ))}
          </div>
        </section>
      )}
      <form
        className="preview-prepare-form"
        onSubmit={(event) => {
          event.preventDefault();
          setStarted(true);
        }}
      >
        <div className="preview-prepare-seats">
          <fieldset>
            <legend>
              <PreviewFlag country={setup.firstCountry} />{" "}
              {tx(spectator ? "AI delegate 1" : "Your delegation")}
            </legend>
            <label>
              {tx("Represented country")}
              {chooseCountry}
            </label>
            {spectator && (
              <label>
                {tx("AI model")}
                <select
                  value={setup.firstModel}
                  onChange={(event) =>
                    setSetup({ ...setup, firstModel: event.target.value })
                  }
                >
                  {previewModels.map(([id, label]) => (
                    <option value={id} key={id}>
                      {tx(label)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </fieldset>
          {hasAI && (
            <fieldset>
              <legend>
                <PreviewFlag country={setup.secondCountry} />{" "}
                {tx(spectator ? "AI delegate 2" : "AI delegate")}
              </legend>
              <label>
                {tx("Represented country")}
                <select
                  value={setup.secondCountry}
                  onChange={(event) =>
                    setSetup({ ...setup, secondCountry: event.target.value })
                  }
                >
                  {countryOptions(setup.firstCountry)}
                </select>
              </label>
              <label>
                {tx("AI model")}
                <select
                  value={setup.secondModel}
                  onChange={(event) =>
                    setSetup({ ...setup, secondModel: event.target.value })
                  }
                >
                  {previewModels.map(([id, label]) => (
                    <option value={id} key={id}>
                      {tx(label)}
                    </option>
                  ))}
                </select>
              </label>
            </fieldset>
          )}
        </div>
        <div className="preview-prepare-actions">
          {hasAI && (
            <p>
              {tx(
                "Model choices are recorded for this demo. Replies use a local simulation.",
              )}
            </p>
          )}
          <button className="button navy" type="submit">
            {tx(hasAI ? "Start meeting" : "Start solo demo")}
          </button>
        </div>
      </form>
    </div>
  );
}

function previewRoom(
  stage: Stage,
  mode: Conference["mode"],
  zh: boolean,
  now: number,
  setup = defaultPreviewSetup,
): Room {
  const otherCountries = [
    ...new Set(["KEN", "BRA", "IND", ...countries.map(({ id }) => id)]),
  ].filter((id) => id !== setup.firstCountry);
  const seats: Seat[] = [
    {
      id: mode === "research" ? "first" : "me",
      country: setup.firstCountry,
      name: zh ? "你的席位" : "Your seat",
      ai: mode === "research",
    },
    {
      id: "second",
      country: mode === "human" ? otherCountries[0] : setup.secondCountry,
      name: zh ? "第二位代表" : "Second delegate",
      ai: mode !== "human",
    },
    ...(mode === "human"
      ? [
          {
            id: "third",
            country: otherCountries[1],
            name: zh ? "第三位代表" : "Third delegate",
            ai: false,
          },
          {
            id: "fourth",
            country: otherCountries[2],
            name: zh ? "第四位代表" : "Fourth delegate",
            ai: false,
          },
        ]
      : []),
  ];
  const text = zh
    ? "本代表团建议先建立区域洪涝预警试点：共享水位数据，确定统一的预警触发条件，并为资源不足的城市提供技术支持。半年后，委员会可以根据实际响应时间评估成效。"
    : "Our delegation proposes a regional flood alert pilot. Share water-level data, agree when alerts should be issued, and provide technical support to cities with fewer resources. Review response times after six months.";
  const hasSample =
    stage === "debate" || stage === "vote" || stage === "review";
  return {
    stage,
    matching: false,
    seats,
    queue: stage === "debate" && mode === "human" ? ["third", "fourth"] : [],
    turn:
      stage === "opening"
        ? { id: 1, speaker: "me", deadline: now + 90 }
        : stage === "debate"
          ? {
              id: 3,
              speaker: "second",
              deadline: now + (mode === "practice" ? 0 : 48),
            }
          : null,
    debate_ends: stage === "debate" ? now + 17 * 60 + 42 : null,
    end_agreements: [],
    end_reason: hasSample ? "unanimous" : undefined,
    statements: hasSample
      ? [{ id: 2, speaker: "second", stage: "opening", text }]
      : [],
    draft: zh
      ? "区域洪涝预警与信息共享决议草案\n\n各代表团围绕沿海城市的洪涝风险交换了意见。与会代表建议共用水位数据、设立预警试点，并公开行动进展。\n\n一、建立区域预警试点，由参与城市确定数据交换频率、预警触发阈值和联络人。\n二、优先支持资源不足的城市，共享培训材料与演练流程。\n三、六个月后按响应时间、覆盖人口和数据完整性发布评估报告。"
      : "Draft resolution on shared flood alerts\n\nThe participating delegations discussed coastal flood risks and proposed sharing water-level data, launching a warning pilot and publishing progress.\n\n1. Set up a regional warning pilot with an agreed reporting cadence, alert thresholds and named contacts.\n2. Prioritize technical support for cities with fewer resources.\n3. Publish a six-month review of response times, coverage and data completeness.",
    my_vote: null,
    vote_count: stage === "review" ? seats.length : 0,
    review:
      stage === "review"
        ? {
            adopted: true,
            counts: { favor: seats.length, against: 0, abstain: 0 },
            delegations: seats.map((seat) => ({
              id: seat.id,
              opening: true,
              debate_turns: 1,
              excerpt: seat.id === "second" ? text : "",
            })),
          }
        : null,
    ai_cooperation: 70,
    join_code: mode === "human" ? "DEMO2026" : null,
    can_start: true,
    server_now: now,
    version: 0,
    me: "me",
  };
}

function spectatorTimeline(start: number, zh: boolean, setup: PreviewSetup) {
  const opening = previewRoom("opening", "research", zh, start, setup);
  const debate = previewRoom("debate", "research", zh, start, setup);
  const vote = previewRoom("vote", "research", zh, start, setup);
  const review = previewRoom("review", "research", zh, start, setup);
  const remarks = zh
    ? [
        "本代表团提议建立共享的洪水预警机制，并公开各城市的响应时间和覆盖人数。",
        "本代表团支持共享数据。试点也应为缺少水位监测设备的城市提供技术援助。",
        "我们同意先在资源不足的城市试点。各参与方可以指定联系人，每月公布测试结果。",
        "我们同意。建议将试点定为六个月，以实际响应时间检验成效，再决定是否扩大。",
      ]
    : [
        "Our delegation proposes a shared flood warning system. Cities should publish their response times and the number of residents reached.",
        "Our delegation supports data sharing. The pilot should also give technical assistance to cities without water-level monitoring equipment.",
        "We agree to start with cities that have fewer resources. Each city can name a contact and publish monthly test results.",
        "We agree. Run the pilot for six months, measure response times, then decide whether to expand it.",
      ];
  const statements: Speech[] = remarks.map((text, index) => ({
    id: index + 1,
    speaker: opening.seats[index % 2].id,
    stage: index < 2 ? "opening" : "debate",
    text,
  }));
  const turnLength = 12;
  const debateEnds = start + statements.length * turnLength;
  const turns = statements.map((statement, index) => {
    const ends = start + (index + 1) * turnLength;
    const base = statement.stage === "opening" ? opening : debate;
    const next = statements[index + 1];
    return {
      ends,
      room: {
        ...base,
        seats: opening.seats,
        queue: next?.stage === statement.stage ? [next.speaker] : [],
        turn: { id: statement.id, speaker: statement.speaker, deadline: ends },
        debate_ends: statement.stage === "debate" ? debateEnds : null,
        statements: statements.slice(0, index + 1),
      },
    };
  });
  return [
    ...turns,
    { ends: debateEnds + 7, room: { ...vote, statements } },
    {
      ends: Infinity,
      room: {
        ...review,
        statements,
        review: review.review && {
          ...review.review,
          delegations: review.review.delegations.map((entry) => ({
            ...entry,
            excerpt:
              statements.filter((item) => item.speaker === entry.id).at(-1)
                ?.text ?? "",
          })),
        },
      },
    },
  ];
}

export function GuidedMeeting({
  conference,
  preview = false,
  previewSetup = defaultPreviewSetup,
  onPrepare,
}: {
  conference: Conference;
  preview?: boolean;
  previewSetup?: PreviewSetup;
  onPrepare?: () => void;
}) {
  const { tx, locale } = useLocale();
  const { update } = useDemo();
  const endpoint = `/conferences/${encodeURIComponent(conference.id)}/room`;
  const zh = locale === "zh-CN";
  const spectator = preview && conference.mode === "research";
  const [interactiveRoom, setRoom] = useState<Room | undefined>(() =>
    preview && !spectator
      ? previewRoom("opening", conference.mode, zh, 1000, previewSetup)
      : undefined,
  );
  const [now, setNow] = useState(() => (preview ? 1000 : Date.now() / 1000));
  const [spectatorStart, setSpectatorStart] = useState(1000);
  const timeline = useMemo(
    () =>
      spectator
        ? spectatorTimeline(spectatorStart, zh, previewSetup)
        : undefined,
    [spectator, spectatorStart, zh, previewSetup],
  );
  const room =
    timeline?.find(({ ends }) => now < ends)?.room ?? interactiveRoom;
  const savedReview = useRef<Room["review"]>(null);
  useEffect(() => {
    if (
      !preview ||
      !room?.review ||
      (!spectator && !room.my_vote) ||
      savedReview.current === room.review
    )
      return;
    savedReview.current = room.review;
    saveDemoConference({
      mode: conference.mode,
      title: conference.title,
      agenda: conference.agenda,
      draft: room.draft,
      adopted: room.review.adopted,
      counts: room.review.counts,
      models:
        preview && conference.mode !== "human"
          ? (spectator
              ? [previewSetup.firstModel, previewSetup.secondModel]
              : [previewSetup.secondModel]
            ).map(
              (id) => previewModels.find(([model]) => model === id)?.[1] ?? id,
            )
          : undefined,
    });
  }, [
    conference.agenda,
    conference.mode,
    conference.title,
    preview,
    previewSetup,
    room,
    spectator,
  ]);
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [connection, setConnection] = useState(false);
  const [error, setError] = useState("");
  const [cooperation, setCooperation] = useState<number>();
  const [copyState, setCopyState] = useState(false);

  function accept(value: Room) {
    setRoom((previous) =>
      previous && previous.version > value.version ? previous : value,
    );
    setOffset(value.server_now - Date.now() / 1000);
    setConnection(false);
  }

  useEffect(() => {
    if (preview) {
      const started = Date.now();
      const timer = window.setInterval(
        () => setNow(1000 + (Date.now() - started) / 1000),
        250,
      );
      return () => window.clearInterval(timer);
    }
    const controller = new AbortController();
    let timer: number;
    async function poll() {
      try {
        accept(await api<Room>(endpoint, { signal: controller.signal }));
      } catch {
        if (!controller.signal.aborted) setConnection(true);
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(poll, 1100);
      }
    }
    void poll();
    const clockTimer = window.setInterval(() => setNow(Date.now() / 1000), 250);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.clearInterval(clockTimer);
    };
  }, [endpoint, preview]);

  const stage = room?.stage;
  useEffect(() => {
    if (!stage || preview) return;
    const phase =
      stage === "debate"
        ? "Moderated debate"
        : stage === "vote"
          ? "Voting"
          : stage === "review"
            ? "Closed"
            : "Opening";
    const status =
      stage === "lobby"
        ? "upcoming"
        : stage === "review"
          ? "completed"
          : "active";
    update((state) => {
      const current = state.conferences.find(
        (item) => item.id === conference.id,
      );
      return current?.phase === phase && current.status === status
        ? state
        : {
            ...state,
            conferences: state.conferences.map((item) =>
              item.id === conference.id ? { ...item, phase, status } : item,
            ),
          };
    });
  }, [stage, conference.id, update, preview]);

  async function act(
    action: string,
    options: Record<string, string | number> = {},
  ) {
    if (busy || connection) return;
    if (preview && room) {
      if (action === "start")
        setRoom(previewRoom("opening", conference.mode, zh, now, previewSetup));
      if (action === "setup") {
        setRoom({ ...room, ai_cooperation: Number(options.cooperation) });
        setCooperation(undefined);
      }
      if (action === "hand")
        setRoom({
          ...room,
          turn: {
            id: (room.turn?.id ?? 3) + 1,
            speaker: room.me,
            deadline: now + 90,
          },
        });
      if (action === "statement" || action === "pass") {
        const next = previewRoom(
          "debate",
          conference.mode,
          zh,
          now,
          previewSetup,
        );
        if (conference.mode === "practice") {
          const previousId = room.statements.at(-1)?.id ?? 0;
          const response = next.statements[0];
          next.statements = [...room.statements];
          if (action === "statement")
            next.statements.push({
              id: previousId + 1,
              speaker: room.me,
              stage: room.stage === "opening" ? "opening" : "debate",
              text: String(options.text),
            });
          next.statements.push({
            ...response,
            id: previousId + 2,
            stage: "debate",
          });
          setRoom(next);
          return;
        }
        if (action === "statement")
          next.statements.push({
            id: 4,
            speaker: room.me,
            stage: room.stage === "opening" ? "opening" : "debate",
            text: String(options.text),
          });
        setRoom(next);
      }
      if (action === "end")
        setRoom({
          ...previewRoom("vote", conference.mode, zh, now, previewSetup),
          statements: room.statements,
        });
      if (action === "vote") {
        const result = previewRoom(
          "review",
          conference.mode,
          zh,
          now,
          previewSetup,
        );
        result.my_vote = options.choice as Vote;
        result.statements = room.statements;
        if (result.review && options.choice !== "favor") {
          result.review.counts.favor -= 1;
          result.review.counts[options.choice as Vote] += 1;
          result.review.adopted =
            result.review.counts.favor * 3 > result.seats.length * 2;
        }
        setRoom(result);
      }
      return;
    }
    setBusy(true);
    setError("");
    try {
      accept(
        await api<Room>(endpoint, {
          method: "POST",
          body: JSON.stringify({ action, ...options }),
        }),
      );
      if (action === "setup") setCooperation(undefined);
    } catch (failure) {
      const code = failure instanceof ApiError ? failure.code : "";
      setError(
        code === "turn_changed"
          ? "The speaking turn has changed."
          : code === "meeting_action_unavailable"
            ? "This action is unavailable in the current stage."
            : authError(failure),
      );
    } finally {
      setBusy(false);
    }
  }

  if (!room)
    return (
      <p role="status">
        {tx(
          connection ? "Reconnecting to the meeting…" : "Loading conference…",
        )}
      </p>
    );

  const time = now + offset;
  const waitingForMatch = room.matching && room.seats.length < 2;
  const matchingExpired =
    waitingForMatch && room.matching_ends != null && room.matching_ends <= time;
  const stageTitle = phases.find(([id]) => id === room.stage)![1];
  const speaker = room.seats.find((seat) => seat.id === room.turn?.speaker);
  const portraitIndex = speaker
    ? countries.findIndex(({ id }) => id === speaker.country)
    : 0;
  const ownTurn = room.turn?.speaker === room.me && room.turn.deadline > time;
  const holding = room.queue.includes(room.me);
  const agreed = room.end_agreements.includes(room.me);
  const ai = room.seats.find((seat) => seat.ai);
  const seatName = (seat?: Seat) => {
    if (!seat) return "";
    if (zh) return chineseCountries[seat.country] ?? seat.country;
    const country = countries.find(({ id }) => id === seat.country);
    return tx(country?.name ?? seat.country);
  };
  const position = (id: string) => room.queue.indexOf(id);
  const onFloor = room.stage === "opening" || room.stage === "debate";
  const chamberPreview = preview && onFloor;
  const last = chamberPreview
    ? room.statements
        .filter((statement) => statement.speaker === speaker?.id)
        .at(-1)
    : room.statements.at(-1);
  const typedSpeech =
    conference.mode === "practice" && ai && last?.speaker === ai.id;
  const disabled = busy || connection;
  const instruction =
    spectator && onFloor
      ? "The AI delegates take turns automatically."
      : spectator && room.stage === "vote"
        ? "The AI delegates are voting on the draft."
        : room.stage === "lobby"
          ? room.seats.length < 2
            ? "At least two delegates are needed to start."
            : "The host starts the meeting when everyone is ready."
          : room.stage === "opening"
            ? conference.mode === "practice"
              ? "You have 90 seconds for your opening statement. The AI reply appears as text."
              : "Each delegate has 90 seconds to present their position."
            : room.stage === "debate"
              ? "Raise your hand to join the queue. Debate ends after 20 minutes or when every delegate agrees."
              : room.stage === "vote"
                ? "Read the draft and cast one vote. Adoption requires more than two thirds in favor."
                : "The vote is complete. Review the decision and the feedback for each delegation.";

  return (
    <div className="guided-room" data-stage={room.stage} dir="auto">
      {preview && !spectator && (
        <PeaceDove
          preview
          conference={{
            ...conference,
            phase:
              room.stage === "debate"
                ? "Moderated debate"
                : room.stage === "vote"
                  ? "Voting"
                  : room.stage === "review"
                    ? "Closed"
                    : "Opening",
          }}
          notes=""
        />
      )}
      <header className="guided-heading">
        <div>
          <h1>{conference.title}</h1>
          <p>{conference.agenda}</p>
        </div>
        {preview ? (
          <Link className="button" href={`/dashboard?mode=${conference.mode}`}>
            {tx(
              spectator
                ? "Open AI research workspace"
                : "Open conference workspace",
            )}
          </Link>
        ) : (
          <Link href={`/dashboard?mode=${conference.mode}`}>
            {tx("My conferences")}
          </Link>
        )}
      </header>
      <ol className="guided-steps" aria-label={tx("Conference progress")}>
        {phases.map(([id, label]) => (
          <li key={id} aria-current={room.stage === id ? "step" : undefined}>
            {preview && (!spectator || id === "lobby") ? (
              <button
                aria-pressed={room.stage === id}
                onClick={() => {
                  setCooperation(undefined);
                  if (id === "lobby" && onPrepare) {
                    onPrepare();
                  } else {
                    setRoom(
                      previewRoom(id, conference.mode, zh, now, previewSetup),
                    );
                  }
                }}
              >
                {tx(label)}
              </button>
            ) : (
              <span>{tx(label)}</span>
            )}
          </li>
        ))}
      </ol>
      <div
        className={
          chamberPreview ? "guided-chamber-rail" : "guided-rail-contents"
        }
      >
        <section className="guided-status" aria-label={tx("Meeting phase")}>
          <div>
            <h2>{tx(stageTitle)}</h2>
            <p>{tx(instruction)}</p>
            {connection && (
              <p role="status">{tx("Reconnecting to the meeting…")}</p>
            )}
            {error && <p role="alert">{tx(error)}</p>}
          </div>
          <div className="guided-clocks">
            {room.stage === "debate" && room.debate_ends && (
              <div>
                <Clock3 size={17} />
                <span>
                  {tx("Debate remaining")}{" "}
                  <time>{clock(room.debate_ends, time)}</time>
                </span>
              </div>
            )}
            {room.turn && !(conference.mode === "practice" && speaker?.ai) && (
              <div>
                <Radio size={17} />
                <span>
                  {tx("Speaking time remaining")}{" "}
                  <time>{clock(room.turn.deadline, time)}</time>
                </span>
              </div>
            )}
          </div>
        </section>
        <ol className="guided-seats" aria-label={tx("Speaking queue")}>
          {[...room.seats]
            .sort((left, right) => {
              if (preview || room.stage !== "debate") return 0;
              const rank = (seat: Seat) =>
                room.turn?.speaker === seat.id
                  ? -1
                  : position(seat.id) >= 0
                    ? position(seat.id)
                    : 99;
              return rank(left) - rank(right);
            })
            .map((seat) => (
              <li
                key={seat.id}
                data-delegate-seat={chamberPreview ? seat.id : undefined}
                aria-current={speaker?.id === seat.id ? "step" : undefined}
              >
                {chamberPreview ? (
                  <PreviewFlag country={seat.country} />
                ) : (
                  <Nation
                    id={seat.country}
                    color={
                      countries.find(({ id }) => id === seat.country)?.color
                    }
                  />
                )}
                <div>
                  <strong>
                    {seatName(seat)}
                    {seat.ai ? " · AI" : ""}
                  </strong>
                  <span>
                    {speaker?.id === seat.id
                      ? tx("Has the floor")
                      : position(seat.id) >= 0
                        ? tx("Queue position {{position}}", {
                            position: position(seat.id) + 1,
                          })
                        : seat.id === room.me
                          ? tx("Your delegation")
                          : seat.ai
                            ? tx("Simulated delegate")
                            : seat.name}
                  </span>
                </div>
              </li>
            ))}
        </ol>
      </div>

      {room.stage === "lobby" && (
        <section className="guided-panel guided-lobby">
          <h2>
            {tx(
              waitingForMatch
                ? matchingExpired
                  ? "Matching timed out"
                  : "Waiting for a match"
                : "Prepare for the meeting",
            )}
          </h2>
          {waitingForMatch && !matchingExpired && room.matching_ends && (
            <p>
              <time>{clock(room.matching_ends, time)}</time>
            </p>
          )}
          {conference.mode === "human" && (
            <p>
              {tx("Delegates joined: {{count}}", { count: room.seats.length })}{" "}
              · {room.matching ? "2" : "2–6"}
            </p>
          )}
          {room.join_code && (
            <p className="guided-invite">
              <span>
                {tx("Invitation code")} <strong>{room.join_code}</strong>
              </span>
              <button
                className="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(room.join_code!);
                    setCopyState(true);
                  } catch {
                    setCopyState(false);
                  }
                }}
              >
                {tx(copyState ? "Copied" : "Copy invitation code")}
              </button>
            </p>
          )}
          {ai && room.can_start && (
            <div className="guided-ai-setup">
              <h3>{tx("AI setup")}</h3>
              <label htmlFor="guided-cooperation">
                {tx("Cooperation tendency")}{" "}
                <output>{cooperation ?? room.ai_cooperation}%</output>
              </label>
              <input
                id="guided-cooperation"
                type="range"
                min={0}
                max={100}
                value={cooperation ?? room.ai_cooperation}
                onChange={(event) => setCooperation(Number(event.target.value))}
              />
              <button
                className="button"
                disabled={disabled || cooperation === undefined}
                onClick={() => void act("setup", { cooperation: cooperation! })}
              >
                {tx("Save configuration")}
              </button>
            </div>
          )}
          <div className="guided-actions">
            {room.can_start && (
              <button
                className="button navy"
                disabled={
                  disabled || room.seats.length < 2 || cooperation !== undefined
                }
                onClick={() => void act("start")}
              >
                {tx("Start opening statements")}
              </button>
            )}
            {room.matching && room.can_start && room.seats.length < 2 && (
              <button
                className="button"
                disabled={disabled}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await api(
                      `/match/${encodeURIComponent(conference.id)}/cancel`,
                      { method: "POST", body: "{}" },
                    );
                    window.location.assign("/dashboard?mode=human");
                  } catch (failure) {
                    setError(authError(failure));
                    setBusy(false);
                  }
                }}
              >
                {tx("Cancel matching")}
              </button>
            )}
            {!preview && (
              <Link
                className="button"
                href={`/research?country=${encodeURIComponent(room.seats.find((seat) => seat.id === room.me)?.country ?? conference.country)}`}
              >
                {tx("Country notebook")}
              </Link>
            )}
          </div>
        </section>
      )}

      {(room.stage === "opening" || room.stage === "debate") && (
        <>
          <section className="guided-floor" aria-label={tx("Debate chamber")}>
            {chamberPreview && (
              <PreviewFlagMotion speaker={speaker} seats={room.seats} />
            )}
            <div className="guided-floor-speaker" key={speaker?.id ?? "open"}>
              {!chamberPreview && (
                <div className="guided-portrait">
                  {speaker ? (
                    <AvatarPortrait
                      avatar={{
                        ...delegatePortrait(portraitIndex),
                        character:
                          portraitIndex % 2 === 0 ? "ambassador" : "strategist",
                      }}
                    />
                  ) : (
                    <Landmark size={64} strokeWidth={1} />
                  )}
                </div>
              )}
              <h2>
                {speaker
                  ? `${seatName(speaker)}${speaker.ai ? " · AI" : ""}`
                  : tx("The floor is open")}
              </h2>
            </div>
            <div className="guided-dialogue" role="status">
              {ownTurn ? (
                <p key={room.turn?.id}>{tx("You have the floor.")}</p>
              ) : last ? (
                <blockquote key={last.id} dir="auto">
                  {last.speaker !== speaker?.id && (
                    <strong>
                      {seatName(
                        room.seats.find(({ id }) => id === last.speaker),
                      )}
                    </strong>
                  )}
                  {typedSpeech ? (
                    <TypedStatement text={last.text} />
                  ) : (
                    last.text
                  )}
                </blockquote>
              ) : (
                <p>
                  {tx(
                    speaker
                      ? "Waiting for a statement from the floor."
                      : "Raise hand to speak",
                  )}
                </p>
              )}
            </div>
          </section>
          <div className="guided-panel guided-floor-controls">
            {ownTurn && room.turn && (
              <GuidedComposer
                key={room.turn.id}
                disabled={disabled}
                onSubmit={(text) =>
                  void act("statement", { text, turn_id: room.turn!.id })
                }
                onPass={() => void act("pass", { turn_id: room.turn!.id })}
              />
            )}
            {room.stage === "debate" && !spectator && (
              <div className="guided-actions">
                {!ownTurn && (
                  <button
                    className="button navy"
                    disabled={disabled || holding}
                    onClick={() => void act("hand")}
                  >
                    <Hand size={17} />
                    {tx(
                      holding ? "In the speaking queue" : "Raise hand to speak",
                    )}
                  </button>
                )}
                <button
                  className="button"
                  disabled={disabled || agreed}
                  onClick={() => void act("end")}
                >
                  {agreed && <Check size={16} />}
                  {tx(
                    agreed
                      ? "You agreed to end debate"
                      : "Request end of debate",
                  )}
                </button>
                <span role="status">
                  {tx("Agreed to end: {{count}} / {{total}}", {
                    count: room.end_agreements.length,
                    total: room.seats.length,
                  })}
                </span>
              </div>
            )}
            {chamberPreview && (
              <p className="guided-floor-rules">{tx(instruction)}</p>
            )}
          </div>
          {room.statements.length > 0 && (
            <details className="guided-panel guided-transcript">
              <summary>{tx("Transcript")}</summary>
              {room.statements.map((row) => (
                <p key={row.id} dir="auto">
                  <strong>
                    {seatName(room.seats.find(({ id }) => id === row.speaker))}
                  </strong>{" "}
                  · {row.text}
                </p>
              ))}
            </details>
          )}
        </>
      )}

      {(room.stage === "vote" || room.stage === "review") && (
        <section className="guided-panel">
          <h2>{tx("Draft resolution")}</h2>
          {room.end_reason && (
            <p>
              {tx(
                room.end_reason === "time"
                  ? "Debate ended when time expired."
                  : "All delegates agreed to end debate.",
              )}
            </p>
          )}
          <div className="guided-draft" dir="auto">
            {room.draft}
          </div>
          <p role="status">
            {tx("Votes cast: {{count}} / {{total}}", {
              count: room.vote_count,
              total: room.seats.length,
            })}
          </p>
          {room.stage === "vote" &&
            !spectator &&
            (room.my_vote ? (
              <p>
                {tx(
                  "Your ballot has been recorded. Waiting for the remaining delegates.",
                )}
              </p>
            ) : (
              <div className="guided-actions">
                {Object.entries(voteLabels).map(([choice, label]) => (
                  <button
                    key={choice}
                    className={choice === "favor" ? "button navy" : "button"}
                    disabled={disabled}
                    onClick={() => void act("vote", { choice })}
                  >
                    {tx(label)}
                  </button>
                ))}
              </div>
            ))}
        </section>
      )}
      {spectator && room.stage === "review" && (
        <div className="guided-actions">
          <button className="button" onClick={() => setSpectatorStart(now)}>
            {tx("Replay AI debate")}
          </button>
        </div>
      )}

      {room.review && (
        <section className="guided-panel">
          <h2>
            {tx(
              room.review.adopted
                ? "Resolution adopted"
                : "Resolution withdrawn",
            )}
          </h2>
          <p>
            {Object.entries(room.review.counts)
              .map(
                ([choice, count]) =>
                  `${tx(voteLabels[choice as Vote])} ${count}`,
              )
              .join(" · ")}
          </p>
          {room.review.delegations.map((entry) => (
            <article className="guided-feedback" key={entry.id}>
              <h4>{seatName(room.seats.find(({ id }) => id === entry.id))}</h4>
              {entry.excerpt && (
                <blockquote dir="auto">{entry.excerpt}</blockquote>
              )}
              <p>
                {tx(
                  !entry.opening
                    ? "Next time, submit an opening position so the committee can compare proposals."
                    : entry.debate_turns === 0
                      ? "Next time, raise your hand to respond to another delegation during free debate."
                      : "Next time, make your proposal easier to evaluate by specifying who acts, when, and how progress is measured.",
                )}
              </p>
            </article>
          ))}
          <button
            className="button navy"
            onClick={() =>
              downloadFile(
                "conference-report.json",
                JSON.stringify(
                  {
                    agenda: conference.agenda,
                    draft: room.draft,
                    statements: room.statements,
                    outcome: room.review,
                    setup: preview ? previewSetup : undefined,
                  },
                  null,
                  2,
                ),
              )
            }
          >
            {tx("Export report")}
          </button>
        </section>
      )}
    </div>
  );
}

function GuidedComposer({
  disabled,
  onSubmit,
  onPass,
}: {
  disabled: boolean;
  onSubmit: (text: string) => void;
  onPass: () => void;
}) {
  const { tx } = useLocale();
  const [text, setText] = useState("");
  return (
    <form
      className="guided-composer"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim()) onSubmit(text);
      }}
    >
      <label htmlFor="guided-statement">{tx("Your statement")}</label>
      <textarea
        id="guided-statement"
        dir="auto"
        maxLength={2000}
        rows={3}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <LiveCaptions canDictate={!disabled} onUseTranscript={setText} />
      <div className="guided-actions">
        <button className="button navy" disabled={disabled || !text.trim()}>
          {tx("Submit statement")}
        </button>
        <button
          type="button"
          className="button"
          disabled={disabled}
          onClick={onPass}
        >
          {tx("Pass the floor")}
        </button>
      </div>
    </form>
  );
}
import { PeaceDove } from "./peace-dove";
