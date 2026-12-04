import { ConferenceRoom } from "@/components/conference-room";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[]; id?: string | string[] }>;
}) {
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
