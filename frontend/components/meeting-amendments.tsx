"use client";

import { useState } from "react";
import { useDemo } from "@/lib/store";
import { useLocale } from "@/lib/i18n";
import { addRecord, decideAmendment, type MeetingRecord } from "@/lib/meeting";
import { Label } from "./ui";

export function MeetingAmendments({
  country,
  editable,
  unsaved,
  makeRecord,
}: {
  country: string;
  editable: boolean;
  unsaved: boolean;
  makeRecord: (
    type: MeetingRecord["type"],
    label: string,
    detail?: string,
  ) => MeetingRecord;
}) {
  const { state, update } = useDemo();
  const { tx } = useLocale();
  const [text, setText] = useState("");
  const entries = state.proceedings.amendments;
  return (
    <section className="panel amendment-panel meeting-amendments">
      <Label>{tx("Amendments")}</Label>
      {editable && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!text.trim() || unsaved) return;
            const record = makeRecord(
              "Amendment",
              "Amendment proposed",
              country,
            );
            const proposal = {
              id: record.id,
              country,
              text: text.trim(),
              baseVersion: state.documentVersion,
              status: "pending",
            } as const;
            update((s) =>
              addRecord(
                {
                  ...s,
                  proceedings: {
                    ...s.proceedings,
                    amendments: [...s.proceedings.amendments, proposal].slice(
                      -40,
                    ),
                  },
                },
                record,
              ),
            );
            setText("");
          }}
        >
          <label className="assembly-input-label" htmlFor="proposed-clause">
            {tx("Proposed additional clause")}
          </label>
          <textarea
            dir="auto"
            id="proposed-clause"
            maxLength={800}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <button className="button small" disabled={unsaved || !text.trim()}>
            {tx("Propose amendment")}
          </button>
        </form>
      )}
      {!entries.length && (
        <p className="note">{tx("No amendments have been proposed.")}</p>
      )}
      {entries
        .slice()
        .reverse()
        .map((entry) => {
          const stale = entry.baseVersion !== state.documentVersion;
          const tooLong =
            state.document.trimEnd().length + entry.text.length + 2 > 6000;
          return (
            <article key={entry.id} className="amendment-record">
              <div>
                <bdi>{entry.country}</bdi> · {tx("Revision ")}
                {entry.baseVersion}{" "}
                <span className="pill">
                  {tx(
                    entry.status === "accepted"
                      ? "Accepted"
                      : entry.status === "declined"
                        ? "Declined"
                        : "Proposed",
                  )}
                </span>
              </div>
              <p dir="auto">{entry.text}</p>
              {editable && entry.status === "pending" && (
                <>
                  {stale && (
                    <p className="note">
                      {tx(
                        "The draft has changed. Propose the clause again against the current revision.",
                      )}
                    </p>
                  )}
                  {tooLong && !stale && (
                    <p className="note">
                      {tx(
                        "This clause would exceed the document length limit.",
                      )}
                    </p>
                  )}
                  <div className="button-row">
                    <button
                      className="button small"
                      disabled={unsaved || stale || tooLong}
                      onClick={() => {
                        const record = makeRecord(
                          "Amendment",
                          "Amendment applied",
                        );
                        update((s) =>
                          decideAmendment(s, entry.id, true, record),
                        );
                      }}
                    >
                      {tx("Apply amendment")}
                    </button>
                    <button
                      className="text-button"
                      onClick={() => {
                        const record = makeRecord(
                          "Amendment",
                          "Amendment declined",
                          entry.country,
                        );
                        update((s) =>
                          decideAmendment(s, entry.id, false, record),
                        );
                      }}
                    >
                      {tx("Decline")}
                    </button>
                  </div>
                </>
              )}
            </article>
          );
        })}
    </section>
  );
}
