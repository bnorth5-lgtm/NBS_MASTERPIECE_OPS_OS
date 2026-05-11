import { useMgmtStop } from "../../context/MgmtStopContext.jsx";
import VibePromptBar from "../vibe/VibePromptBar.jsx";
import VibeLabFooter from "./VibeLabFooter.jsx";

export default function VibeLabCenter({ children }) {
  const { vibeLines, clearVibeLines } = useMgmtStop();

  return (
    <div className="relative flex min-h-[40vh] flex-1 flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.4em] text-slate-500">
              Center · Vibe Lab
            </span>
            <p className="text-[9px] uppercase tracking-[0.28em] text-slate-600">
              Live Ollama lane — Wendy ops context ready
            </p>
          </div>
          {vibeLines.length > 0 ? (
            <button
              type="button"
              onClick={() => clearVibeLines()}
              className="text-[10px] uppercase tracking-wider text-slate-500 hover:text-slate-200"
            >
              Clear transcript
            </button>
          ) : null}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-masterpiece-border/60 bg-masterpiece-bg/50 p-3">
          {children ? (
            <div className="mb-4">{children}</div>
          ) : null}
          {vibeLines.length === 0 && !children ? (
            <p className="text-sm text-slate-500">
              Drop project previews here. Ollama replies stack when you dispatch a
              Vibe prompt below.
            </p>
          ) : null}
          <ul className="space-y-3">
            {vibeLines.map((line, idx) => (
              <li
                key={`${line.ts}-${idx}`}
                className={`rounded-md border px-3 py-2 text-sm leading-relaxed ${
                  line.role === "user"
                    ? "border-sky-500/25 bg-sky-950/25 text-slate-100"
                    : "border-emerald-500/20 bg-emerald-950/20 text-slate-100"
                }`}
              >
                <span className="mb-1 block text-[9px] font-semibold uppercase tracking-widest text-slate-500">
                  {line.role}
                  {line.role === "assistant" && line.streaming ? (
                    <span className="ml-2 text-emerald-400/80">live</span>
                  ) : null}
                </span>
                <pre className="whitespace-pre-wrap font-sans text-[13px]">
                  {line.content}
                  {line.role === "assistant" && line.streaming ? (
                    <span
                      className="ml-0.5 inline-block h-4 w-1 animate-pulse bg-emerald-400/85 align-middle"
                      aria-hidden
                    />
                  ) : null}
                </pre>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <VibeLabFooter>
        <VibePromptBar />
      </VibeLabFooter>
    </div>
  );
}
