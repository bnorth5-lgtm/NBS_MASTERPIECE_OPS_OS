import { Suspense, lazy } from "react";

import { useMgmtStop } from "../../context/MgmtStopContext.jsx";

const DeploymentTelemetry = lazy(() =>
  import("../vercel/DeploymentTelemetry.jsx"),
);

function TelemetryFallback() {
  return (
    <div className="rounded-lg border border-dashed border-masterpiece-border bg-masterpiece-bg/40 p-4 text-xs text-slate-500">
      Loading telemetry…
    </div>
  );
}

export default function WorkPanelBody() {
  const {
    focusedProjectId,
    focusedDeploymentStatus,
    vercelLoading,
    vercelLastPollAt,
  } = useMgmtStop();

  const headline =
    focusedProjectId && focusedDeploymentStatus?.label
      ? focusedDeploymentStatus.label
      : "Delicious Catering & Events";

  const stateLine =
    focusedDeploymentStatus?.deployment?.readyState &&
    `${focusedDeploymentStatus.deployment.readyState}`;

  const hostPreview =
    focusedDeploymentStatus?.deployment?.url?.replace(/^https?:\/\//u, "");

  const pollNote = vercelLastPollAt
    ? `Polling ${new Date(vercelLastPollAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : "";

  return (
    <div className="space-y-5">
      <section
        aria-labelledby="dce-ghost-heading"
        className="rounded-xl border-2 border-amber-400/35 bg-gradient-to-br from-amber-950/50 to-masterpiece-bg/60 p-4 shadow-inner shadow-black/30 ring-1 ring-amber-500/25"
      >
        <p className="text-[10px] font-bold uppercase tracking-[0.35em] text-amber-200">
          Ghost rail · DCE
        </p>
        <h2
          id="dce-ghost-heading"
          className="mt-2 text-lg font-bold tracking-tight text-white"
        >
          {headline}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          The right rail swaps context when DashOps lamps pin another Vercel project. Idle state stays anchored on{" "}
          <strong className="font-semibold text-amber-100/95">
            Delicious Catering &amp; Events / Delicious Vault
          </strong>{" "}
          operations.
        </p>
        {stateLine || hostPreview ? (
          <ul className="mt-3 space-y-1 text-[11px] text-slate-400">
            {stateLine ? <li>Vercel state · {stateLine}</li> : null}
            {hostPreview ? <li>Production host · {hostPreview}</li> : null}
            {vercelLoading ? <li>Refreshing deployment row…</li> : null}
            {pollNote ? <li>{pollNote}</li> : null}
          </ul>
        ) : (
          <p className="mt-3 text-[11px] text-slate-500">
            Pin a DashOps lamp to route deployment telemetry below.
          </p>
        )}
      </section>

      <Suspense fallback={<TelemetryFallback />}>
        <DeploymentTelemetry />
      </Suspense>
    </div>
  );
}
