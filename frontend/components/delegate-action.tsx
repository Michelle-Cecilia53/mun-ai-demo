import {
  BookOpen,
  Hand,
  Mic,
  PenLine,
  Vote,
  MessagesSquare,
} from "lucide-react";
import { AvatarPortrait } from "./avatar-portrait";
import { useLocale } from "@/lib/i18n";
import type { Avatar } from "@/lib/avatar";

const actions = {
  ready: { label: "Ready at your seat", icon: BookOpen },
  hand: { label: "Hand raised", icon: Hand },
  speech: { label: "Statement delivered", icon: Mic },
  draft: { label: "Drafting a resolution", icon: PenLine },
  discussion: { label: "Caucus discussion", icon: MessagesSquare },
  voting: { label: "Ballot submitted", icon: Vote },
} as const;

export type DelegateGesture = keyof typeof actions;

export function DelegateAction({
  name,
  avatar,
  gesture,
}: {
  name: string;
  avatar: Avatar;
  gesture: DelegateGesture;
}) {
  const { tx } = useLocale();
  const { label, icon: Icon } = actions[gesture];
  return (
    <section className="delegate-action" data-gesture={gesture}>
      <div className="delegate-action-art">
        <AvatarPortrait avatar={avatar} />
        <span className="delegate-arm" aria-hidden="true" />
        <span className="delegate-gesture" aria-hidden="true">
          <Icon size={18} />
        </span>
      </div>
      <div>
        <small>{tx("Your delegation")}</small>
        <strong>{name}</strong>
        <span role="status">{tx(label)}</span>
      </div>
    </section>
  );
}
