import type { Avatar } from "@/lib/avatar";
import {
  Diamond,
  Glasses,
  Headphones,
  Leaf,
  Sparkle,
  Star,
} from "lucide-react";

export function AvatarPortrait({ avatar }: { avatar: Avatar }) {
  const Insignia = { none: null, star: Star, diamond: Diamond, leaf: Leaf }[
    avatar.insignia
  ];
  const custom = avatar.character === "custom";
  const Accessory = {
    none: null,
    glasses: Glasses,
    pin: Sparkle,
    headset: Headphones,
  }[avatar.accessory];
  return (
    <span
      className="avatar-portrait"
      data-character={avatar.character}
      data-hair={avatar.hair}
      data-skin={avatar.skin}
      data-jacket={avatar.jacket}
      data-expression={avatar.expression}
      data-hair-color={avatar.hairColor}
      data-accessory={avatar.accessory}
      data-backdrop={avatar.backdrop}
      aria-hidden="true"
    >
      <span className="avatar-illustration" />
      {custom && (
        <>
          {avatar.hairColor !== "brown" && (
            <span className="avatar-illustration avatar-hair-color" />
          )}
          {avatar.skin !== "warm" && (
            <span className="avatar-illustration avatar-face-color" />
          )}
          {avatar.jacket !== "navy" && (
            <span className="avatar-illustration avatar-coat-color" />
          )}
          {Accessory && (
            <span className="avatar-accessory">
              <Accessory
                size="100%"
                strokeWidth={avatar.accessory === "glasses" ? 1 : 1.4}
              />
            </span>
          )}
        </>
      )}
      {Insignia && (
        <span className="avatar-insignia">
          <Insignia size="60%" strokeWidth={1.9} />
        </span>
      )}
    </span>
  );
}
