import { z } from "zod";

const historyKey = "mun-conference-demo-history";
const demoConference = z.object({
  id: z.string(),
  finishedAt: z.number().int().nonnegative(),
  mode: z.enum(["human", "practice", "research"]),
  title: z.string(),
  agenda: z.string(),
  draft: z.string(),
  adopted: z.boolean(),
  models: z.array(z.string()).optional(),
  counts: z.object({
    favor: z.number().int().nonnegative(),
    against: z.number().int().nonnegative(),
    abstain: z.number().int().nonnegative(),
  }),
});
export type DemoConferenceRecord = z.infer<typeof demoConference>;

export function readDemoConferences(): DemoConferenceRecord[] {
  try {
    const result = z
      .array(demoConference)
      .safeParse(JSON.parse(localStorage.getItem(historyKey) ?? "[]"));
    return result.success ? result.data : [];
  } catch {
    return [];
  }
}

export function saveDemoConference(
  record: Omit<DemoConferenceRecord, "id" | "finishedAt">,
) {
  try {
    const finishedAt = Date.now();
    const entry = { ...record, finishedAt, id: crypto.randomUUID() };
    const history = [entry, ...readDemoConferences()].slice(0, 30);
    localStorage.setItem(historyKey, JSON.stringify(history));
  } catch {
    // Browser storage may be unavailable. The meeting result remains visible.
  }
}
