import { useCallback, useEffect, useRef, useState } from "react";

import { BRAVE_SHIELD_SYSTEM } from "../../constants/braveShieldSystem.js";
import { useMgmtStop } from "../../context/MgmtStopContext.jsx";
import { basenamePath, extractArtifactPaths } from "../../utils/extractArtifactPaths.js";
import {
  consumeBraveUnit,
  getBraveBudgetSnapshot,
  getBraveShieldEnabled,
  setBraveShieldEnabled,
} from "../../utils/braveShieldBudget.js";
import { getOllamaBaseUrl, getOllamaModel } from "../../config/runtimeEnv.js";
import { consumeOllamaChatStream } from "../../utils/ollamaChatStream.js";

export default function VibePromptBar() {
  const {
    pushVibeMessage,
    startAssistantStream,
    appendAssistantStreamChunk,
    finalizeAssistantStream,
    failAssistantStream,
    addMediaJob,
    updateMediaJob,
    ollamaBusy,
    setOllamaBusy,
  } = useMgmtStop();
  const [input, setInput] = useState("");
  const [shieldOn, setShieldOn] = useState(getBraveShieldEnabled);
  const [budget, setBudget] = useState(getBraveBudgetSnapshot);
  const seededProgress = useRef(false);
  const assistantCaptureRef = useRef("");

  useEffect(() => {
    setBudget(getBraveBudgetSnapshot());
  }, [ollamaBusy, shieldOn]);

  const toggleShield = useCallback(() => {
    const next = !shieldOn;
    setBraveShieldEnabled(next);
    setShieldOn(next);
    setBudget(getBraveBudgetSnapshot());
  }, [shieldOn]);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || ollamaBusy) return;

    const base = getOllamaBaseUrl();
    const model = getOllamaModel();

    if (shieldOn) {
      const spend = consumeBraveUnit();
      setBudget(spend);
      if (!spend.ok) {
        pushVibeMessage(
          "assistant",
          "Brave Shield meter is exhausted for this 6-hour window (~$5 / 1k units). Disable the shield for uncapped local Ollama, or wait for the next cycle.",
        );
        return;
      }
    }

    pushVibeMessage("user", text);
    setInput("");
    startAssistantStream();
    setOllamaBusy(true);
    seededProgress.current = false;
    assistantCaptureRef.current = "";

    const jobId = addMediaJob({
      label: `Ollama · ${model}`,
      stage: "streaming",
      ribbonBadge: "generating",
      progress: 5,
      kind: "ollama",
    });

    const messages = [];
    if (shieldOn) {
      messages.push({ role: "system", content: BRAVE_SHIELD_SYSTEM });
    }
    messages.push({ role: "user", content: text });

    try {
      const res = await fetch(`${base}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          stream: true,
          messages,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(errBody || `HTTP ${res.status}`);
      }

      await consumeOllamaChatStream(res, (delta) => {
        appendAssistantStreamChunk(delta);
        assistantCaptureRef.current += delta;
        if (!seededProgress.current) {
          seededProgress.current = true;
          updateMediaJob(jobId, {
            stage: "streaming",
            ribbonBadge: "generating",
            progress: 45,
          });
        }
      });

      finalizeAssistantStream();
      updateMediaJob(jobId, {
        stage: "processing",
        ribbonBadge: "processing",
        progress: 92,
      });

      const artifacts = extractArtifactPaths(assistantCaptureRef.current);

      artifacts.forEach((artifactPath) => {
        addMediaJob({
          label: basenamePath(artifactPath),
          stage: "complete",
          ribbonBadge: "ready",
          artifactPath,
          progress: 100,
          kind: "artifact",
        });
      });

      assistantCaptureRef.current = "";

      updateMediaJob(jobId, {
        stage: "complete",
        ribbonBadge: "ready",
        progress: 100,
      });
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : `Ollama request failed.\n${String(e)}`;
      failAssistantStream(
        `Ollama request failed. Is the local server reachable?\n\n${msg}`,
      );
      updateMediaJob(jobId, {
        stage: "error",
        progress: null,
        ribbonBadge: "processing",
      });
    } finally {
      setOllamaBusy(false);
      setBudget(getBraveBudgetSnapshot());
      window.setTimeout(() => {
        updateMediaJob(jobId, { stage: "archived", progress: 100 });
      }, 4000);
    }
  }, [
    addMediaJob,
    appendAssistantStreamChunk,
    failAssistantStream,
    finalizeAssistantStream,
    input,
    ollamaBusy,
    pushVibeMessage,
    shieldOn,
    startAssistantStream,
    setOllamaBusy,
    updateMediaJob,
  ]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-masterpiece-border/70 bg-masterpiece-bg/60 px-2 py-2 sm:justify-between">
        <button
          type="button"
          onClick={toggleShield}
          className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] ${
            shieldOn
              ? "border-amber-400/60 bg-amber-500/10 text-amber-50"
              : "border-slate-600 text-slate-400 hover:text-slate-200"
          }`}
        >
          Brave Shield {shieldOn ? "armed" : "off"}
        </button>
        <div className="flex min-w-0 flex-1 flex-col text-[10px] text-slate-400 sm:flex-row sm:items-center sm:gap-3 sm:text-right">
          <span className="truncate">
            Budget: {budget.remaining}/{budget.maxUnits} units (~$
            {budget.approxSpendUsd.toFixed(2)} / ${budget.capUsd})
          </span>
          <span className="hidden sm:inline">·</span>
          <span className="truncate">
            Cycle resets {new Date(budget.cycleEndsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
        </div>
      </div>

      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label className="flex-1 text-[10px] font-semibold uppercase tracking-[0.25em] text-slate-500">
          Vibe Prompt
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Direct your local Ollama agents…"
            className="mt-1 w-full resize-none rounded-lg border border-masterpiece-border bg-masterpiece-bg px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-sky-500/50 focus:outline-none focus:ring-1 focus:ring-sky-500/40"
          />
        </label>
        <button
          type="submit"
          disabled={ollamaBusy}
          className="h-10 shrink-0 rounded-lg border border-sky-500/40 bg-sky-600/40 px-5 text-sm font-semibold text-white transition hover:bg-sky-500/55 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {ollamaBusy ? "Streaming…" : "Send"}
        </button>
      </form>
    </div>
  );
}
