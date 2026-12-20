import { Suspense } from "react";
import { TrackView } from "./TrackView";

export const metadata = { title: "Track My Order" };

export default function TrackPage() {
  return (
    <Suspense fallback={<div className="container-x py-10 text-slate-500">Loading…</div>}>
      <TrackView />
    </Suspense>
  );
}
