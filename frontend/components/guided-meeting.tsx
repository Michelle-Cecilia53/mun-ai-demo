"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { shareResolutionWithLab } from "@/lib/draft-lab";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  Hand,
  Folder,
  Landmark,
  Radio,
} from "lucide-react";
import { api, ApiError, authError } from "@/lib/api";
import { countries } from "@/lib/data";
import { useLocale } from "@/lib/i18n";
import { downloadFile } from "@/lib/repository";
import { saveDemoConference } from "@/lib/conference-history";
import { useDemo } from "@/lib/store";
import { useOnlineAmendments } from "@/lib/online-amendments";
import { useAuth } from "@/lib/auth";
import { delegatePortrait } from "@/lib/avatar";
import { AvatarPortrait } from "./avatar-portrait";
import type { Conference } from "@/lib/types";
import { PreviewFlag } from "./preview-flag";
import { CountryBriefs } from "./country-briefs";
import { PreparationDossier } from "./preparation-dossier";
import { MeetingGuide } from "./meeting-guide";
import { LiveCaptions } from "./live-captions";
import { Nation } from "./ui";
import { DraftProjection } from "./draft-projection";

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
  amendment_ends?: number;
  ballot_ends?: number;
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
  const quickStart = params.get("start") === "1";
  const liveMatch =
    quickStart &&
    mode === "human" &&
    process.env.NEXT_PUBLIC_STATIC_DEMO !== "1";
  return (
    <main className="guided-preview-page">
      {liveMatch ? (
        <DirectMatch />
      ) : (
        <PreviewSession
          quickStart={quickStart}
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
      )}
    </main>
  );
}

function DirectMatch() {
  const { status } = useAuth();
  const { tx } = useLocale();
  const router = useRouter();
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const returnPath = "/conference-preview?mode=human&start=1";

  useEffect(() => {
    if (status !== "authenticated" || inFlight.current || error) return;
    inFlight.current = true;
    void api<{ id: string }>("/match", { method: "POST", body: "{}" })
      .then(({ id }) =>
        router.replace(`/conference?id=${encodeURIComponent(id)}&tab=meeting`),
      )
      .catch((failure) => {
        inFlight.current = false;
        setError(authError(failure));
      });
  }, [status, error, router]);

  return (
    <section className="guided-panel guided-room">
      <h1>{tx("Quick match")}</h1>
      {error ? (
        <>
          <p role="alert">{tx(error)}</p>
          <button
            type="button"
            className="button navy"
            onClick={() => setError("")}
          >
            {tx("Start matching")}
          </button>
        </>
      ) : status === "unauthenticated" ? (
        <Link
          className="button navy"
          href={`/login?next=${encodeURIComponent(returnPath)}`}
        >
          {tx("Log in")}
        </Link>
      ) : (
        <p role="status">
          {tx(
            status === "unavailable"
              ? "Online matching requires the connected meeting server."
              : "Finding a match…",
          )}
        </p>
      )}
    </section>
  );
}

