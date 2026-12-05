"use client";

import { useState } from "react";
import { avatarOptions, defaultAvatar, type Avatar } from "@/lib/avatar";
import { useLocale } from "@/lib/i18n";
import { useDemo } from "@/lib/store";
import { AvatarPortrait } from "./avatar-portrait";

const fields = [
  {
    key: "character",
    label: "Portrait style",
    names: {
      ambassador: "Illustrated ambassador",
      strategist: "Illustrated strategist",
      fox: "Illustrated fox",
      custom: "Custom portrait",
    },
  },
  {
    key: "hair",
    label: "Illustrated design",
    names: {
      swept: "Side part",
      bob: "Bob cut",
      buzz: "Buzz cut",
      waves: "Waves",
      bun: "High bun",
      curls: "Short curls",
    },
  },
  {
    key: "hairColor",
    label: "Hair color",
    names: {
      ink: "Black hair",
      brown: "Brown hair",
      auburn: "Auburn hair",
      silver: "Silver hair",
    },
  },
  {
    key: "skin",
    label: "Skin tone",
    names: {
      light: "Light",
      golden: "Golden",
      warm: "Medium",
      bronze: "Bronze",
      deep: "Deep",
    },
  },
  {
    key: "jacket",
    label: "Jacket color",
    names: {
      navy: "Navy",
      wine: "Burgundy",
      teal: "Teal",
      ivory: "Ivory",
      charcoal: "Charcoal",
    },
  },
  {
    key: "accessory",
    label: "Accessory",
    names: {
      none: "No accessory",
      glasses: "Glasses",
      pin: "Lapel pin",
      headset: "Headset",
    },
  },
  {
    key: "backdrop",
    label: "Portrait backdrop",
    names: { midnight: "Midnight blue", plum: "Plum", petrol: "Deep teal" },
  },
  {
    key: "insignia",
    label: "Delegate insignia",
    names: {
      none: "No insignia",
      star: "Star insignia",
      diamond: "Diamond insignia",
      leaf: "Leaf insignia",
    },
  },
] as const;

export function AvatarEditor() {
  const { state, update, notify } = useDemo();
  const { tx } = useLocale();
  const [draft, setDraft] = useState<Avatar>(state.avatar ?? defaultAvatar);
  const changed =
    !state.avatar ||
    fields.some(({ key }) => state.avatar?.[key] !== draft[key]);

  return (
    <section
      className="avatar-editor"
      id="avatar"
      aria-labelledby="avatar-heading"
    >
      <h2 id="avatar-heading">{tx("Delegate avatar")}</h2>
      <p>
        {tx(
          "Your avatar appears when your delegation takes the floor in private practice.",
        )}
      </p>
      <div className="avatar-editor-layout">
        <div className="avatar-preview">
          <AvatarPortrait avatar={draft} />
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!changed) return;
            update((workspace) => ({ ...workspace, avatar: draft }));
            notify(tx("Delegate avatar updated."));
          }}
        >
          {draft.character === "custom" && (
            <p className="avatar-custom-note">
              {tx(
                "Each illustrated character has a painted hairstyle and expression. Personalize the colors and accessories.",
              )}
            </p>
          )}
          <div className="avatar-options">
            {fields
              .filter(
                ({ key }) =>
                  draft.character === "custom" ||
                  key === "character" ||
                  key === "backdrop" ||
                  key === "insignia",
              )
              .map(({ key, label, names }) => (
                <div className="field" key={key}>
                  <label htmlFor={`avatar-${key}`}>{tx(label)}</label>
                  <select
                    id={`avatar-${key}`}
                    value={draft[key]}
                    onChange={(event) => {
                      const selected = avatarOptions[key].find(
                        (option) => option === event.target.value,
                      );
                      if (selected)
                        setDraft((previous) => ({
                          ...previous,
                          [key]: selected,
                        }));
                    }}
                  >
                    {Object.entries(names).map(([value, name]) => (
                      <option key={value} value={value}>
                        {tx(name)}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
          </div>
          <div className="button-row">
            <button
              className="button navy small"
              type="submit"
              disabled={!changed}
            >
              {tx("Save avatar")}
            </button>
            <button
              className="button small"
              type="button"
              onClick={() => setDraft(defaultAvatar)}
            >
              {tx("Reset preview")}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
