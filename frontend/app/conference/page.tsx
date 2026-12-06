import { ConferenceRoom } from "@/components/conference-room";
import { StaticConference } from "@/components/static-conference";
import { Suspense } from "react";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[]; id?: string | string[] }>;
}) {
  if (process.env.NEXT_PUBLIC_STATIC_DEMO === "1")
    return (
      <Suspense>
        <StaticConference />
      </Suspense>
    );
  const { tab, id } = await searchParams;
  const conferenceId = typeof id === "string" ? id : undefined;
  return (
    <ConferenceRoom
      key={JSON.stringify([conferenceId, tab])}
      conferenceId={conferenceId}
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
