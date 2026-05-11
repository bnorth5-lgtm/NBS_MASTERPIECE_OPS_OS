/**
 * Parsed at runtime from Vite env. No secrets in source — use `.env.local`.
 */
export function getOllamaBaseUrl() {
  return (import.meta.env.VITE_OLLAMA_URL ?? "http://127.0.0.1:11434").replace(/\/$/, "");
}

export function getOllamaModel() {
  return import.meta.env.VITE_OLLAMA_MODEL ?? "llama3.2";
}

/** OpenClaw HTTP gateway (Dash / agent hive). */
export function getOpenClawBaseUrl() {
  return (
    import.meta.env.VITE_OPENCLAW_URL ?? "http://127.0.0.1:18789"
  ).replace(/\/$/, "");
}

/**
 * Browser fetch base: in dev, prefer same-origin proxy to reduce CORS issues.
 */
export function getOpenClawFetchBase() {
  if (import.meta.env.DEV && import.meta.env.VITE_OPENCLAW_PROXY !== "0") {
    return "/openclaw-gateway";
  }
  return getOpenClawBaseUrl();
}

export function getVercelToken() {
  return import.meta.env.VITE_VERCEL_TOKEN ?? "";
}

export function getVercelTeamId() {
  return import.meta.env.VITE_VERCEL_TEAM_ID ?? "";
}

export function getVercelProjects() {
  const raw = import.meta.env.VITE_VERCEL_PROJECTS ?? "";
  if (!raw.trim()) return [];
  try {
    const v = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v
      .filter((row) => row && typeof row === "object" && row.id)
      .map((row) => ({
        id: String(row.id),
        label: typeof row.label === "string" ? row.label : row.slug ?? row.id,
      }));
  } catch {
    return [];
  }
}

/** Streamlit MASTERPIECE OPS (`main.py`). */
export function getStreamlitOpsUrl() {
  return (import.meta.env.VITE_STREAMLIT_OPS_URL ?? "http://127.0.0.1:8501").replace(
    /\/$/,
    "",
  );
}

/** Vite dev URL for the `delicious-catering` workspace (distinct port from OPS if both run). */
export function getDeliciousCateringDevUrl() {
  return (
    import.meta.env.VITE_DELICIOUS_CATERING_DEV_URL ?? "http://127.0.0.1:5173"
  ).replace(/\/$/, "");
}
