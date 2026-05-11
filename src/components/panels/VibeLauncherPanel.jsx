import {
  getDeliciousCateringDevUrl,
  getOllamaBaseUrl,
  getOpenClawBaseUrl,
  getStreamlitOpsUrl,
} from "../../config/runtimeEnv.js";

function defaultTriggers() {
  return [
    {
      id: "dash-gm",
      label: "Dash GM · OpenClaw hive (18789)",
      href: getOpenClawBaseUrl(),
    },
    {
      id: "streamlit-ops",
      label: "MASTERPIECE OPS · Streamlit (main.py)",
      href: getStreamlitOpsUrl(),
    },
    {
      id: "delicious-catering",
      label: "Delicious Catering & Events · Vite (local)",
      href: getDeliciousCateringDevUrl(),
    },
    {
      id: "ollama",
      label: "Ollama · local inference",
      href: getOllamaBaseUrl(),
    },
  ];
}

export function VibeLauncherPanel({ triggers = null }) {
  const list = triggers ?? defaultTriggers();
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">
        Mission links open in a new tab where needed. Override ports via{" "}
        <code className="text-[10px] text-slate-400">.env.local</code>{" "}
        (<code className="text-[10px]">VITE_STREAMLIT_OPS_URL</code>,{" "}
        <code className="text-[10px]">VITE_DELICIOUS_CATERING_DEV_URL</code>).
      </p>
      <ul className="space-y-2">
        {list.map((t) => (
          <li key={t.id}>
            <a
              href={t.href}
              target={t.href.startsWith("http") ? "_blank" : undefined}
              rel={
                t.href.startsWith("http") ? "noopener noreferrer" : undefined
              }
              className="block rounded-lg border border-masterpiece-border bg-masterpiece-bg/80 px-3 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:border-sky-500/40 hover:bg-sky-950/40 hover:text-white"
            >
              {t.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
