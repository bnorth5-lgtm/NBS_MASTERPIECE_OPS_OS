import { useMgmtStop } from "../../context/MgmtStopContext.jsx";

function Field({ label, children }) {
  return (
    <div className="rounded-md border border-masterpiece-border/80 bg-masterpiece-bg/60 px-2.5 py-1.5">
      <div className="text-[9px] font-semibold uppercase tracking-widest text-slate-500">
        {label}
      </div>
      <div className="break-all text-xs text-slate-200">{children}</div>
    </div>
  );
}

export default function DeploymentTelemetry() {
  const { focusedDeploymentStatus, focusedProjectId } = useMgmtStop();

  if (!focusedProjectId) {
    return (
      <section
        className="rounded-lg border border-dashed border-slate-600/50 bg-masterpiece-bg/40 p-4"
        aria-label="Deployment telemetry slot"
      >
        <h3 className="text-[10px] font-semibold uppercase tracking-[0.3em] text-slate-500">
          Secondary · deployment telemetry
        </h3>
        <p className="mt-2 text-xs text-slate-500">
          Wendy remains the primary tenant above. Pin a Module C lamp to stack
          that app&apos;s live deployment readout here without demoting the
          tenant lane.
        </p>
      </section>
    );
  }

  if (!focusedDeploymentStatus) {
    return (
      <section className="rounded-lg border border-dashed border-amber-500/30 bg-amber-950/20 p-4">
        <h3 className="text-[10px] font-semibold uppercase tracking-[0.3em] text-amber-200/90">
          Secondary · deployment telemetry
        </h3>
        <p className="mt-2 text-xs text-amber-100/90">
          Waiting on the next poll for the pinned project…
        </p>
      </section>
    );
  }

  const dep = focusedDeploymentStatus.deployment;

  return (
    <section className="space-y-2" aria-live="polite">
      <div>
        <h3 className="text-[10px] font-semibold uppercase tracking-[0.3em] text-sky-400/90">
          Secondary · pinned deployment
        </h3>
        <p className="mt-1 text-[11px] text-slate-500">
          Primary tenant card stays above; this block tracks the selected Vercel
          lamp only.
        </p>
      </div>

      <div className="grid gap-2">
        <Field label="Signal">{focusedDeploymentStatus.light}</Field>
        <Field label="Project">{focusedDeploymentStatus.label}</Field>
        {focusedDeploymentStatus.fetchError ? (
          <Field label="Upstream">{focusedDeploymentStatus.fetchError}</Field>
        ) : null}

        {!dep ? (
          <Field label="Latest deploy">None returned yet.</Field>
        ) : (
          <>
            <Field label="Deploy ID">{dep.id}</Field>
            <Field label="Ready state">{dep.readyState ?? "—"}</Field>
            <Field label="Target">{dep.target ?? "—"}</Field>
            <Field label="Created">{dep.createdAt ?? "—"}</Field>
            {dep.url ? (
              <Field label="Hostname">
                <a
                  className="text-sky-300 underline underline-offset-2 hover:text-white"
                  href={`https://${dep.url}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {dep.url}
                </a>
              </Field>
            ) : null}
            {dep.inspectorUrl ? (
              <Field label="Inspector">
                <a
                  className="text-sky-300 underline underline-offset-2 hover:text-white"
                  href={dep.inspectorUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open in Vercel
                </a>
              </Field>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
