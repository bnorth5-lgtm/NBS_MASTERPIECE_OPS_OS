import { useMgmtStop } from "../../context/MgmtStopContext.jsx";

function resolveRibbonBadge(job) {
  const explicit = job.ribbonBadge;
  if (
    explicit === "generating" ||
    explicit === "processing" ||
    explicit === "ready"
  )
    return explicit;

  const s = job.stage ?? "";
  if (s === "streaming" || s === "queued") return "generating";
  if (s === "processing") return "processing";
  if (s === "complete" || s === "archived") return "ready";
  if (s === "error") return "processing";
  return "generating";
}

function StatusBadge({ kind }) {
  const label =
    kind === "generating"
      ? "Generating"
      : kind === "processing"
        ? "Processing"
        : "Ready";

  const tone =
    kind === "ready"
      ? "border-emerald-400/55 bg-emerald-500/20 text-emerald-50"
      : kind === "processing"
        ? "border-sky-400/45 bg-sky-500/20 text-sky-50"
        : "border-amber-400/50 bg-amber-500/20 text-amber-50";

  return (
    <span
      className={`inline-flex w-fit items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] ${tone}`}
    >
      {label}
    </span>
  );
}

function ActivityTile({ job }) {
  const badge = resolveRibbonBadge(job);
  const isReady = badge === "ready";
  const isArchived = job.stage === "archived";
  const isError = job.stage === "error";

  const surface = isError
    ? "border-red-500/55 bg-red-950/35 text-red-50"
    : "border-masterpiece-border/85 bg-masterpiece-surface/85 text-slate-100";

  const readyGlow =
    isReady && !isError && !isArchived
      ? "shadow-[0_0_34px_rgb(74_222_128/0.35)] shadow-emerald-500/35 ring-2 ring-emerald-400/65 ring-offset-2 ring-offset-[#0a0e14]"
      : "";

  return (
    <li
      title={job.artifactPath ?? job.label ?? "Activity"}
      className={`flex min-w-[13rem] max-w-[17rem] shrink-0 snap-start flex-col gap-2 rounded-xl border px-3.5 py-2.5 shadow-inner shadow-black/25 ${surface} ${readyGlow}`}
    >
      <div className="flex items-start justify-between gap-2">
        <StatusBadge kind={badge} />
        {typeof job.progress === "number" ? (
          <span className="text-[10px] font-semibold text-slate-400">
            {job.progress}%
          </span>
        ) : (
          <span className="text-[10px] font-semibold text-slate-500">—</span>
        )}
      </div>
      <div className="flex min-h-[2.6rem] flex-1 flex-col">
        <p className="line-clamp-2 text-[12px] font-bold leading-snug tracking-tight text-white">
          {job.label ?? "Activity"}
        </p>
        {job.artifactPath ? (
          <p className="mt-1 line-clamp-2 break-all text-[10px] text-slate-400">
            {job.artifactPath}
          </p>
        ) : null}
      </div>
      <span className="text-[10px] uppercase tracking-[0.2em] text-slate-500">
        {isError ? "Lane fault" : "Activity tile"}
      </span>
    </li>
  );
}

export default function MediaRibbon() {
  const { mediaJobs, removeMediaJob } = useMgmtStop();

  return (
    <div className="rounded-b-xl border-x border-b border-masterpiece-border/80 bg-gradient-to-r from-masterpiece-surface/80 via-masterpiece-bg/80 to-masterpiece-surface/80 px-3 py-2 pb-3 shadow-inner shadow-black/35">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.32em] text-slate-400">
          Activity tiles
        </span>
        {mediaJobs.length > 0 ? (
          <button
            type="button"
            className="text-[10px] uppercase tracking-wider text-slate-400 hover:text-white"
            onClick={() => {
              mediaJobs
                .filter(
                  (j) =>
                    j.stage === "archived" ||
                    j.stage === "complete" ||
                    j.stage === "error",
                )
                .forEach((j) => removeMediaJob(j.id));
            }}
          >
            Clear finished
          </button>
        ) : null}
      </div>
      {mediaJobs.length === 0 ? (
        <p className="text-center text-[11px] text-slate-500">
          Runs appear as horizontally scrollable tiles. When Ollama finishes and the
          answer references a saved file path, an additional Ready tile (with glow) is queued automatically.
        </p>
      ) : (
        <div className="overflow-x-auto overflow-y-hidden pb-1 [scrollbar-color:rgb(148_163_184/0.55)_transparent] [scrollbar-width:thin] md:[scrollbar-width:auto] snap-x snap-mandatory">
          <ul className="flex w-max max-w-none gap-3 pr-5">
            {mediaJobs.map((job) => (
              <ActivityTile key={job.id} job={job} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
