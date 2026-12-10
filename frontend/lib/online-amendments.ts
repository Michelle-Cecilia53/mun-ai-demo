"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";

type SharedMotion = {
  id: string;
  text: string;
  proposer: string;
  status: "pending" | "accepted" | "rejected";
  deadline: number;
  is_proposer: boolean;
  can_vote: boolean;
  voted: boolean;
  eligible: number;
  in_favor: number;
  against: number;
};

type SharedBallot = {
  version?: number;
  server_now: number;
  motion: SharedMotion | null;
  accepted: { id: string; text: string; resolved_at: number } | null;
};

const errors: Record<string, string> = {
  amendment_pending: "已有修订动议正在表决，请等这轮结束。",
  amendment_no_other_delegates: "至少需要一位其他代表通过邀请码加入同一会场。",
  amendment_ineligible: "你没有这项动议的投票资格。",
  amendment_closed: "该动议表决已结束。",
  amendment_retry: "其他代表正在投票，请重试。",
};

export function useOnlineAmendments(conferenceId: string, enabled: boolean) {
  const [ballot, setBallot] = useState<SharedBallot>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(true);
  const endpoint = `/conferences/${encodeURIComponent(conferenceId)}/amendments`;

  function accept(next: SharedBallot) {
    setBallot((current) =>
      (current?.version ?? 0) > (next.version ?? 0) ||
      (current?.version === next.version &&
        current &&
        current.server_now > next.server_now)
        ? current
        : next,
    );
  }

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let timer: number | undefined;
    async function poll() {
      try {
        const next = await api<SharedBallot>(endpoint, {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          accept(next);
          setConnected(true);
        }
      } catch {
        if (!controller.signal.aborted) setConnected(false);
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(poll, 1000);
      }
    }
    void poll();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [enabled, endpoint]);

  async function send(path: string, body: Record<string, unknown>) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      accept(
        await api<SharedBallot>(path, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      );
      return true;
    } catch (failure) {
      const code = failure instanceof ApiError ? failure.code : "";
      setError(errors[code] ?? "无法发送动议或选票，请检查网络后重试。");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return {
    ballot: enabled ? ballot : undefined,
    error,
    busy,
    connected,
    propose: (text: string) => send(endpoint, { text }),
    vote: (id: string, approve: boolean) =>
      send(`${endpoint}/${encodeURIComponent(id)}/vote`, { approve }),
  };
}
