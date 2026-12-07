import type { Conference, DemoState } from "./types";
import type { Locale } from "./i18n";
export type User = {
  id: string;
  email: string;
  display_name: string;
  preferred_language: Locale;
  created_at: number;
};
export class ApiError extends Error {
  constructor(
    public code: string,
    public status: number,
  ) {
    super(code);
  }
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  if (process.env.NEXT_PUBLIC_STATIC_DEMO === "1") {
    return (await import("./static-demo-api")).demoRequest<T>(path, options);
  }
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      ...options,
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json", ...options.headers },
    });
  } catch {
    throw new ApiError("backend_unavailable", 503);
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new ApiError("backend_unavailable", 503);
  }
  if (!response.ok) {
    const code = (body as { code?: string })?.code ?? "request_failed";
    if (
      response.status === 401 &&
      path !== "/auth/login" &&
      !(path === "/auth/me" && (!options.method || options.method === "GET"))
    )
      window.dispatchEvent(new Event("mun-session-expired"));
    throw new ApiError(code, response.status);
  }
  return body as T;
}
export function authError(error: unknown) {
  const code = error instanceof ApiError ? error.code : "";
  return (
    (
      {
        delegate_configuration: "The delegate provider needs a key and model.",
        delegate_provider_error:
          "The delegate provider could not complete the request.",
        delegate_credentials: "The delegate provider rejected its credentials.",
        delegate_timeout: "The delegate request timed out.",
        delegate_rate_limit:
          "Delegate request limit reached. Try again in a minute.",
        delegate_invalid_output: "The delegate returned an invalid response.",
        delegate_phase:
          "This action is unavailable in the current conference phase.",
        delegate_comparison:
          "These responses must use the same scenario and configuration.",
        delegate_turn_missing: "This delegate response is unavailable.",
        invalid_credentials: "The email or password is incorrect.",
        email_exists: "An account with this email already exists.",
        validation_failed: "Check the information you entered.",
        session_expired: "Your session expired. Please sign in again.",
        permission_denied: "You do not have permission to perform this action.",
        conference_not_found:
          "This conference is unavailable or you do not have access.",
        invitation_not_found: "That invitation code was not found.",
        rate_limited: "Too many attempts. Please wait a minute and try again.",
        revision_conflict:
          "This workspace changed in another tab. Reload before saving again.",
        invalid_phase_transition:
          "The conference phase has changed. Reload the workspace before advancing.",
        owner_role_fixed: "The conference owner must remain its organizer.",
        member_not_found: "This conference member was not found.",
        payload_too_large:
          "This workspace exceeds the save limit. Export your work before resetting simulation data.",
        invalid_workspace:
          "The saved workspace could not be loaded. Try reloading it.",
        email_not_configured:
          "Email delivery is not configured. No reset email was sent.",
      } as Record<string, string>
    )[code] ??
    "The service is unavailable. Check your connection and try again."
  );
}
export type WorkspaceResponse = {
  state: DemoState | null;
  version: number;
  conferences: Conference[];
};
export const conferenceService = {
  configure: (id: string, mode: Conference["mode"], country: string) =>
    api<Conference>(`/conferences/${encodeURIComponent(id)}/configuration`, {
      method: "PATCH",
      body: JSON.stringify({ mode, country }),
    }),
  create: (
    data: Pick<
      Conference,
      "title" | "committee" | "agenda" | "mode" | "country"
    > & { guided?: boolean },
  ) =>
    api<Conference>("/conferences", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  join: (code: string) =>
    api<Conference>("/conferences/join", {
      method: "POST",
      body: JSON.stringify({ code }),
    }),
  get: (id: string) =>
    api<Conference>(`/conferences/${encodeURIComponent(id)}`),
  phase: (id: string, phase: string) =>
    api<Conference>(`/conferences/${encodeURIComponent(id)}/phase`, {
      method: "PATCH",
      body: JSON.stringify({ phase }),
    }),
  members: (id: string) =>
    api<{ user_id: string; display_name: string; role: string }[]>(
      `/conferences/${encodeURIComponent(id)}/members`,
    ),
  role: (id: string, user_id: string, role: string) =>
    api<{ ok: boolean }>(`/conferences/${encodeURIComponent(id)}/members`, {
      method: "PATCH",
      body: JSON.stringify({ user_id, role }),
    }),
};
