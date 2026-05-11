import { useMgmtStop } from "../../context/MgmtStopContext.jsx";

function Lamp({ active, lampClass }) {
  return (
    <span
      className={`relative block h-3.5 w-3.5 rounded-full shadow-inner shadow-black/50 ring-2 ring-black/60 ${active ? lampClass : "bg-slate-700"}`}
    />
  );
}

function DeploymentLamp({ light }) {
  if (light === "live") {
    return <Lamp active lampClass="bg-emerald-500 shadow-[0_0_14px_rgb(52_211_153/0.85)]" />;
  }
  if (light === "building") {
    return (
      <span className="relative flex h-3.5 w-3.5 items-center justify-center">
        <span className="absolute h-5 w-5 rounded-full bg-amber-500/35 animate-ping" aria-hidden />
        <span className="relative block h-3.5 w-3.5 rounded-full bg-amber-400 shadow-inner shadow-black/50 ring-2 ring-black/60 animate-pulse" />
      </span>
    );
  }
  if (light === "error") {
    return (
      <Lamp
        active
        lampClass="bg-red-500 shadow-[0_0_14px_rgb(239_68_68/0.75)] animate-status-flicker"
      />
    );
  }
  return <Lamp active={false} lampClass="" />;
}

export default function VercelStatusStrip() {
  const {
    vercelStatuses,
    vercelLoading,
    selectVercelProject,
    focusedProjectId,
    vercelTokenPresent,
    vercelProjectCount,
    refreshVercel,
  } = useMgmtStop();

  if (!vercelTokenPresent || vercelProjectCount === 0) {
    return (
      <div className="scroll-mt-[var(--ops-header-height)] border-t border-masterpiece-border/80 bg-masterpiece-bg/60 px-3 py-2">
        <p className="text-center text-[11px] text-slate-500">
          Module C — set{" "}
          <code className="text-sky-400/90">VITE_VERCEL_TOKEN</code> and{" "}
          <code className="text-sky-400/90">VITE_VERCEL_PROJECTS</code> (JSON array
          of objects with{" "}
          <code className="text-slate-400">id</code> and optional{" "}
          <code className="text-slate-400">label</code>
          keys) to light the deployment runway.
        </p>
      </div>
    );
  }

  return (
    <div className="scroll-mt-[var(--ops-header-height)] border-t border-masterpiece-border/80 bg-masterpiece-bg/70 px-2 py-2 sm:px-4">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3 sm:gap-5">
        <span className="text-[10px] font-semibold uppercase tracking-[0.35em] text-slate-500">
          Vercel
        </span>
        {vercelStatuses.map((row) => {
          const pressed = focusedProjectId === row.projectId;
          return (
            <button
              key={row.projectId}
              type="button"
              aria-pressed={pressed}
              onClick={() => selectVercelProject(row.projectId)}
              title={`${row.label} — click to pin telemetry`}
              className={`flex flex-col items-center gap-1.5 rounded-lg border px-2.5 pb-2 pt-1 transition-colors hover:bg-slate-900/55 ${
                pressed
                  ? "border-sky-500/55 bg-sky-950/30"
                  : "border-transparent"
              }`}
            >
              <DeploymentLamp light={row.light} />
              <span className="max-w-[10rem] truncate text-center text-[10px] uppercase tracking-wide text-slate-300">
                {row.label}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => refreshVercel()}
          className="ml-1 rounded border border-masterpiece-border px-2 py-1 text-[10px] uppercase tracking-wider text-slate-400 hover:border-sky-500/35 hover:text-slate-100"
          title="Poll Vercel now"
        >
          {vercelLoading ? "Refreshing…" : "Refresh"}
        </button>
      </div>
    </div>
  );
}
