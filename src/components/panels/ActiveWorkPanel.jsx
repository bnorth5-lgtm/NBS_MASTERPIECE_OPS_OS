import { lazy, Suspense } from "react";

const WorkPanelBody = lazy(() => import("./WorkPanelBody.jsx"));

function WorkPanelSkeleton() {
  return (
    <div className="space-y-4">
      <div className="h-28 rounded-xl border border-masterpiece-border bg-masterpiece-bg/40 animate-pulse" />
      <div className="h-36 rounded-lg border border-dashed border-masterpiece-border bg-masterpiece-bg/30 animate-pulse" />
    </div>
  );
}

/**
 * Right ghost body: first tenant card + lazily-loaded deployment telemetry.
 */
export function ActiveWorkPanel() {
  return (
    <Suspense fallback={<WorkPanelSkeleton />}>
      <WorkPanelBody />
    </Suspense>
  );
}
