import type { Avatar } from "@/lib/avatar";

export function AvatarPortrait({ avatar }: { avatar: Avatar }) {
  return (
    <span
      className="avatar-portrait"
      data-hair={avatar.hair}
      data-skin={avatar.skin}
      data-jacket={avatar.jacket}
      data-expression={avatar.expression}
      data-hair-color={avatar.hairColor}
      data-accessory={avatar.accessory}
      data-backdrop={avatar.backdrop}
      aria-hidden="true"
    >
      <span className="avatar-jacket" />
      <span className="avatar-shirt" />
      <span className="avatar-neck" />
      <span className="avatar-face">
        <span className="avatar-eyes" />
        <span className="avatar-mouth" />
      </span>
      <span className="avatar-hair" />
      <span className="avatar-accessory" />
    </span>
  );
}
