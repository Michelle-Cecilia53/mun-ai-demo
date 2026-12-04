import type { DemoState, WorkspaceRepository } from "./types";
import { workspaceSchema } from "./schema";
export const STORAGE_KEY = "mun-ai-workspace-v1";
export class LocalWorkspaceRepository implements WorkspaceRepository {
  load(): DemoState | null {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return null;
      const parsed = workspaceSchema.safeParse(JSON.parse(data));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }
  save(state: DemoState) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
  reset() {
    localStorage.removeItem(STORAGE_KEY);
  }
}
export function downloadFile(
  name: string,
  content: string,
  type = "application/json",
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
