import { maxSimulationRounds } from "./simulation";
import { z } from "zod";
import type { DemoState } from "./types";
import { proceedingsSchema } from "./meeting";
import { avatarSchema } from "./avatar";
import { locales } from "./locales";
const country = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  region: z.string(),
  priority: z.string(),
  cooperation: z.number().min(0).max(100),
  compromise: z.number().min(0).max(100),
  national: z.number().min(0).max(100),
});
const phase = z.enum([
  "Opening",
  "Moderated debate",
  "Caucus",
  "Drafting",
  "Voting",
  "Closed",
]);
const baseSchema = z.object({
  conferences: z
    .array(
      z.object({
        ownerId: z.string().optional(),
        role: z
          .enum(["organizer", "chair", "delegate", "researcher"])
          .optional(),
        joinCode: z.string().optional(),
        sample: z.boolean().optional(),
        guided: z.boolean().optional(),
        id: z.string(),
        title: z.string(),
        committee: z.string(),
        agenda: z.string(),
        mode: z.enum(["human", "practice", "research"]),
        country: z.string(),
        phase,
        status: z.enum(["active", "upcoming", "completed"]),
      }),
    )
    .min(1),
  messages: z.array(
    z.object({
      id: z.string(),
      country: z.string(),
      text: z.string(),
      time: z.string(),
      source: z.enum(["delegate", "rule-based", "chair"]),
      replyTo: z.string().optional(),
      intervention: z.enum(["question", "challenge", "support"]).optional(),
      evidence: z.string().max(300).optional(),
      language: z.enum(locales).optional(),
    }),
  ),
  queue: z.array(z.string()),
  phase,
  paused: z.boolean(),
  seconds: z.number().min(0),
  document: z.string(),
  documentVersion: z.number().int().positive(),
  offers: z.array(
    z.object({
      id: z.string(),
      from: z.string(),
      to: z.string(),
      text: z.string(),
      status: z.enum(["pending", "accepted", "declined"]),
    }),
  ),
  votes: z.record(z.string(), z.enum(["favor", "against", "abstain"])),
  agents: z.array(country).length(6),
  events: z.array(
    z.object({
      id: z.string(),
      round: z.number(),
      country: z.string(),
      type: z.enum(["diplomacy", "crisis", "intervention", "system"]),
      text: z.string(),
    }),
  ),
  points: z
    .array(
      z.object({
        round: z.number(),
        cooperation: z.number(),
        baseline: z.number(),
        stability: z.number(),
        world: z
          .object({
            trust: z.number(),
            fiscalSpace: z.number(),
            coverage: z.number(),
          })
          .optional(),
      }),
    )
    .min(1),
  round: z.number().int().min(0).max(maxSimulationRounds),
  seed: z.number().int().min(0).max(999999),
  crisis: z.string().nullable(),
  paper: z.string(),
  researchCountry: z.string(),
  proceedings: proceedingsSchema.default(() => proceedingsSchema.parse({})),
  avatar: avatarSchema.optional().catch(undefined),
});

const meetingSchema = baseSchema.pick({
  messages: true,
  queue: true,
  phase: true,
  paused: true,
  seconds: true,
  document: true,
  documentVersion: true,
  offers: true,
  votes: true,
  crisis: true,
  proceedings: true,
});
export const workspaceSchema: z.ZodType<DemoState> = baseSchema.extend({
  activeConferenceId: z.string().default("climate-01"),
  sessions: z.record(z.string(), meetingSchema).default({}),
});
