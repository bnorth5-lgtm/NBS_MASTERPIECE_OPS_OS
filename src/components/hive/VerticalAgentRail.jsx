import { useEffect, useMemo, useState } from "react";

import { useMgmtStop } from "../../context/MgmtStopContext.jsx";
import { useOpenClawGateway } from "../../hooks/useOpenClawGateway.js";
import {
  getBraveBudgetSnapshot,
  getBraveShieldEnabled,
} from "../../utils/braveShieldBudget.js";

import { AgentHiveDossierModal } from "./AgentHiveDossierModal.jsx";

function LedGlow({
  state,
  color,
  label,
  sub,
  onClick,
}) {
  const base =
    "relative mx-auto flex h-11 w-11 shrink-0 cursor-pointer flex-col items-center justify-center rounded-full border-2 border-white/15 bg-masterpiece-bg/80 shadow-lg transition hover:border-amber-400/40 hover:shadow-amber-500/20";

  /** @type {JSX.Element | null} */
  let ring = null;
  let coreClasses = "";

  if (color === "blue") {
    const pulse = state === "pulse";
    coreClasses = pulse
      ? "bg-sky-400 shadow-[0_0_22px_rgba(56,189,248,0.95)]"
      : "bg-sky-500/85 shadow-[0_0_16px_rgba(56,189,248,0.65)] animate-scout-breathe";
    ring = pulse ? (
      <span className="pointer-events-none absolute inline-flex h-full w-full animate-status-pulse rounded-full bg-sky-400/45" />
    ) : (
      <span className="pointer-events-none absolute inline-flex h-full w-full animate-scout-breathe rounded-full bg-sky-300/25 opacity-75" />
    );
  } else if (color === "amberSolid") {
    coreClasses =
      "bg-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.88)] animate-legal-pulse";
  } else {
    const pulse = state === "processing";
    coreClasses = pulse
      ? "bg-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.88)] animate-legal-pulse"
      : state === "error"
        ? "bg-rose-900 shadow-[0_0_12px_rgba(244,63,94,0.35)]"
        : "bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.88)]";

    ring = pulse ? (
      <span className="pointer-events-none absolute inline-flex h-full w-full animate-status-pulse rounded-full bg-amber-400/40 opacity-95" />
    ) : null;
  }

  return (
    <div className="flex w-[4.75rem] flex-col items-center gap-1 lg:w-[5.25rem]">
      <button
        type="button"
        className={base}
        onClick={onClick}
        title={`Open ${label} dossier`}
      >
        <span className="relative flex h-[18px] w-[18px] items-center justify-center">
          <span
            aria-hidden
            className={`absolute inset-0 rounded-full ${coreClasses}`}
          />
          {ring}
        </span>
      </button>
      <p className="max-w-[5.75rem] text-center text-[8px] font-bold uppercase leading-tight tracking-[0.2em] text-slate-200">
        {label}
      </p>
      {sub ? (
        <p className="max-w-[6rem] text-center text-[7px] uppercase leading-snug tracking-[0.12em] text-slate-500">
          {sub}
        </p>
      ) : null}
    </div>
  );
}

const LATTICE_MEMBERS = [
  { slug: "coder", label: "Coder" },
  { slug: "see", label: "See" },
  { slug: "billbot", label: "BillBot" },
  { slug: "concierge", label: "Concierge" },
];

/**
 * Vertical “LED” hive — taps open dossier modal (personality + switchboard slice).
 */
