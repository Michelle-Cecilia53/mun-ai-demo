import type { Avatar } from "@/lib/avatar";
import { Diamond, Leaf, Star } from "lucide-react";

export function AvatarPortrait({ avatar }: { avatar: Avatar }) {
  const Insignia = { none: null, star: Star, diamond: Diamond, leaf: Leaf }[
    avatar.insignia
  ];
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
      {avatar.character === "custom" ? (
        <>
          <span className="avatar-jacket" />
          <span className="avatar-shirt" />
          <span className="avatar-neck" />
          <span className="avatar-face">
            <span className="avatar-eyes" />
            <span className="avatar-mouth" />
          </span>
          <span className="avatar-hair" />
          <span className="avatar-accessory" />
        </>
      ) : (
        <span className="avatar-illustration" />
      )}
      {Insignia && (
        <span className="avatar-insignia">
          <Insignia size="60%" strokeWidth={1.9} />
        </span>
      )}
    </span>
  );
}
