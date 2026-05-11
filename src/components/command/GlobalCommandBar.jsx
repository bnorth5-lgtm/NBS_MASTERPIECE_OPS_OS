import { useCallback, useEffect, useRef, useState } from "react";

import { useMgmtStop } from "../../context/MgmtStopContext.jsx";

function buildSwitchboardVibeEcho(commandText, data) {
  const preview =
    commandText.length > 220 ? `${commandText.slice(0, 217).trim()}…` : commandText;
  const logLine =
    typeof data?.logPath === "string" && data.logPath.trim()
      ? `\n\n**Log file:** \`${data.logPath.trim()}\``
      : "";
  return (
    "**Switchboard echo** — Dash wrote this dispatch to \`agent_logs.json\` for the Hive.\n\n" +
    `**You sent (${commandText.length} chars):** ${preview}${logLine}\n\n` +
    "**routing:** ingest \`hive_ingest\` · directive \`broadcast\` · targets \`*\`\n\n" +
    "**resource:** \`NBS_MASTERPIECE_OPS/global-command\`"
  );
}

async function postGlobalCommand(text) {
  const res = await fetch("/api/masterpiece/command", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: text,
      ingest: "hive_ingest",
      directive: "broadcast",
      target_agents: ["*"],
      source_surface: "NBS_MASTERPIECE_OPS_react_global_command",
    }),
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* ignore */
  }
  if (!res.ok) {
    throw new Error(
      (data && (data.error || data.message)) || `HTTP ${res.status}`,
    );
  }
  if (data && data.ok === false) {
    throw new Error(
      (data.error && String(data.error)) || "switchboard_append_failed",
    );
  }
  return data ?? {};
}

/**
 * High-focus Dash command lane — ⌘/Ctrl+K (and K outside inputs) pipes to Switchboard.
 */
export function GlobalCommandBar() {
  const { pushVibeMessage, setGlobalCommandActive } = useMgmtStop();
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef(null);

  const focusCmd = useCallback(() => {
    inputRef.current?.focus();
    inputRef.current?.select?.();
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      const tag =
        typeof e.target?.tagName === "string"
          ? e.target.tagName.toUpperCase()
          : "";
      const editable =
        e.target?.isContentEditable ||
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT";

      const mod =
        e.metaKey || e.ctrlKey || e.altKey
          ? (e.metaKey || e.ctrlKey) && !e.altKey && e.code === "KeyK"
          : e.code === "KeyK" &&
            !editable &&
            !e.shiftKey &&
            !e.repeat;

      const match = editable
        ? (e.metaKey || e.ctrlKey) && !e.altKey && e.code === "KeyK"
        : mod;
      if (match) {
        e.preventDefault();
        focusCmd();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusCmd]);

  const submit = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed || submitting) return;

    pushVibeMessage(
      "user",
      `[Global → Dash]\n${trimmed}`,
    );
    setSubmitting(true);
    setGlobalCommandActive(true);

    try {
      const data = await postGlobalCommand(trimmed);
      pushVibeMessage("assistant", buildSwitchboardVibeEcho(trimmed, data));
      setText("");
    } catch (err) {
      pushVibeMessage(
        "assistant",
        `**Global command did not complete.**\n\n${err instanceof Error ? err.message : String(err)}\n\nIf this is a HTTP/CORS error, run \`npm run dev\` so the OPS API middleware is active. If the HTTP response was OK but Switchboard returned \`ok: false\`, check disk permissions or the log path in \`masterpieceDevApi\`.`,
      );
    } finally {
      setSubmitting(false);
      setGlobalCommandActive(false);
    }
  }, [
    pushVibeMessage,
    setGlobalCommandActive,
    submitting,
    text,
  ]);

  return (
    <div
      role="region"
      aria-label="Global command · Dash Switchboard"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] px-3 pb-[max(env(safe-area-inset-bottom,0px),0.85rem)] pt-10"
      style={{
        background:
          "linear-gradient(to top, rgba(15,23,42,0.94) 0%, rgba(15,23,42,0.55) 45%, transparent 100%)",
      }}
    >
      <div className="pointer-events-auto mx-auto flex w-full max-w-[1380px] flex-col gap-1.5">
        <p className="text-center text-[9px] font-bold uppercase tracking-[0.42em] text-slate-500">
          Global command · ⌘K / Ctrl+K · routes to Dash + <code className="text-slate-400">agent_logs.json</code>
        </p>
        <form
          className="flex gap-3 rounded-xl border-2 border-amber-400/45 bg-masterpiece-bg/92 px-3 py-2.5 shadow-[0_-4px_32px_rgba(251,191,36,0.12)] ring-1 ring-amber-400/25 backdrop-blur-md"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <input
            ref={inputRef}
            id="masterpiece-global-cmd"
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Dispatch to Dash + Switchboard…"
            aria-label="Global command for Dash Switchboard"
            autoComplete="off"
            spellCheck={false}
            disabled={submitting}
            className="min-h-11 flex-1 border-0 bg-transparent text-base font-medium tracking-tight text-white placeholder:text-slate-600 focus:outline-none focus:ring-0 sm:text-[1.05rem]"
          />
          <button
            type="submit"
            disabled={submitting || !text.trim()}
            className="h-11 shrink-0 rounded-lg bg-amber-500/95 px-5 text-[11px] font-bold uppercase tracking-[0.26em] text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? "⌁" : "Send"}
          </button>
        </form>
      </div>
    </div>
  );
}
