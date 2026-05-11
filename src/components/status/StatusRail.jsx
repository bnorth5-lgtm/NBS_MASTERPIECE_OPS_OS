import { useEffect, useMemo, useState } from "react";

import { useMgmtStop } from "../../context/MgmtStopContext.jsx";
import { useOpenClawGateway } from "../../hooks/useOpenClawGateway.js";

/** @typedef {"idle" | "processing" | "error"} LampState */

export function AgentLamp({
  label,
  sub,
  state,
  testId,
}) {
  const isGreen = state === "idle";
  const isPulse = state === "processing";

  return (
    <div
      data-testid={testId}
      className="flex min-w-0 flex-1 items-center gap-3 rounded-lg border border-masterpiece-border/70 bg-masterpiece-bg/55 px-3 py-2"
    >
      <span className="relative flex h-[18px] w-[18px] shrink-0 items-center justify-center">
        <span
          aria-hidden
          className={`absolute h-[18px] w-[18px] rounded-full ${
            isGreen
              ? "bg-emerald-400 opacity-95 shadow-[0_0_16px_rgba(52,211,153,0.92)]"
              : isPulse
                ? "bg-amber-400 opacity-98 shadow-[0_0_16px_rgba(251,191,36,0.85)]"
                : "bg-rose-800/95 opacity-[0.52] shadow-[0_0_8px_rgba(244,63,94,0.28)]"
          }`}
        />
        {isPulse ? (
          <span className="absolute inline-flex h-full w-full rounded-full bg-amber-400/45 opacity-95 animate-[status-pulse_1.05s_ease-in-out_infinite]" />
        ) : null}
      </span>
      <div className="min-w-0 leading-tight">
        <p className="truncate text-[11px] font-bold uppercase tracking-[0.34em] text-slate-200">
          {label}
        </p>
        <p className="truncate text-[9px] uppercase tracking-[0.2em] text-slate-500">
          {sub}
        </p>
      </div>
    </div>
  );
}

export function StatusRail() {
  const { live: openclawLive, detail: gwDetail } = useOpenClawGateway({
    intervalMs: 10000,
  });
  const { ollamaBusy, globalCommandActive } = useMgmtStop();

  const [health, setHealth] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function pull() {
      try {
        const res = await fetch("/api/masterpiece/health");
        const j = await res.json();
        if (!cancelled) setHealth(j);
      } catch {
        if (!cancelled) setHealth(null);
      }
    }

    void pull();
    const id = window.setInterval(() => void pull(), 15000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const dashState = useMemo(() => {
    if (globalCommandActive) return "processing";
    if (openclawLive === false) return "error";
    if (
      import.meta.env.DEV &&
      health &&
      health.switchboardWritable === false
    )
      return "error";
    return "idle";
  }, [globalCommandActive, health, openclawLive]);

  const harborState = useMemo(() => {
    if (!health) return import.meta.env.DEV ? "idle" : "error";
    const badPath =
      !health.engineRootReachable || health.deliciousExists === false;
    if (badPath) return "error";
    if (globalCommandActive) return "processing";
    return "idle";
  }, [health, globalCommandActive]);

  const conciergeState = useMemo(() => {
    if (health?.deliciousExists === false) return "error";
    if (ollamaBusy || globalCommandActive) return "processing";
    return "idle";
  }, [health, ollamaBusy, globalCommandActive]);

  return (
    <div
      className="border-b border-masterpiece-border/60 bg-masterpiece-bg/70 px-4 py-2"
      role="group"
      aria-label="Agent status rail"
    >
      <style>
        {`
          @keyframes status-pulse {
            0%, 100% { transform: scale(1); opacity: 0.5; }
            50% { transform: scale(1.68); opacity: 0; }
          }
        `}
      </style>
      <div className="mx-auto flex w-full max-w-[1920px] flex-wrap items-stretch gap-2 sm:flex-nowrap">
        <AgentLamp
          testId="rail-dash"
          label="DASH · GM Core"
          sub={
            dashState === "error"
              ? gwDetail || "Disconnected / path fault"
              : openclawLive
                ? "Active · Idle"
                : "Probing hive…"
          }
          state={dashState}
        />
        <AgentLamp
          testId="rail-harbor"
          label="Harbor Master"
          sub={
            harborState === "error"
              ? "Path error · delicious-catering"
              : health?.deliciousExists
                ? `Repo lane · idle`
                : "Scan lane"
          }
          state={harborState}
        />
        <AgentLamp
          testId="rail-concierge"
          label="Catering‑Concierge"
          sub={
            conciergeState === "processing"
              ? "Processing vibe intent…"
              : conciergeState === "error"
                ? "Lane degraded"
                : "Active · Idle"
          }
          state={conciergeState}
        />
      </div>
    </div>
  );
}
