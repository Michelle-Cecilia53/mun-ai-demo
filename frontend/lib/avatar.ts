import { z } from "zod";

export const avatarOptions = {
  hair: ["swept", "bob", "buzz", "waves", "bun"],
  skin: ["light", "golden", "warm", "bronze", "deep"],
  jacket: ["navy", "wine", "teal", "ivory", "charcoal"],
  expression: ["calm", "focused", "smile", "skeptical"],
  hairColor: ["ink", "brown", "auburn", "silver"],
  accessory: ["none", "glasses", "pin", "headset"],
  backdrop: ["midnight", "plum", "petrol"],
} as const;

export const avatarSchema = z.object({
  hair: z.enum(avatarOptions.hair),
  skin: z.enum(avatarOptions.skin),
  jacket: z.enum(avatarOptions.jacket),
  expression: z.enum(avatarOptions.expression),
  hairColor: z.enum(avatarOptions.hairColor).default("ink"),
  accessory: z.enum(avatarOptions.accessory).default("none"),
  backdrop: z.enum(avatarOptions.backdrop).default("midnight"),
});

export type Avatar = z.infer<typeof avatarSchema>;

export const defaultAvatar: Avatar = {
  hair: "swept",
  skin: "warm",
  jacket: "navy",
  expression: "calm",
  hairColor: "ink",
  accessory: "none",
  backdrop: "midnight",
};

export function delegatePortrait(index: number): Avatar {
  const slot = Math.max(0, index);
  return {
    ...defaultAvatar,
    hair: avatarOptions.hair[slot % avatarOptions.hair.length],
    skin: avatarOptions.skin[(slot * 3 + 2) % avatarOptions.skin.length],
    jacket: avatarOptions.jacket[(slot + 2) % avatarOptions.jacket.length],
    hairColor: avatarOptions.hairColor[slot % avatarOptions.hairColor.length],
    accessory:
      avatarOptions.accessory[(slot + 1) % avatarOptions.accessory.length],
    backdrop: avatarOptions.backdrop[slot % avatarOptions.backdrop.length],
  };
}
