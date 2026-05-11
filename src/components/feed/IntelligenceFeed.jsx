import { useEffect, useState } from "react";

export function IntelligenceFeed({ className = "" }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/masterpiece/intelligence");
        const json = await res.json();
        if (!cancelled) setData(json);
      } catch {
        if (!cancelled) setData(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    const id = window.setInterval(() => void load(), 120_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  const files = data?.files ?? [];

  return (
    <section
      aria-label="Delicious Catering intelligence summaries"
      className={`flex min-h-0 flex-col rounded-lg border border-masterpiece-border/70 bg-masterpiece-bg/45 ${className}`}
    >
      <header className="border-b border-masterpiece-border/50 px-3 py-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.38em] text-amber-200/90">
          Intelligence feed
        </p>
        <p className="mt-0.5 text-[9px] uppercase tracking-[0.22em] text-slate-500">
          Delicious Vault markdown · Delicious Catering &amp; Events mission dossiers.
        </p>
      </header>
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {loading ? (
          <p className="text-xs text-slate-500">Hydrating dossiers…</p>
        ) : !files.length ? (
          <p className="text-xs leading-relaxed text-slate-500">
            No dossiers surfaced. Run <code className="text-[10px] text-slate-400">npm run dev</code> so the OPS
            middleware exposes{" "}
            <code className="text-[10px] text-slate-400">/api/masterpiece/intelligence</code>, then verify Engine
            health (<code>/api/masterpiece/health</code>) for the Delicious workspace.
          </p>
        ) : (
          files.map((f) => (
            <article
              key={`${f.relPath}-${f.mtimeIso}`}
              className="rounded-lg border border-white/10 bg-black/35 p-3 text-left shadow-inner shadow-black/30"
            >
              <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-200/90">
                {f.name}
              </h3>
              <p className="text-[9px] text-slate-500">
                <span className="font-mono text-slate-400">{f.relPath}</span>
                <span className="mx-1">·</span>
                <time dateTime={f.mtimeIso}>{new Date(f.mtimeIso).toLocaleString()}</time>
              </p>
              <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded border border-masterpiece-border/40 bg-masterpiece-bg/60 p-2 text-[11px] leading-snug text-slate-100">
                {f.content}
              </pre>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
