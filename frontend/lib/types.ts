import type { Proceedings } from "./meeting";
import type { Avatar } from "./avatar";
import type { Locale } from "./locales";

export type Mode = "human" | "practice" | "research";
export type Phase =
  "Opening" | "Moderated debate" | "Caucus" | "Drafting" | "Voting" | "Closed";
export type Country = {
  id: string;
  name: string;
  color: string;
  region: string;
  priority: string;
  cooperation: number;
  compromise: number;
  national: number;
};
export type Message = {
  id: string;
  country: string;
  text: string;
  time: string;
  source: "delegate" | "rule-based" | "chair";
  replyTo?: string;
  intervention?: "question" | "challenge" | "support";
  evidence?: string;
  language?: Locale;
};
export type Conference = {
  ownerId?: string;
  role?: "organizer" | "chair" | "delegate" | "researcher";
  joinCode?: string;
  sample?: boolean;
  guided?: boolean;
  id: string;
  title: string;
  committee: string;
  agenda: string;
  mode: Mode;
  country: string;
  phase: Phase;
  status: "active" | "upcoming" | "completed";
};
export type SimEvent = {
  id: string;
  round: number;
  country: string;
  type: "diplomacy" | "crisis" | "intervention" | "system";
  text: string;
};
export type SimPoint = {
  round: number;
  cooperation: number;
  baseline: number;
  stability: number;
  world?: { trust: number; fiscalSpace: number; coverage: number };
};
export type Offer = {
  id: string;
  from: string;
  to: string;
  text: string;
  status: "pending" | "accepted" | "declined";
};
export type DemoState = {
  activeConferenceId: string;
  sessions: Record<string, MeetingSnapshot>;
  conferences: Conference[];
  messages: Message[];
  queue: string[];
  phase: Phase;
  paused: boolean;
  seconds: number;
  document: string;
  documentVersion: number;
  offers: Offer[];
  votes: Record<string, "favor" | "against" | "abstain">;
  agents: Country[];
  events: SimEvent[];
  points: SimPoint[];
  round: number;
  seed: number;
  crisis: string | null;
  paper: string;
  researchCountry: string;
  proceedings: Proceedings;
  avatar?: Avatar;
};
export type MeetingSnapshot = Pick<
  DemoState,
  | "messages"
  | "queue"
  | "phase"
  | "paused"
  | "seconds"
  | "document"
  | "documentVersion"
  | "offers"
  | "votes"
  | "crisis"
  | "proceedings"
>;
export interface WorkspaceRepository {
  load(): DemoState | null;
  save(state: DemoState): void;
  reset(): void;
}
