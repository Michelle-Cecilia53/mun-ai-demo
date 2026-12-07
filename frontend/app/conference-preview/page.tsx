import { GuidedMeetingPreview } from "@/components/guided-meeting";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense>
      <GuidedMeetingPreview />
    </Suspense>
  );
}
