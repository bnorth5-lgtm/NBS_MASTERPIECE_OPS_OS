import { lazy, Suspense } from "react";

const MediaRibbonContent = lazy(() => import("../vibe/MediaRibbon.jsx"));

function RibbonSkeleton() {
  return (
    <div className="h-14 rounded-b-xl border-x border-b border-masterpiece-border/70 bg-masterpiece-bg/40 animate-pulse" />
  );
}

export default function VibeLabFooter({ children }) {
  return (
    <div className="mt-auto flex shrink-0 flex-col border-t border-masterpiece-border/70">
      <div className="p-3">{children}</div>
      <div className="min-h-[7rem] shrink-0 touch-pan-x">
        <Suspense fallback={<RibbonSkeleton />}>
          <MediaRibbonContent />
        </Suspense>
      </div>
    </div>
  );
}
