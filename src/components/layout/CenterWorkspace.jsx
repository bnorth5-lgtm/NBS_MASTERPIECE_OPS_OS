import { IntelligenceFeed } from "../feed/IntelligenceFeed.jsx";
import { VerticalAgentRail } from "../hive/VerticalAgentRail.jsx";
import VibeLabCenter from "./VibeLabCenter.jsx";

export function CenterWorkspace({ children }) {
  return (
    <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-dashed border-masterpiece-border/80 bg-gradient-to-br from-masterpiece-surface/40 to-masterpiece-bg/80 pb-[7.75rem] shadow-inner shadow-black/20 lg:pb-[6.5rem]">
      <div className="flex min-h-0 flex-1 flex-col gap-2 p-2 sm:p-3 lg:flex-row lg:gap-3">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 lg:max-w-[min(100%,480px)] lg:flex-[1_1_440px] lg:flex-row lg:gap-2">
          <VerticalAgentRail />
          <IntelligenceFeed className="h-[min(38vh,360px)] min-h-[200px] w-full shrink lg:h-full lg:min-h-[48vh]" />
        </div>
        <div className="min-h-0 min-w-0 flex-1 lg:min-h-0">
          <VibeLabCenter>{children}</VibeLabCenter>
        </div>
      </div>
    </main>
  );
}
