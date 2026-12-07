import { ApiError, type User, type WorkspaceResponse } from "./api";
import { countries, initialState } from "./data";
import type { Conference, DemoState } from "./types";

const key = "mun-ai-formal-demo-v1";
type LocalState = WorkspaceResponse & { user: User };
type DemoTurn = {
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
    mode: "demo";
    sources: [];
  };
  review: unknown;
};

function delegateRequest(
  conference: Conference,
  action: string,
  method: string,
  body: Record<string, unknown>,
) {
  const storage = key + ":delegate:" + conference.id;
  const balanced = {
    assertiveness: 50,
    cooperativeness: 50,
    flexibility: 50,
    initiative: 50,
    formality: 50,
    risk: 50,
  };
  const local: { behavior: typeof balanced; history: DemoTurn[] } = JSON.parse(
    localStorage.getItem(storage) ?? "null",
  ) ?? { behavior: balanced, history: [] };
  if (action === "delegate" && method === "GET")
    return {
      identity: {
        country:
          countries.find((c) => c.id === conference.country)?.name ??
          conference.country,
        committee: conference.committee,
        agenda: conference.agenda,
        official_positions: [],
        sources: [],
      },
      ...local,
      presets: { Balanced: balanced },
      mode: "demo",
      actions: {
        Opening: ["opening"],
        "Moderated debate": ["speech", "reply", "clarify"],
        Caucus: ["offer", "reply"],
        Drafting: ["amendment"],
        Voting: ["vote"],
        Closed: [],
      }[conference.phase],
    };
  if (action === "delegate" && method === "PUT") {
    local.behavior = { ...balanced, ...body };
    localStorage.setItem(storage, JSON.stringify(local));
    return { ok: true };
  }
  if (action === "delegate/turns" && method === "POST") {
    const turn: DemoTurn = {
      id: crypto.randomUUID(),
      created_at: Math.floor(Date.now() / 1000),
      input: String(body.text ?? ""),
      phase: conference.phase,
      scenario:
        local.history.find((item) => item.id === body.repeat_id)?.scenario ??
        crypto.randomUUID(),
      result: {
        mode: "demo",
        sources: [],
        action: String(body.action ?? "speech"),
        text:
          body.language === "zh-CN"
            ? "本代表团建议各方提出一项可核查的承诺，并说明执行期限、资金来源和审查方式。"
            : "Our delegation invites each party to propose one measurable commitment, with a timeline, funding source, and review process.",
        summary:
          body.language === "zh-CN"
            ? "浏览器内置的教学示例"
            : "Built-in educational example",
        next_action: "clarify",
      },
      review: null,
    };
    local.history.unshift(turn);
    localStorage.setItem(storage, JSON.stringify(local));
    return turn;
  }
  const review = /^delegate\/turns\/([^/]+)\/review$/.exec(action);
  const turn = review && local.history.find((item) => item.id === review[1]);
  if (turn) {
    turn.review = body;
    localStorage.setItem(storage, JSON.stringify(local));
    return turn;
  }
  throw new ApiError("delegate_turn_missing", 404);
}
const defaultUser: User = {
  id: "local-visitor",
  email: "demo@example.invalid",
  display_name: "演示代表",
  preferred_language: "zh-CN",
  created_at: 0,
};

function load(): LocalState {
  const saved = localStorage.getItem(key);
  if (saved) return JSON.parse(saved) as LocalState;
  return {
    user: defaultUser,
    state: null,
    version: 0,
    conferences: initialState().conferences.map((c) => ({
      ...c,
      role: "organizer",
      sample: true,
      joinCode: c.id.toUpperCase(),
    })),
  };
}

export function demoRequest<T>(path: string, options: RequestInit): T {
  const data = load();
  const method = options.method ?? "GET";
  const body = typeof options.body === "string" ? JSON.parse(options.body) : {};
  const commit = <R>(result: R) => {
    localStorage.setItem(key, JSON.stringify(data));
    return result as unknown as T;
  };
  if (path === "/auth/me") {
    if (method !== "PATCH") return data.user as T;
    data.user = {
      ...data.user,
      display_name: body.display_name,
      preferred_language: body.preferred_language,
    };
    return commit(data.user);
  }
  if (path === "/auth/logout") return {} as T;
  if (path === "/workspace" || path === "/workspace/bootstrap") {
    if (method === "GET") return data as T;
    if (body.version !== data.version)
      throw new ApiError("revision_conflict", 409);
    data.state = body.state as DemoState;
    data.version++;
    return commit(data);
  }
  if (path === "/conferences") {
    const conference: Conference = {
      title: body.title,
      committee: body.committee,
      agenda: body.agenda,
      mode: body.mode,
      country: body.country,
      id: crypto.randomUUID(),
      phase: "Opening",
      role: "organizer",
      status: "upcoming",
      joinCode: crypto.randomUUID().slice(0, 8).toUpperCase(),
    };
    data.conferences.push(conference);
    return commit(conference);
  }
  if (path === "/conferences/join") {
    const target = data.conferences.find(
      (item) => item.joinCode === String(body.code).toUpperCase(),
    );
    if (!target) throw new ApiError("invitation_not_found", 404);
    return target as T;
  }
  const match = /^\/conferences\/([^/]+)(?:\/(.*))?$/.exec(path);
  const conference =
    match &&
    data.conferences.find((item) => item.id === decodeURIComponent(match[1]));
  if (!match || !conference) throw new ApiError("conference_not_found", 404);
  const action = match[2];
  if (!action) return conference as T;
  if (action === "delegate/assist")
    return {
      mode: "demo",
      text:
        conference.mode === "practice"
          ? "练习对手：你的方案如何实施？请说明资金来源和可核查的结果。"
          : {
              Opening:
                "先梳理议题背景、利益相关方，以及需要从联合国正式文件核实的事实。",
              "Moderated debate":
                "发言大纲：说明立场、列出依据、提出具体行动。",
              Caucus:
                body.stance === "support"
                  ? "指出你支持的条款，并说明它如何解决共同问题。"
                  : body.stance === "oppose"
                    ? "指出难执行的条款、解释原因，并提出替代方案。"
                    : "请对方澄清资金来源、执行时间以及监督方式。",
              Drafting: "建议条款：明确责任、执行期限和进展审查机制。",
              Voting: "比较各方案的收益、代价和执行条件。",
              Closed: "回顾争议焦点与可继续推进的共识。",
            }[conference.phase],
    } as T;
  if (action === "delegate" || action.startsWith("delegate/"))
    return delegateRequest(conference, action, method, body) as T;
  if (action === "configuration") {
    Object.assign(conference, { country: body.country, mode: body.mode });
    return commit(conference);
  }
  if (action === "phase") {
    conference.phase = body.phase;
    conference.status = body.phase === "Closed" ? "completed" : "active";
    return commit(conference);
  }
  if (action === "members") {
    if (method === "GET")
      return [
        {
          user_id: data.user.id,
          display_name: data.user.display_name,
          role: "organizer",
        },
      ] as T;
    throw new ApiError("owner_role_fixed", 400);
  }
  throw new ApiError("backend_unavailable", 503);
}
