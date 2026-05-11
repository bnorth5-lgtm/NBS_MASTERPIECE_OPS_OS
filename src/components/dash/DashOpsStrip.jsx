import { useOpenClawGateway } from "../../hooks/useOpenClawGateway.js";
import { getOpenClawBaseUrl } from "../../config/runtimeEnv.js";

function Pill({ children, tone }) {
  const styles =
    tone === "good"
      ? "border-emerald-500/45 bg-emerald-950/35 text-emerald-100"
      : tone === "bad"
        ? "border-red-500/45 bg-red-950/35 text-red-100"
        : "border-slate-600/60 bg-slate-950/40 text-slate-200";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] ${styles}`}
    >
      {children}
    </span>
  );
}

export function DashOpsStrip() {
  const { live, detail, refresh } = useOpenClawGateway({ intervalMs: 15000 });

  return (
    <div className="border-t border-masterpiece-border/70 bg-masterpiece-bg/65 px-3 py-2">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-5 gap-y-2 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-[0.35em] text-sky-300">
            Dash GM
          </span>
          <span className="hidden text-[11px] text-slate-500 sm:inline">
            Oversees local OpenClaw agents
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Pill tone={live === true ? "good" : live === false ? "bad" : undefined}>
            OpenClaw{" "}
            {live === true ? "live" : live === false ? "down" : "checking"}
          </Pill>
          <a
            href={getOpenClawBaseUrl()}
            target="_blank"
            rel="noreferrer"
            className="text-[10px] text-slate-500 underline-offset-2 hover:text-slate-200"
            title={detail || "Gateway base URL"}
          >
            {getOpenClawBaseUrl().replace(/^https?:\/\//, "")}
          </a>
          <button
            type="button"
            onClick={() => void refresh()}
            className="rounded border border-masterpiece-border px-2 py-0.5 text-[10px] uppercase tracking-wider text-slate-400 hover:border-sky-500/40 hover:text-slate-100"
          >
            Ping
          </button>
        </div>
      </div>
    </div>
  );
}
