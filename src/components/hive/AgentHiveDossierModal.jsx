import { useCallback, useEffect, useMemo, useState } from "react";

const HIVE_HINT = {
  dash: "dash",
  harbor_master: "harbor",
  legal_eagle: "legal",
  scout: "scout",
  coder: "coder",
  see: "see",
  billbot: "bill",
  concierge: "concier",
};

function formatEntry(e) {
  if (!e || typeof e !== "object") return "";
  try {
    return JSON.stringify(e, null, 2);
  } catch {
    return String(e);
  }
}

/**
 * Overlay: dossier markdown + truncated switchboard trace (hint-filtered).
 */
export function AgentHiveDossierModal({ slug, title, subtitle, open, onClose }) {
  const [tab, setTab] = useState("dossier");
  const [dossier, setDossier] = useState(null);
  const [tail, setTail] = useState(null);
  /** Personality fetch failure only — never mixed with Switchboard-tail errors */
  const [personalityErr, setPersonalityErr] = useState(null);
  const [tailErr, setTailErr] = useState(null);
  const [loading, setLoading] = useState(false);

  const hint = HIVE_HINT[slug] ?? slug ?? "";

  const loadAll = useCallback(async () => {
    if (!open || !slug) return;
    setLoading(true);
    setPersonalityErr(null);
    setTailErr(null);
    try {
      const [dRes, tRes] = await Promise.all([
        fetch(`/api/masterpiece/personality?slug=${encodeURIComponent(slug)}`),
        fetch(`/api/masterpiece/switchboard-tail?limit=30&hint=${encodeURIComponent(hint)}`),
      ]);
      const dJson = await dRes.json().catch(() => null);
      const tJson = await tRes.json().catch(() => null);

      const dOk = Boolean(dJson?.ok);
      setDossier(dOk ? dJson : null);
      setPersonalityErr(
        dOk ? null : dJson?.error || `personality_HTTP_${dRes.status}`,
      );

      const tOk = Boolean(tJson?.ok);
      setTail(tOk ? tJson : null);
      setTailErr(
        tOk
          ? null
          : tJson?.error || tJson?.message || `switchboard_tail_HTTP_${tRes.status}`,
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setPersonalityErr(msg);
      setTailErr(msg);
      setDossier(null);
      setTail(null);
    } finally {
      setLoading(false);
    }
  }, [hint, open, slug]);

  useEffect(() => {
    if (!open) {
      setDossier(null);
      setTail(null);
      setPersonalityErr(null);
      setTailErr(null);
      setTab("dossier");
      return;
    }
    void loadAll();
  }, [loadAll, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const traceText = useMemo(() => {
    const entries = tail?.entries;
    if (!Array.isArray(entries) || entries.length === 0) return "";
    return entries.map((e, i) => `— ${i + 1} —\n${formatEntry(e)}`).join("\n\n");
  }, [tail]);

  if (!open || !slug) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[70] flex items-end justify-center p-4 sm:items-center">
      <button
        type="button"
        aria-label="Close dossier overlay"
        className="pointer-events-auto absolute inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="hive-modal-title"
        className="pointer-events-auto relative z-[71] flex max-h-[min(92vh,640px)] w-full max-w-lg flex-col overflow-hidden rounded-xl border-2 border-amber-400/35 bg-masterpiece-bg/96 shadow-2xl shadow-black/50 ring-1 ring-amber-400/25"
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-masterpiece-border px-4 py-3">
          <div className="min-w-0">
            <p
              id="hive-modal-title"
              className="truncate text-[10px] font-bold uppercase tracking-[0.42em] text-amber-200/90"
            >
              Agent hive dossier
            </p>
            <h3 className="mt-1 truncate text-base font-semibold tracking-tight text-white">
              {title}
            </h3>
            {subtitle ? (
              <p className="mt-1 text-[11px] leading-snug text-slate-400">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg border border-masterpiece-border bg-masterpiece-surface px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-300 hover:bg-slate-800"
          >
            Esc
          </button>
        </header>

        <div className="flex shrink-0 gap-2 border-b border-masterpiece-border/80 px-3 py-2">
          <button
            type="button"
            onClick={() => setTab("dossier")}
            className={`rounded-md px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] ${
              tab === "dossier"
                ? "bg-amber-500/95 text-slate-950"
                : "bg-masterpiece-bg/80 text-slate-400 hover:text-white"
            }`}
          >
            Personality (.md)
          </button>
          <button
            type="button"
            onClick={() => setTab("trace")}
            className={`rounded-md px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] ${
              tab === "trace"
                ? "bg-amber-500/95 text-slate-950"
                : "bg-masterpiece-bg/80 text-slate-400 hover:text-white"
            }`}
          >
            Recent log
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAll()}
            className="ml-auto rounded-md border border-masterpiece-border px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-slate-400 hover:text-white disabled:opacity-40"
          >
            Reload
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {loading ? (
            <p className="text-xs text-slate-500">Pulling dossier…</p>
          ) : null}

          {tab === "dossier" && personalityErr ? (
            <p className="mb-3 text-xs text-rose-300/95">{String(personalityErr)}</p>
          ) : null}
          {tab === "dossier" && !personalityErr && tailErr ? (
            <p className="mb-3 rounded-md border border-amber-400/35 bg-amber-950/25 px-2.5 py-2 text-[11px] leading-snug text-amber-100/95">
              Personality loaded — the <strong>Recent log</strong> tab failed (
              <span className="font-mono text-[10px] text-amber-200/90">{String(tailErr)}</span>
              ).
            </p>
          ) : null}

          {tab === "trace" && tailErr ? (
            <p className="mb-3 text-xs text-rose-300/95">
              Could not load Switchboard tail — {String(tailErr)}
            </p>
          ) : null}
          {tab === "trace" && !tailErr && tail?.entries?.length === 0 ? (
            <p className="mb-3 text-xs text-slate-400">
              No Switchboard rows matched this lane hint ({hint || "none"}). Try another agent or widen the audit in
              `agent_logs.json`.
            </p>
          ) : null}

          {tab === "dossier" && !(personalityErr && !dossier?.content) ? (
            <pre className="whitespace-pre-wrap break-words rounded-lg border border-masterpiece-border/50 bg-black/40 p-3 text-[11px] leading-relaxed text-slate-100">
              {dossier?.content ?? "// No personality markdown on disk yet — add agent-hive/personalities/[slug].md"}
            </pre>
          ) : null}
          {tab === "trace" ? (
            <pre className="whitespace-pre-wrap break-words rounded-lg border border-masterpiece-border/50 bg-black/40 p-3 font-mono text-[10px] leading-snug text-slate-200">
              {tailErr
                ? "—"
                : traceText ||
                  "(No rows matched this lane — see note above.)"}
            </pre>
          ) : null}
        </div>
      </div>
    </div>
  );
}