export function VerticalAgentRail() {
  const { live: openclawLive } = useOpenClawGateway({
    intervalMs: 10000,
  });
  const { ollamaBusy, globalCommandActive } = useMgmtStop();
  const [health, setHealth] = useState(null);
  const [modal, setModal] = useState(null);
  const [latticeOpen, setLatticeOpen] = useState(false);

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

  const [shieldOn, setShieldOn] = useState(() => getBraveShieldEnabled());
  const [budget, setBudget] = useState(() => getBraveBudgetSnapshot());

  useEffect(() => {
    const id = window.setInterval(() => {
      setShieldOn(getBraveShieldEnabled());
      setBudget(getBraveBudgetSnapshot());
    }, 3200);
    return () => window.clearInterval(id);
  }, []);

  const dashState = useMemo(() => {
    if (globalCommandActive) return { mode: "processing", colorClass: null };
    if (openclawLive === false)
      return { mode: "error", colorClass: null };
    if (
      import.meta.env.DEV &&
      health &&
      health.switchboardWritable === false
    )
      return { mode: "error", colorClass: null };
    return { mode: "idle", colorClass: null };
  }, [globalCommandActive, health, openclawLive]);

  const harborOk = !!health?.deliciousExists;
  const harborState = harborOk ? (globalCommandActive ? "processing" : "idle") : "error";

  const scoutBudgetLine = `$${budget.approxSpendUsd.toFixed(2)}/$${budget.capUsd} cap`;
  const scoutPulse =
    (shieldOn && budget.remaining < budget.maxUnits * 0.25) || ollamaBusy;

  const openDossier = (slug, title, subtitle) => {
    setLatticeOpen(false);
    setModal({ slug, title, subtitle });
  };

  return (
    <nav
      aria-label="Agent hive status rail"
      className="flex w-full shrink-0 flex-row flex-wrap items-start justify-center gap-x-2 gap-y-3 overflow-x-auto rounded-lg border border-masterpiece-border/60 bg-masterpiece-bg/45 px-2 py-3 lg:w-[5.75rem] lg:flex-col lg:flex-nowrap lg:items-center lg:justify-start lg:gap-y-4 lg:overflow-x-visible lg:overflow-y-auto lg:px-1"
    >
      <style>
        {`
          @keyframes status-pulse {
            0%, 100% { transform: scale(1); opacity: 0.52; }
            50% { transform: scale(1.76); opacity: 0; }
          }
          @keyframes legal-pulse {
            0%, 100% { transform: scale(1); opacity: 0.86; }
            50% { transform: scale(1.06); opacity: 1; }
          }
          @keyframes scout-breathe {
            0%, 100% { transform: scale(1); opacity: 0.75; filter: brightness(1); }
            50% { transform: scale(1.06); opacity: 1; filter: brightness(1.08); }
          }
          .animate-status-pulse { animation: status-pulse 1.08s ease-in-out infinite; }
          .animate-legal-pulse { animation: legal-pulse 1.45s ease-in-out infinite; }
          .animate-scout-breathe { animation: scout-breathe 2.8s ease-in-out infinite; }
        `}
      </style>

      <p className="hidden w-full text-center text-[8px] font-bold uppercase tracking-[0.35em] text-slate-500 lg:block">
        Hive
      </p>

      <LedGlow
        color="green"
        state={dashState.mode}
        label="Dash"
        sub="GM Core"
        onClick={() =>
          openDossier(
            "dash",
            "DASH · System Commander",
            "Green idle · Amber while Switchboard ingest runs.",
          )
        }
      />

      <LedGlow
        color="green"
        state={harborState}
        label="DCE Harbor"
        sub={harborOk ? "Operational root OK" : "Path fault"}
        onClick={() =>
          openDossier(
            "harbor_master",
            "DCE Harbor Master",
            harborOk
              ? "Anchored on delicious-catering beneath the resolved NBS Engine root."
              : "Fix ENGINE_ROOT / paths so delicious-catering is discoverable.",
          )
        }
      />

      <LedGlow
        color="amberSolid"
        state="idle"
        label="Legal Eagle"
        sub="Ledger"
        onClick={() =>
          openDossier(
            "legal_eagle",
            "Legal Eagle",
            "Ownership & partnership ledger lane.",
          )
        }
      />

      <LedGlow
        color="blue"
        state={scoutPulse ? "pulse" : "idle"}
        label="Scout"
        sub={scoutBudgetLine}
        onClick={() =>
          openDossier(
            "scout",
            "Scout · Web recon",
            "$5 Brave Shield metering · Local Ollama + headless first.",
          )
        }
      />

      <div className="flex w-[4.75rem] flex-col items-center gap-1 lg:w-[5.25rem]">
        <button
          type="button"
          className="relative mx-auto flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-white/15 bg-masterpiece-bg/80 shadow-lg transition hover:border-emerald-400/35"
          onClick={() => setLatticeOpen((v) => !v)}
          title="Open workcell roster"
        >
          <span
            aria-hidden
            className="h-[18px] w-[18px] rounded-full bg-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.85)]"
          />
        </button>
        <p className="max-w-[5.75rem] text-center text-[8px] font-bold uppercase leading-tight tracking-[0.2em] text-slate-200">
          Workcell
        </p>
        <p className="max-w-[6rem] text-center text-[7px] uppercase leading-snug tracking-[0.12em] text-slate-500">
          Coder · See · Bots
        </p>
        {latticeOpen ? (
          <div className="mt-1 flex w-full flex-col gap-1 rounded-lg border border-masterpiece-border/60 bg-black/55 p-1.5">
            {LATTICE_MEMBERS.map((m) => (
              <button
                key={m.slug}
                type="button"
                className="rounded-md border border-transparent px-2 py-1 text-left text-[9px] font-semibold uppercase tracking-wider text-slate-300 hover:border-emerald-500/30 hover:bg-emerald-950/35"
                onClick={() =>
                  openDossier(
                    m.slug,
                    `${m.label} lane`,
                    "Green idle — reload inside modal for a fresh Switchboard slice.",
                  )
                }
              >
                {m.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <AgentHiveDossierModal
        slug={modal?.slug}
        title={modal?.title ?? ""}
        subtitle={modal?.subtitle}
        open={Boolean(modal)}
        onClose={() => setModal(null)}
      />
    </nav>
  );
}
