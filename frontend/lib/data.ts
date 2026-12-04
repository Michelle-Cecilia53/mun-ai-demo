import type { Country, DemoState } from "./types";
import { proceedingsSchema } from "./meeting";
export const countries: Country[] = [
  {
    id: "FRA",
    name: "France",
    color: "#284e68",
    region: "Europe",
    priority:
      "A transparent climate finance framework with measurable shared commitments.",
    cooperation: 76,
    compromise: 65,
    national: 58,
  },
  {
    id: "BRA",
    name: "Brazil",
    color: "#3b6557",
    region: "South America",
    priority:
      "Forest protection, equitable development, and accessible implementation finance.",
    cooperation: 72,
    compromise: 70,
    national: 66,
  },
  {
    id: "KEN",
    name: "Kenya",
    color: "#986b44",
    region: "Africa",
    priority:
      "Adaptation funding and local ownership of climate resilience projects.",
    cooperation: 82,
    compromise: 74,
    national: 64,
  },
  {
    id: "CHN",
    name: "China",
    color: "#9e4e43",
    region: "Asia",
    priority:
      "Technology cooperation and nationally determined implementation pathways.",
    cooperation: 60,
    compromise: 55,
    national: 82,
  },
  {
    id: "USA",
    name: "United States",
    color: "#485c80",
    region: "North America",
    priority:
      "Accountable finance, resilient infrastructure, and clean energy innovation.",
    cooperation: 65,
    compromise: 60,
    national: 76,
  },
  {
    id: "IND",
    name: "India",
    color: "#ae7545",
    region: "Asia",
    priority:
      "Affordable technology and a fair transition that supports development.",
    cooperation: 70,
    compromise: 63,
    national: 78,
  },
];
export const modes = [
  {
    id: "human" as const,
    label: "Human × Human",
    short: "The conference",
    description:
      "Find common ground. Debate, collaborate, and negotiate with fellow delegates.",
    detail: "Human-led diplomacy with optional advisor suggestions.",
  },
  {
    id: "practice" as const,
    label: "Human × AI",
    short: "The practice room",
    description:
      "Take your seat at the table. Build confidence alongside simulated country delegates.",
    detail:
      "Your decisions remain yours. Rule-based delegates respond to the meeting.",
  },
  {
    id: "research" as const,
    label: "AI × AI",
    short: "The simulation lab",
    description:
      "Change the conditions. Observe the negotiations. Discover what could happen.",
    detail: "Configure agents and compare reproducible hypothetical scenarios.",
  },
];
export const phases = [
  "Opening",
  "Moderated debate",
  "Caucus",
  "Drafting",
  "Voting",
  "Closed",
] as const;
export const initialDocument = `GENERAL ASSEMBLY\nDraft resolution A/RES/01\nClimate resilience and an equitable transition\n\nThe General Assembly,\n\nRecognizing the importance of international cooperation in addressing climate vulnerability,\n\nAcknowledging that communities face different capacities and adaptation needs,\n\n1. Calls for a voluntary adaptation facility with transparent annual reporting;\n\n2. Encourages technology partnerships and locally led resilience projects;\n\n3. Recommends an independent review of implementation progress after two years.\n\nEducational draft. These clauses are simulated proposals, not adopted UN policy.`;
export function initialState(
  tx: (source: string) => string = (s) => s,
): DemoState {
  return {
    activeConferenceId: "climate-01",
    sessions: {},
    conferences: [
      {
        id: "climate-01",
        title: "A shared future for our planet.",
        committee: "General Assembly",
        agenda: "Climate resilience & an equitable transition",
        mode: "practice",
        country: "FRA",
        phase: "Moderated debate",
        status: "active",
      },
      {
        id: "digital-02",
        title: "Who shapes the digital future?",
        committee: "UNESCO",
        agenda: "Responsible AI & digital inclusion",
        mode: "human",
        country: "KEN",
        phase: "Opening",
        status: "upcoming",
      },
      {
        id: "health-03",
        title: "Beyond borders. Toward resilience.",
        committee: "World Health Assembly",
        agenda: "Equitable public health preparedness",
        mode: "research",
        country: "IND",
        phase: "Opening",
        status: "upcoming",
      },
    ],
    messages: [
      {
        id: "m1",
        country: "KEN",
        text: tx(
          "For our communities, resilience begins with local ownership. We invite delegates to support an adaptation facility that communities can access directly.",
        ),
        time: "14:20",
        source: "rule-based",
      },
      {
        id: "m2",
        country: "BRA",
        text: tx(
          "A meaningful agreement must protect forests while creating opportunities for the people who depend on them. Implementation finance is essential.",
        ),
        time: "14:22",
        source: "rule-based",
      },
      {
        id: "m3",
        country: "CHN",
        text: tx(
          "Technology partnerships offer a constructive path forward. Can the proposed facility respect nationally determined priorities?",
        ),
        time: "14:24",
        source: "rule-based",
      },
      {
        id: "m4",
        country: "FRA",
        text: tx(
          "We hear a shared commitment to practical outcomes. France proposes transparent reporting alongside locally led adaptation projects.",
        ),
        time: "14:26",
        source: "delegate",
      },
    ],
    queue: ["BRA", "KEN", "IND"],
    phase: "Moderated debate",
    paused: true,
    seconds: 90,
    document: tx(initialDocument),
    documentVersion: 1,
    offers: [
      {
        id: "o1",
        from: "KEN",
        to: "FRA",
        text: tx(
          "Support annual transparency reporting in exchange for direct local access to the adaptation facility.",
        ),
        status: "pending",
      },
    ],
    votes: {},
    agents: countries.map((c) => ({ ...c })),
    events: [
      {
        id: "e0",
        round: 0,
        country: "SYS",
        type: "system",
        text: tx("Experiment configured. Six illustrative agents, seed 2048."),
      },
    ],
    points: [{ round: 0, cooperation: 54, baseline: 54, stability: 72 }],
    round: 0,
    seed: 2048,
    crisis: null,
    paper: tx(
      "Position paper — France\n\nCommittee: General Assembly\nAgenda: Climate resilience and an equitable transition\n\n1. Background\nIdentify the agenda’s central challenge and cite reliable evidence.\n\n2. Simulated objectives\nSeek measurable, transparent finance and shared implementation commitments.\n\n3. Proposed solutions\nA voluntary adaptation facility, technology partnerships, and an independent review.\n\nDemo outline. Verify all factual claims before submission.",
    ),
    researchCountry: "KEN",
    proceedings: proceedingsSchema.parse({}),
  };
}
