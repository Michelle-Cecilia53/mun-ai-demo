"use client";
import { useSearchParams } from "next/navigation";
import { ConferenceRoom } from "./conference-room";

export function StaticConference() {
  const params = useSearchParams();
  const id = params.get("id") ?? undefined;
  const tab = params.get("tab");
  return (
    <ConferenceRoom
      key={JSON.stringify([id, tab])}
      conferenceId={id}
      initialTab={
        tab === "delegate"
          ? "AI delegate"
          : tab === "activity"
            ? "Activity"
            : "Debate chamber"
      }
    />
  );
}