function PreviewSession({
  conference,
  designSample,
  quickStart,
}: {
  conference: Conference;
  quickStart: boolean;
  designSample: boolean;
}) {
  const { tx, locale } = useLocale();
  const [setup, setSetup] = useState(defaultPreviewSetup);
  const [started, setStarted] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  if (started) {
    return (
      <>
        {quickStart && conference.mode === "human" && (
          <p className="guided-panel">公开演示 · 其他席位由系统模拟</p>
        )}
        <GuidedMeeting
          preview
          previewSetup={setup}
          onPrepare={() => setStarted(false)}
          conference={{ ...conference, country: setup.firstCountry }}
        />
      </>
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
            <button
              type="submit"
              className="meeting-design-solo"
              disabled={!hydrated}
            >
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
        <Link
          className="button"
          href={spectator ? "/lab" : "/conference-history"}
        >
          {tx(spectator ? "Open AI research workspace" : "Conference history")}
        </Link>
      </header>
      <nav className="guided-actions" aria-label="会议模式">
        {(
          [
            ["human", "真人 × 真人"],
            ["practice", "真人 × AI"],
            ["research", "AI × AI"],
          ] as const
        ).map(([mode, label]) => (
          <Link
            className={`button${conference.mode === mode ? " navy" : ""}`}
            key={mode}
            aria-current={conference.mode === mode ? "page" : undefined}
            href={`/conference-preview?mode=${mode}`}
          >
            {label}
          </Link>
        ))}
      </nav>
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
          <button className="button navy" type="submit" disabled={!hydrated}>
            {tx(hasAI ? "Start meeting" : "Start solo demo")}
          </button>
        </div>
      </form>
    </div>
  );
}

const amendmentSeconds = 90;
const ballotSeconds = 30;
const ballotWarningSeconds = 10;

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
    amendment_ends: stage === "vote" ? now + amendmentSeconds : undefined,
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
    { ends: debateEnds + 18, room: { ...vote, statements } },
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
  localWorkspace = false,
}: {
  conference: Conference;
  preview?: boolean;
  previewSetup?: PreviewSetup;
  onPrepare?: () => void;
  localWorkspace?: boolean;
}) {
  const { tx, locale } = useLocale();
  const { update } = useDemo();
  const router = useRouter();
  const { user } = useAuth();
  const roomKey =
    localWorkspace && user ? `mun-guided-room:${user.id}:${conference.id}` : "";
  const endpoint = `/conferences/${encodeURIComponent(conference.id)}/room`;
  const zh = locale === "zh-CN";
  const spectator = preview && conference.mode === "research";
  const [interactiveRoom, setRoom] = useState<Room | undefined>(() =>
    preview
      ? previewRoom(
          "lobby",
          conference.mode,
          zh,
          1000,
          localWorkspace
            ? { ...previewSetup, firstCountry: conference.country }
            : previewSetup,
        )
      : undefined,
  );
  const [now, setNow] = useState(() => (preview ? 1000 : Date.now() / 1000));
  const [spectatorStart, setSpectatorStart] = useState<number>();
  const timeline = useMemo(
    () =>
      spectator && spectatorStart !== undefined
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
      localWorkspace ||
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
    localWorkspace,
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
  const [stageClock, setStageClock] = useState<{
    stage: Stage;
    started: number;
    elapsed: Partial<Record<Stage, number>>;
  }>();
  const [sessionStart, setSessionStart] = useState(now);
  const [localLoaded, setLocalLoaded] = useState(false);
  const [resumeClock, setResumeClock] = useState(1000);
  const [guideRequest, setGuideRequest] = useState(0);
  const openGuide = () => setGuideRequest((request) => request + 1);
  const [doveSuggestion, setDoveSuggestion] = useState<{ text: string }>();
  const onlineHuman =
    conference.mode === "human" &&
    (localWorkspace || !preview) &&
    process.env.NEXT_PUBLIC_STATIC_DEMO !== "1";
  const online = useOnlineAmendments(conference.id, onlineHuman);
  const onlineMotion = online.ballot?.motion;
  const onlineVoteDialog = useRef<HTMLDialogElement>(null);
  const [appliedMotion, setAppliedMotion] = useState("");
  const [dismissedMotion, setDismissedMotion] = useState("");
  const [preparationNotes, setPreparationNotes] = useState("");
  const [loadedDossierKey, setLoadedDossierKey] = useState("");
  const dossierKey =
    conference.mode === "human" && !roomKey
      ? `mun-dossier:${user?.id ?? "guest"}:${conference.id}`
      : "";
  useEffect(() => {
    if (!dossierKey) return;
    try {
      setPreparationNotes(localStorage.getItem(dossierKey) ?? "");
    } catch {}
    setLoadedDossierKey(dossierKey);
  }, [dossierKey]);
  useEffect(() => {
    if (!dossierKey || loadedDossierKey !== dossierKey) return;
    try {
      localStorage.setItem(dossierKey, preparationNotes);
    } catch {}
  }, [dossierKey, loadedDossierKey, preparationNotes]);
  const [pendingStage, setPendingStage] = useState<Stage>();
  const stageDialog = useRef<HTMLDialogElement>(null);
  const stageSnapshots = useRef<
    Partial<Record<Stage, { room: Room; left: number }>>
  >({});
  const [draftNotes, setDraftNotes] = useState<string>();
  const [amendment, setAmendment] = useState("");
  const amendmentDialog = useRef<HTMLDialogElement>(null);
  const ballotButton = useRef<HTMLButtonElement>(null);
  const [topic, setTopic] = useState("");
  const [reviewNotice, setReviewNotice] = useState("");
  const [finalCommentary, setFinalCommentary] = useState("");
  const [finalError, setFinalError] = useState("");
  const [finalBusy, setFinalBusy] = useState(false);

  useEffect(() => {
    if (!roomKey) return;
    try {
      const raw = localStorage.getItem(roomKey);
      if (raw) {
        const saved = JSON.parse(raw) as {
          room?: Room;
          now?: number;
          draftNotes?: string;
          preparationNotes?: string;
          appliedMotion?: string;
          stageClock?: typeof stageClock;
          snapshots?: typeof stageSnapshots.current;
          sessionStart?: number;
          topic?: string;
        };
        if (
          saved.room &&
          Array.isArray(saved.room.seats) &&
          Number.isFinite(saved.now)
        ) {
          setRoom(saved.room);
          setNow(saved.now!);
          setResumeClock(saved.now!);
          setDraftNotes(saved.draftNotes);
          setPreparationNotes(saved.preparationNotes ?? "");
          setAppliedMotion(saved.appliedMotion ?? "");
          setStageClock(saved.stageClock);
          stageSnapshots.current = saved.snapshots ?? {};
          setSessionStart(saved.sessionStart ?? saved.now!);
          setTopic(saved.topic ?? "");
        }
      }
    } catch {
      /* The local meeting is usable without storage. */
    }
    setLocalLoaded(true);
  }, [roomKey]);
  useEffect(() => {
    if (!roomKey || !localLoaded || !interactiveRoom) return;
    try {
      localStorage.setItem(
        roomKey,
        JSON.stringify({
          room: interactiveRoom,
          now,
          draftNotes,
          preparationNotes,
          appliedMotion,
          stageClock,
          snapshots: stageSnapshots.current,
          sessionStart,
          topic,
        }),
      );
    } catch {
      /* Stay usable when browser storage is unavailable. */
    }
  }, [
    roomKey,
    localLoaded,
    interactiveRoom,
    draftNotes,
    preparationNotes,
    appliedMotion,
    stageClock,
    sessionStart,
    topic,
    Math.floor(now),
  ]);

  useEffect(() => {
    const dialog = onlineVoteDialog.current;
    if (!dialog) return;
    if (onlineMotion?.can_vote && onlineMotion.id !== dismissedMotion) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) dialog.close();
  }, [onlineMotion, dismissedMotion, Boolean(room)]);

  useEffect(() => {
    const accepted = online.ballot?.accepted;
    if (
      !accepted ||
      !room ||
      (roomKey && !localLoaded) ||
      appliedMotion === accepted.id
    )
      return;
    setAppliedMotion(accepted.id);
    // An old result already seen in another browsing session must not rewind the meeting.
    if (
      (online.ballot?.server_now ?? accepted.resolved_at) -
        accepted.resolved_at >
        120 &&
      room.stage !== "vote"
    )
      return;
    const elapsed = Math.max(
      0,
      (online.ballot?.server_now ?? accepted.resolved_at) -
        accepted.resolved_at,
    );
    const reopened = previewRoom(
      "debate",
      conference.mode,
      zh,
      now - elapsed,
      previewSetup,
    );
    setTopic(`修订动议：${accepted.text}`);
    setReviewNotice("");
    amendmentDialog.current?.close();
    setStageClock((clock) => ({
      stage: "debate",
      started: now - elapsed,
      elapsed: { ...clock?.elapsed, debate: 0 },
    }));
    setRoom({
      ...room,
      stage: "debate",
      turn: null,
      debate_ends: reopened.debate_ends,
      end_agreements: [],
      end_reason: undefined,
      review: null,
      my_vote: null,
      vote_count: 0,
      amendment_ends: undefined,
      ballot_ends: undefined,
    });
  }, [
    online.ballot,
    room,
    appliedMotion,
    roomKey,
    localLoaded,
    conference.mode,
    zh,
    now,
    previewSetup,
  ]);

  function openBallot(current: Room, started: number) {
    amendmentDialog.current?.close();
    setRoom({
      ...current,
      ballot_ends: started + ballotSeconds,
      vote_count: current.seats.length - 1,
    });
  }

  async function submitAmendment(current: Room) {
    if (onlineHuman) {
      if (await online.propose(amendment.trim())) {
        setAmendment("");
        amendmentDialog.current?.close();
      }
      return;
    }
    amendmentDialog.current?.close();
    if (current.ballot_ends || now >= (current.amendment_ends ?? Infinity))
      return;
    const eligible = current.seats.filter((seat) => seat.id !== current.me);
    const yes = eligible.filter(
      (_, index) => current.ai_cooperation >= 60 + index * 5,
    ).length;
    const tally = `其他代表：${yes} / ${eligible.length} 票赞成重开辩论。`;
    if (yes * 2 <= eligible.length) {
      setReviewNotice(`${tally} 未过半，继续审阅草案。`);
      return;
    }
    setReviewNotice(`${tally} 动议通过。`);
    setTopic(`${tally} 修订动议：${amendment.trim()}`);
    setAmendment("");
    setRoom({
      ...previewRoom("debate", conference.mode, zh, now, previewSetup),
      ai_cooperation: current.ai_cooperation,
      draft: draftNotes ?? current.draft,
      statements: current.statements,
      seats: current.seats,
      end_reason: undefined,
    });
  }

  function finishBallot(current: Room, choice: Vote) {
    const counts = { favor: current.seats.length - 1, against: 0, abstain: 0 };
    counts[choice] += 1;
    const result = previewRoom(
      "review",
      conference.mode,
      zh,
      now,
      previewSetup,
    );
    if (!result.review) return;
    setRoom({
      ...current,
      stage: "review",
      my_vote: choice,
      vote_count: current.seats.length,
      draft: draftNotes ?? current.draft,
      review: {
        ...result.review,
        adopted: counts.favor * 3 > current.seats.length * 2,
        counts,
        delegations: current.seats.map((seat) => {
          const speeches = current.statements.filter(
            (row) => row.speaker === seat.id,
          );
          return {
            id: seat.id,
            opening: speeches.some((row) => row.stage === "opening"),
            debate_turns: speeches.filter((row) => row.stage === "debate")
              .length,
            excerpt: speeches.at(-1)?.text ?? "",
          };
        }),
      },
    });
  }

  useEffect(() => {
    if (!preview || spectator || !room || room.stage !== "vote" || room.my_vote)
      return;
    if (room.ballot_ends !== undefined) {
      if (now >= room.ballot_ends) {
        setReviewNotice("投票时间已到，你的席位已记为弃权。");
        finishBallot(room, "abstain");
      }
      return;
    }
    const reviewDeadline =
      room.amendment_ends ?? room.server_now + amendmentSeconds;
    if (
      now >= reviewDeadline &&
      onlineMotion?.status !== "pending" &&
      (!online.ballot?.accepted || online.ballot.accepted.id === appliedMotion)
    ) {
      setReviewNotice("草案审阅时间已到，现进入正式表决。");
      openBallot(room, reviewDeadline);
    }
  }, [
    now,
    room,
    preview,
    spectator,
    onlineMotion?.status,
    online.ballot?.accepted,
    appliedMotion,
  ]);

  useEffect(() => {
    if (room?.stage === "vote" && room.ballot_ends) {
      ballotButton.current?.focus({ preventScroll: true });
      ballotButton.current
        ?.closest("section")
        ?.scrollIntoView({ block: "center" });
    }
  }, [room?.stage, room?.ballot_ends]);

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
        () => setNow(resumeClock + (Date.now() - started) / 1000),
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
  }, [endpoint, preview, resumeClock]);

  const stage = room?.stage;
  useLayoutEffect(() => {
    setDoveSuggestion(undefined);
  }, [stage, room?.ballot_ends]);
  useEffect(() => {
    if (!stage) return;
    setStageClock((previous) => {
      if (previous?.stage === stage) return previous;
      const elapsed = { ...previous?.elapsed };
      if (previous)
        elapsed[previous.stage] =
          (elapsed[previous.stage] ?? 0) + Math.max(0, now - previous.started);
      return { stage, started: now, elapsed };
    });
  }, [stage]);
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

  function jumpStage(target: Stage, restart: boolean) {
    if (
      !room ||
      target === room.stage ||
      conference.mode === "human" ||
      !preview
    )
      return;
    const current = room.stage;
    const accumulated = {
      ...stageClock?.elapsed,
      [current]:
        (stageClock?.elapsed[current] ?? 0) +
        Math.max(0, now - (stageClock?.started ?? now)),
    };
    const carriedTime = restart ? 0 : (accumulated[target] ?? 0);
    stageSnapshots.current[current] = { room, left: now };
    setStageClock({
      stage: target,
      started: now,
      elapsed: { ...accumulated, [target]: carriedTime },
    });
    setCooperation(undefined);
    setAmendment("");
    setReviewNotice("");
    if (spectator) {
      const offsets = {
        lobby: 0,
        opening: 0,
        debate: 24,
        vote: 48,
        review: 66,
      };
      const lengths = {
        lobby: Infinity,
        opening: 24,
        debate: 24,
        vote: 18,
        review: Infinity,
      };
      setSpectatorStart(
        target === "lobby"
          ? undefined
          : now -
              offsets[target] -
              Math.min(carriedTime, lengths[target] - 0.5),
      );
      return;
    }
    const saved = restart ? undefined : stageSnapshots.current[target];
    const next = previewRoom(target, conference.mode, zh, now, previewSetup);
    const shift = saved ? now - saved.left : -carriedTime;
    const source = saved?.room ?? next;
    setRoom({
      ...source,
      statements: room.statements,
      seats: room.seats,
      draft: room.draft,
      ai_cooperation: room.ai_cooperation,
      turn: source.turn && {
        ...source.turn,
        deadline: source.turn.deadline + shift,
      },
      debate_ends:
        source.debate_ends === null ? null : source.debate_ends + shift,
      amendment_ends:
        source.amendment_ends === undefined
          ? undefined
          : source.amendment_ends + shift,
      ballot_ends:
        source.ballot_ends === undefined
          ? undefined
          : source.ballot_ends + shift,
    });
  }

  async function act(
    action: string,
    options: Record<string, string | number> = {},
  ) {
    if (busy || connection) return;
    if (preview && room) {
      if (action === "start") {
        if (spectator) setSpectatorStart(now);
        else
          setRoom({
            ...previewRoom("opening", conference.mode, zh, now, previewSetup),
            ai_cooperation: room.ai_cooperation,
            seats: room.seats,
          });
      }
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
        next.draft = room.draft;
        next.ai_cooperation = room.ai_cooperation;
        next.seats = room.seats;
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
        next.statements = [...room.statements];
        if (action === "statement")
          next.statements.push({
            id: (room.statements.at(-1)?.id ?? 0) + 1,
            speaker: room.me,
            stage: room.stage === "opening" ? "opening" : "debate",
            text: String(options.text),
          });
        setRoom(next);
      }
      if (action === "end") {
        setReviewNotice("");
        setRoom({
          ...room,
          stage: "vote",
          turn: null,
          queue: [],
          debate_ends: null,
          end_reason: "unanimous",
          amendment_ends: now + amendmentSeconds,
          ballot_ends: undefined,
          vote_count: 0,
          draft: draftNotes ?? room.draft,
        });
      }
      if (action === "vote" && room.stage === "vote" && room.ballot_ends) {
        const expired = now >= room.ballot_ends;
        if (expired) setReviewNotice("投票时间已到，你的席位已记为弃权。");
        finishBallot(room, expired ? "abstain" : (options.choice as Vote));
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
  const reviews = room.seats.map((seat) => {
    const statements = room.statements.filter(
      (speech) => speech.speaker === seat.id,
    );
    const opening = statements.filter(
      (speech) => speech.stage === "opening",
    ).length;
    const debate = statements.length - opening;
    return {
      id: seat.id,
      name: seatName(seat),
      opening,
      debate,
      takeaway: statements
        .at(-1)
        ?.text.match(/^[^。！？.!?\n]+[。！？.!?]?/)?.[0]
        .slice(0, 160),
      excerpts: statements.slice(-3).map((speech) => speech.text.slice(0, 260)),
      suggestion: !statements.length
        ? "本场没有可供点评的发言。下次可以先提交一条开场立场。"
        : !opening
          ? "已参与辩论。下次也可以在立论阶段先交代代表团的基本立场。"
          : !debate
            ? "已完成立论。下次可以在自由辩论中引用上一位代表的具体论点并回应。"
            : "既提出了开场立场，也参与了自由辩论。可进一步说明提案的责任主体、执行期限与评估指标。",
    };
  });
  const canGenerateCommentary =
    (!preview || localWorkspace) && process.env.NEXT_PUBLIC_STATIC_DEMO !== "1";

  async function generateFinalCommentary() {
    setFinalBusy(true);
    setFinalError("");
    try {
      const result = await api<{ mode: "demo" | "live"; text: string }>(
        `/conferences/${encodeURIComponent(conference.id)}/delegate/assist`,
        {
          method: "POST",
          body: JSON.stringify({
            purpose: "meeting_review",
            phase: "Closed",
            language: locale,
            notes: JSON.stringify(
              reviews.map(({ name, opening, debate, excerpts }) => ({
                name,
                opening,
                debate,
                excerpts: excerpts.slice(-2).map((text) => text.slice(0, 160)),
              })),
            ).slice(0, 6000),
          }),
        },
      );
      setFinalCommentary(result.text);
    } catch (error) {
      setFinalError(tx(authError(error)));
    } finally {
      setFinalBusy(false);
    }
  }
  const position = (id: string) => room.queue.indexOf(id);
  const onFloor = room.stage === "opening" || room.stage === "debate";
  const chamberOnFloor = onFloor;
  const last = chamberOnFloor
    ? room.statements
        .filter((statement) => statement.speaker === speaker?.id)
        .at(-1)
    : room.statements.at(-1);
  const typedSpeech =
    conference.mode === "practice" && ai && last?.speaker === ai.id;
  const disabled = busy || connection;
  const localVoting = preview && room.stage === "vote" && !spectator;
  const awaitingAmendments = localVoting && !room.ballot_ends;
  const ballotRemaining = room.ballot_ends
    ? Math.max(0, Math.ceil(room.ballot_ends - now))
    : 0;
  const ballotUrgent =
    localVoting &&
    Boolean(room.ballot_ends) &&
    ballotRemaining <= ballotWarningSeconds;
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
    <div
      className="guided-room guided-meeting-view"
      data-stage={room.stage}
      dir="auto"
    >
      {onlineHuman && (
        <>
          <dialog
            ref={onlineVoteDialog}
            className="guided-amendment-dialog"
            aria-labelledby="online-amendment-title"
            onCancel={() => setDismissedMotion(onlineMotion?.id ?? "")}
          >
            <h2 id="online-amendment-title">是否就这项修改重开自由辩论？</h2>
            {onlineMotion && (
              <>
                <p>{onlineMotion.proposer} 提出</p>
                <p className="guided-amendment-text">{onlineMotion.text}</p>
                <p>
                  {onlineMotion.in_favor} / {onlineMotion.eligible}{" "}
                  位有权投票的代表赞成。
                </p>
                {online.error && <p role="alert">{online.error}</p>}
                <div className="guided-actions">
                  <button
                    type="button"
                    className="button navy"
                    disabled={online.busy || !onlineMotion.can_vote}
                    onClick={() => void online.vote(onlineMotion.id, true)}
                  >
                    赞成重开
                  </button>
                  <button
                    type="button"
                    className="button"
                    disabled={online.busy || !onlineMotion.can_vote}
                    onClick={() => void online.vote(onlineMotion.id, false)}
                  >
                    反对重开
                  </button>
                </div>
              </>
            )}
          </dialog>
          {onlineMotion && (
            <section
              className="guided-panel online-amendment-status"
              aria-label="修订动议表决结果"
            >
              <strong>
                修订动议 ·{" "}
                {onlineMotion.status === "pending"
                  ? "其他代表表决中"
                  : onlineMotion.status === "accepted"
                    ? "通过，重开自由辩论"
                    : "未获过半支持"}
              </strong>
              <p className="guided-amendment-text">{onlineMotion.text}</p>
              <p>
                赞成 {onlineMotion.in_favor} · 反对 {onlineMotion.against} ·
                有权投票 {onlineMotion.eligible} 人
              </p>
              {onlineMotion.can_vote && dismissedMotion === onlineMotion.id && (
                <button
                  type="button"
                  className="button navy"
                  onClick={() => setDismissedMotion("")}
                >
                  打开投票
                </button>
              )}
            </section>
          )}
        </>
      )}
      {conference.mode === "human" && (
        <PreparationDossier
          notes={preparationNotes}
          onChange={setPreparationNotes}
        />
      )}
      <dialog
        ref={stageDialog}
        className="guided-amendment-dialog"
        aria-labelledby="guided-stage-dialog-title"
        onClose={() => setPendingStage(undefined)}
      >
        <h2 id="guided-stage-dialog-title">
          {zh ? "切换会议阶段" : "Switch meeting stage"}
        </h2>
        <p>
          {pendingStage && tx(phases.find(([id]) => id === pendingStage)![1])}
        </p>
        <p>
          {zh
            ? "继续计时会沿用该阶段已记录的时间。重新计时会从零开始。"
            : "Continue to keep the elapsed time for this stage, or restart its timer from zero."}
        </p>
        <div className="guided-actions">
          <button
            type="button"
            className="button"
            onClick={() => stageDialog.current?.close()}
          >
            {zh ? "取消" : "Cancel"}
          </button>
          {[false, true].map((restart) => (
            <button
              key={String(restart)}
              type="button"
              className={restart ? "button" : "button navy"}
              onClick={() => {
                if (pendingStage) jumpStage(pendingStage, restart);
                stageDialog.current?.close();
              }}
            >
              {restart
                ? zh
                  ? "重新计时"
                  : "Restart timer"
                : zh
                  ? "继续计时"
                  : "Continue timer"}
            </button>
          ))}
        </div>
      </dialog>
      <MeetingGuide requested={guideRequest} spectator={spectator} />
      {room.stage === "debate" && topic && (
        <section className="guided-panel" aria-label="草案争议小议题">
          <strong>本轮小议题</strong>
          <p>{topic}</p>
        </section>
      )}
      {(!spectator || room.stage === "lobby") && (
        <PeaceDove
          onOpenGuide={openGuide}
          preview={
            preview &&
            (!localWorkspace || process.env.NEXT_PUBLIC_STATIC_DEMO === "1")
          }
          simulatedPhase={localWorkspace}
          conference={{
            ...conference,
            phase:
              room.stage === "debate"
                ? "Caucus"
                : room.stage === "vote"
                  ? awaitingAmendments
                    ? "Drafting"
                    : "Voting"
                  : room.stage === "review"
                    ? "Closed"
                    : room.stage === "opening"
                      ? "Moderated debate"
                      : "Opening",
          }}
          latestStatement={room.statements.at(-1)?.text}
          notes={JSON.stringify({
            stage: room.stage,
            preparation: preparationNotes.slice(0, 2500),
            statements: room.statements.slice(-6),
            draft: draftNotes ?? room.draft,
          }).slice(0, 6000)}
          onInsert={(suggestion) => {
            if (room.stage === "lobby")
              setPreparationNotes((current) =>
                [current, suggestion]
                  .filter(Boolean)
                  .join("\n\n")
                  .slice(0, 5000),
              );
            else if (room.stage === "vote")
              setDraftNotes((current) =>
                [current ?? room.draft, suggestion]
                  .filter(Boolean)
                  .join("\n\n"),
              );
            else setDoveSuggestion({ text: suggestion });
          }}
        />
      )}
      <header className="guided-heading">
        <div>
          <h1>{conference.title}</h1>
          <p>{conference.agenda}</p>
        </div>
        {preview ? (
          <Link
            className="button"
            href={spectator ? "/lab" : "/conference-history"}
          >
            {tx(
              spectator ? "Open AI research workspace" : "Conference history",
            )}
          </Link>
        ) : (
          <Link href={`/dashboard?mode=${conference.mode}`}>
            {tx("My conferences")}
          </Link>
        )}
      </header>
      {spectator && (
        <button type="button" className="button" onClick={openGuide}>
          查看会场攻略
        </button>
      )}
      <div className="guided-progress-summary">
        <strong>{tx("Conference progress")}</strong>
        <span>
          {zh ? "本次会场用时" : "Time in this session"}{" "}
          <time>{clock(Math.max(0, now - sessionStart), 0)}</time>
        </span>
      </div>
      <ol
        className="guided-steps guided-progress"
        aria-label={tx("Conference progress")}
      >
        {phases.map(([id, label], index) => {
          const current = room.stage === id;
          const elapsed =
            (stageClock?.elapsed[id] ?? 0) +
            (stageClock?.stage === id
              ? Math.max(0, now - stageClock.started)
              : 0);
          const visited = current || elapsed > 0;
          const content = (
            <>
              <span className="guided-progress-index">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="guided-progress-label">{tx(label)}</span>
              <time>{visited ? clock(elapsed, 0) : "—"}</time>
            </>
          );
          return (
            <li
              key={id}
              aria-current={current ? "step" : undefined}
              data-visited={visited}
            >
              {preview && conference.mode !== "human" ? (
                <button
                  aria-pressed={current}
                  onClick={() => {
                    if (current) return;
                    setPendingStage(id);
                    stageDialog.current?.showModal();
                  }}
                >
                  {content}
                </button>
              ) : (
                <div className="guided-progress-step">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
      <div
        className={
          chamberOnFloor ? "guided-chamber-rail" : "guided-rail-contents"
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
                data-delegate-seat={chamberOnFloor ? seat.id : undefined}
                aria-current={speaker?.id === seat.id ? "step" : undefined}
              >
                {chamberOnFloor || room.stage === "lobby" ? (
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
          <CountryBriefs
            countries={[
              ...new Map(
                room.seats.map((seat) => [
                  seat.country,
                  { code: seat.country, name: seatName(seat) },
                ]),
              ).values(),
            ]}
            agenda={conference.agenda}
            locale={locale}
            conferenceId={
              process.env.NEXT_PUBLIC_STATIC_DEMO !== "1" &&
              (localWorkspace || !preview)
                ? conference.id
                : undefined
            }
          />
          <section className="guided-preparation">
            <h3 className="guided-preparation-heading">
              <Folder size={25} aria-hidden="true" />{" "}
              {zh ? "研究会议议题" : "Research the agenda"}
            </h3>
            <p>
              <strong>{conference.agenda}</strong>
            </p>
            <p>
              {zh
                ? "先想清楚议题影响谁、你的代表团关注什么，再记下一条依据和一项可执行的建议。卡住时，可以请右下角的和平鸽帮你列调研问题或整理立论提纲。"
                : "Identify who is affected and what your delegation cares about. Note one piece of evidence and one practical proposal. Ask Peace Dove for research questions or an opening outline."}
            </p>
            <label className="field">
              {zh ? "我的准备笔记" : "My preparation notes"}
              <textarea
                rows={5}
                maxLength={5000}
                value={preparationNotes}
                placeholder={
                  zh
                    ? "代表团立场、待核实的事实、想提出的方案…"
                    : "Delegation position, facts to verify, proposed action…"
                }
                onChange={(event) => setPreparationNotes(event.target.value)}
              />
            </label>
          </section>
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
            {onPrepare && (
              <button type="button" className="button" onClick={onPrepare}>
                {zh ? "调整席位设置" : "Change delegation setup"}
              </button>
            )}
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
            {chamberOnFloor && (
              <PreviewFlagMotion speaker={speaker} seats={room.seats} />
            )}
            <div className="guided-floor-speaker" key={speaker?.id ?? "open"}>
              {!chamberOnFloor && (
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
                suggestion={doveSuggestion}
                onUseSuggestion={() => setDoveSuggestion(undefined)}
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
            {chamberOnFloor && (
              <p className="guided-floor-rules">{tx(instruction)}</p>
            )}
          </div>
          {room.statements.length > 0 && (
            <details className="guided-panel guided-transcript" open>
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
          {reviewNotice && <p role="status">{reviewNotice}</p>}
          {room.stage === "vote" && !spectator && !room.my_vote && (
            <div className="guided-vote-callout">
              <div>
                <strong>
                  {awaitingAmendments
                    ? "草案审阅进行中"
                    : "表决进行中 · 尚未投票"}
                </strong>
                <p>
                  {awaitingAmendments
                    ? "全员认同当前草案，或审阅倒计时结束后，进入正式投票。"
                    : "请在投票区选择赞成、反对或弃权。"}
                </p>
              </div>
              <a
                className="button navy"
                href={
                  awaitingAmendments ? "#guided-amendments" : "#guided-ballot"
                }
              >
                {awaitingAmendments ? "前往草案审阅" : "前往投票"}{" "}
                <span aria-hidden="true">↓</span>
              </a>
            </div>
          )}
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
          {draftNotes !== undefined && (
            <label className="field">
              我的草案修订稿
              <textarea
                rows={5}
                value={draftNotes}
                onChange={(event) => setDraftNotes(event.target.value)}
              />
            </label>
          )}
          {awaitingAmendments && (
            <section
              className="guided-ballot"
              id="guided-amendments"
              aria-labelledby="guided-amendment-title"
            >
              <h3 id="guided-amendment-title">对草案提出修改</h3>
              <p className="guided-ballot-count">
                审阅剩余{" "}
                <time>
                  {clock(
                    room.amendment_ends ?? room.server_now + amendmentSeconds,
                    now,
                  )}
                </time>
              </p>
              <p>
                {onlineHuman
                  ? "你可以提出修订，由其他加入会场的代表表决是否重开辩论。"
                  : "你可以代表自己的席位提出修订，或认同当前草案。本地会场的其他席位由模拟代表操作。"}
              </p>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (amendment.trim()) amendmentDialog.current?.showModal();
                }}
              >
                <label className="field">
                  修改建议
                  <textarea
                    rows={3}
                    maxLength={400}
                    value={amendment}
                    placeholder="写明要修改的条款和建议内容"
                    onChange={(event) => setAmendment(event.target.value)}
                  />
                </label>
                <div className="guided-actions">
                  <button
                    className="button navy"
                    type="submit"
                    disabled={
                      !amendment.trim() ||
                      (onlineHuman &&
                        (onlineMotion?.status === "pending" ||
                          !online.connected))
                    }
                  >
                    提出修改
                  </button>
                  <button
                    className="button"
                    type="button"
                    disabled={onlineMotion?.status === "pending"}
                    onClick={() => {
                      setReviewNotice(
                        onlineHuman
                          ? "已进入正式表决。"
                          : "全员认同当前草案，现进入正式表决。",
                      );
                      openBallot(room, now);
                    }}
                  >
                    认同当前草案
                  </button>
                </div>
              </form>
              {onlineHuman && !online.connected && (
                <p role="status">正在重新连接在线表决服务。</p>
              )}
              <dialog
                className="guided-amendment-dialog"
                ref={amendmentDialog}
                aria-labelledby="guided-amendment-question"
              >
                <h3 id="guided-amendment-question">将修改提交其他代表表决？</h3>
                <p className="guided-amendment-text">{amendment.trim()}</p>
                <p>
                  提案代表不参与这次表决。其他代表超过半数赞成，才会重开自由辩论。
                </p>
                <p>
                  {onlineHuman
                    ? "其他已加入会场的代表会收到投票弹窗，你可以查看实时票数。"
                    : "在当前模拟会场，其他席位按模拟规则表态。"}
                </p>
                {onlineHuman && online.error && (
                  <p role="alert">{online.error}</p>
                )}
                <div className="guided-actions">
                  <button
                    type="button"
                    className="button"
                    onClick={() => amendmentDialog.current?.close()}
                  >
                    返回修改
                  </button>
                  <button
                    type="button"
                    className="button navy"
                    disabled={online.busy}
                    onClick={() => void submitAmendment(room)}
                  >
                    提交其他代表表决
                  </button>
                </div>
              </dialog>
            </section>
          )}
          <DraftProjection draft={draftNotes ?? room.draft} />
          {room.stage === "vote" &&
            !spectator &&
            !awaitingAmendments &&
            (room.my_vote ? (
              <p>
                {tx(
                  "Your ballot has been recorded. Waiting for the remaining delegates.",
                )}
              </p>
            ) : (
              <section
                className="guided-ballot"
                id="guided-ballot"
                aria-labelledby="guided-ballot-title"
                tabIndex={-1}
              >
                <h3 id="guided-ballot-title">决议草案表决</h3>
                <p role="status" className="guided-ballot-count">
                  {tx("Votes cast: {{count}} / {{total}}", {
                    count: room.vote_count,
                    total: room.seats.length,
                  })}
                  {localVoting && (
                    <>
                      {" "}
                      · 投票剩余{" "}
                      <time>{clock(room.ballot_ends ?? now, now)}</time>
                    </>
                  )}
                </p>
                {localVoting &&
                  (ballotUrgent ? (
                    <p role="alert" className="guided-ballot-warning">
                      投票即将结束，请现在投票。逾时自动记为弃权。
                    </p>
                  ) : (
                    <p>请在倒计时结束前投票，未投票将记为弃权。</p>
                  ))}
                <div className="guided-actions">
                  {Object.entries(voteLabels).map(([choice, label]) => (
                    <button
                      key={choice}
                      ref={choice === "favor" ? ballotButton : undefined}
                      className={choice === "favor" ? "button navy" : "button"}
                      disabled={disabled}
                      onClick={() => void act("vote", { choice })}
                    >
                      {tx(label)}
                    </button>
                  ))}
                </div>
              </section>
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
          <div className="guided-actions">
            <button
              className="button navy"
              type="button"
              onClick={() => {
                try {
                  shareResolutionWithLab(conference.title, room.draft);
                  router.push("/lab?from=meeting");
                } catch {
                  setFinalError("浏览器无法保存草案。请先导出会议报告。");
                }
              }}
            >
              将决议草案带入推演实验室
            </button>
          </div>
          <section aria-label="和平鸽会议点评">
            <h3>和平鸽 · 会议点评</h3>
            {reviews.map((entry) => (
              <article className="guided-feedback" key={entry.id}>
                <h4>{entry.name}</h4>
                <p>
                  立论 {entry.opening} 次 · 自由辩论 {entry.debate} 次
                </p>
                {entry.takeaway && (
                  <p dir="auto">最近发言要点：「{entry.takeaway}」</p>
                )}
                {entry.excerpts.length > 0 && (
                  <details>
                    <summary>发言摘要与原文片段</summary>
                    {entry.excerpts.map((text, index) => (
                      <blockquote dir="auto" key={index}>
                        {text}
                      </blockquote>
                    ))}
                  </details>
                )}
                <p>{entry.suggestion}</p>
              </article>
            ))}
            {canGenerateCommentary && (
              <button
                className="button"
                type="button"
                disabled={finalBusy}
                onClick={() => void generateFinalCommentary()}
              >
                {finalBusy ? "和平鸽正在点评…" : "生成和平鸽逐席总结"}
              </button>
            )}
            {finalError && <p role="alert">{finalError}</p>}
            {finalCommentary && (
              <p role="status" style={{ whiteSpace: "pre-wrap" }}>
                {finalCommentary}
              </p>
            )}
          </section>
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
                    peaceDove: { reviews, commentary: finalCommentary },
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
  suggestion,
  onUseSuggestion,
}: {
  disabled: boolean;
  onSubmit: (text: string) => void;
  onPass: () => void;
  suggestion?: { text: string };
  onUseSuggestion: () => void;
}) {
  const { tx } = useLocale();
  const [text, setText] = useState("");
  useEffect(() => {
    if (!suggestion) return;
    setText((current) =>
      [current, suggestion.text].filter(Boolean).join("\n\n").slice(0, 2000),
    );
    onUseSuggestion();
  }, [suggestion, onUseSuggestion]);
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
