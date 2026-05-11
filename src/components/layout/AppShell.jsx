import { lazy, Suspense } from "react";

import { GlobalCommandBar } from "../command/GlobalCommandBar.jsx";
import { useMgmtStop } from "../../context/MgmtStopContext.jsx";
import { GhostPanel } from "../panels/GhostPanel.jsx";
import { CenterWorkspace } from "./CenterWorkspace.jsx";
import { VictusTelemetryHeader } from "./VictusTelemetryHeader.jsx";

const VibeLauncherPanel = lazy(() =>
  import("../panels/VibeLauncherPanel.jsx").then((m) => ({
    default: m.VibeLauncherPanel,
  })),
);

const ActiveWorkPanel = lazy(() =>
  import("../panels/ActiveWorkPanel.jsx").then((m) => ({
    default: m.ActiveWorkPanel,
  })),
);

function PanelFallback() {
  return (
    <div className="h-32 rounded-lg border border-dashed border-masterpiece-border bg-masterpiece-bg/40 animate-pulse" />
  );
}

export function AppShell({ center }) {
  const {
    leftOpen,
    rightOpen,
    toggleLeft,
    toggleRight,
    closeLeft,
    closeRight,
    focusedProjectId,
    focusedDeploymentStatus,
    vercelLastPollAt,
  } = useMgmtStop();

  const rightTitle =
    focusedProjectId && focusedDeploymentStatus?.label
      ? focusedDeploymentStatus.label
      : "Delicious Catering & Events";

  const rightSubtitlePieces = [];
  if (focusedProjectId && focusedDeploymentStatus?.deployment?.readyState) {
    rightSubtitlePieces.push(
      `Deployment ${focusedDeploymentStatus.deployment.readyState}`,
    );
  }
  if (focusedProjectId && focusedDeploymentStatus?.deployment?.url) {
    rightSubtitlePieces.push(
      `${focusedDeploymentStatus.deployment.url}`.replace(/^https?:\/\//, ""),
    );
  }
  if (!focusedProjectId) {
    rightSubtitlePieces.push("DCE Ghost Rail · pin a Vercel lamp to retarget telemetry");
  }
  if (vercelLastPollAt) {
    const t = new Date(vercelLastPollAt).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    rightSubtitlePieces.push(`Polled ${t}`);
  }
  const rightSubtitle = rightSubtitlePieces.join(" · ");

  const rightRail =
    focusedProjectId && focusedDeploymentStatus?.label
      ? focusedDeploymentStatus.label.replace(/\s+/g, "").slice(0, 11).toUpperCase()
      : "DCE";

  return (
    <div className="relative flex min-h-screen flex-col bg-masterpiece-bg">
      <VictusTelemetryHeader />

      <div className="relative mx-auto flex w-full max-w-[1920px] flex-1 flex-col px-2 pb-4 pt-3 sm:px-5">
        <CenterWorkspace>{center}</CenterWorkspace>
      </div>

      <GhostPanel
        side="left"
        open={leftOpen}
        title="Vibe Launcher"
        railLabel="Vibe"
        onToggle={toggleLeft}
        onBackdrop={closeLeft}
      >
        <Suspense fallback={<PanelFallback />}>
          <VibeLauncherPanel />
        </Suspense>
      </GhostPanel>

      <GhostPanel
        side="right"
        open={rightOpen}
        title={rightTitle}
        subtitle={rightSubtitle}
        railLabel={rightRail}
        onToggle={toggleRight}
        onBackdrop={closeRight}
      >
        <Suspense fallback={<PanelFallback />}>
          <ActiveWorkPanel />
        </Suspense>
      </GhostPanel>

      <GlobalCommandBar />
    </div>
  );
}
