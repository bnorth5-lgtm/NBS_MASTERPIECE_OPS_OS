import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

import { useGhostPanels } from "../hooks/useGhostPanels.js";
import { useVercelProjectStatus } from "../hooks/useVercelProjectStatus.js";

const MgmtStopContext = createContext(null);

export function MgmtStopProvider({ children }) {
  const {
    leftOpen,
    rightOpen,
    toggleLeft,
    toggleRight,
    closeLeft,
    closeRight,
    openLeft,
    openRight,
  } = useGhostPanels();

  const vercel = useVercelProjectStatus({ intervalMs: 12000 });

  const [focusedProjectId, setFocusedProjectId] = useState(null);
  const [mediaJobs, setMediaJobs] = useState([]);
  const [vibeLines, setVibeLines] = useState([]);
  const [ollamaBusy, setOllamaBusy] = useState(false);
  const [globalCommandActive, setGlobalCommandActive] = useState(false);

  const selectVercelProject = useCallback(
    (projectId) => {
      setFocusedProjectId(projectId);
      openRight();
    },
    [openRight],
  );

  const addMediaJob = useCallback((job) => {
    const id =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `mj_${Date.now()}`;
    setMediaJobs((prev) => [
      ...prev,
      {
        id,
        stage: job.stage ?? "queued",
        label: job.label ?? "Media task",
        progress: typeof job.progress === "number" ? job.progress : null,
        createdAt: Date.now(),
        ribbonBadge: job.ribbonBadge,
        artifactPath: job.artifactPath,
        kind: job.kind,
      },
    ]);
    return id;
  }, []);

  const updateMediaJob = useCallback((id, patch) => {
    setMediaJobs((prev) =>
      prev.map((j) => (j.id === id ? { ...j, ...patch } : j)),
    );
  }, []);

  const removeMediaJob = useCallback((id) => {
    setMediaJobs((prev) => prev.filter((j) => j.id !== id));
  }, []);

  const pushVibeMessage = useCallback((role, content) => {
    setVibeLines((prev) => [...prev, { role, content, ts: Date.now() }]);
  }, []);

  const startAssistantStream = useCallback(() => {
    setVibeLines((prev) => [
      ...prev,
      {
        role: "assistant",
        content: "",
        streaming: true,
        ts: Date.now(),
      },
    ]);
  }, []);

  const appendAssistantStreamChunk = useCallback((delta) => {
    if (!delta) return;
    setVibeLines((prev) => {
      if (prev.length === 0) return prev;
      const i = prev.length - 1;
      const row = prev[i];
      if (row.role !== "assistant" || !row.streaming) {
        return [
          ...prev,
          {
            role: "assistant",
            content: delta,
            streaming: true,
            ts: Date.now(),
          },
        ];
      }
      const next = [...prev];
      next[i] = { ...row, content: row.content + delta };
      return next;
    });
  }, []);

  const finalizeAssistantStream = useCallback(() => {
    setVibeLines((prev) => {
      if (prev.length === 0) return prev;
      const i = prev.length - 1;
      const row = prev[i];
      if (row.role !== "assistant" || !row.streaming) return prev;
      const next = [...prev];
      next[i] = { ...row, streaming: false };
      return next;
    });
  }, []);

  const failAssistantStream = useCallback((message) => {
    setVibeLines((prev) => {
      if (prev.length === 0) {
        return [
          {
            role: "assistant",
            content: message,
            streaming: false,
            ts: Date.now(),
          },
        ];
      }
      const i = prev.length - 1;
      const row = prev[i];
      if (row.role === "assistant" && row.streaming) {
        const next = [...prev];
        next[i] = {
          ...row,
          content: row.content ? `${row.content}\n\n${message}` : message,
          streaming: false,
        };
        return next;
      }
      return [
        ...prev,
        {
          role: "assistant",
          content: message,
          streaming: false,
          ts: Date.now(),
        },
      ];
    });
  }, []);

  const clearVibeLines = useCallback(() => setVibeLines([]), []);

  const focusedDeploymentStatus = useMemo(
    () =>
      vercel.statuses.find((s) => s.projectId === focusedProjectId) ?? null,
    [vercel.statuses, focusedProjectId],
  );

  const value = useMemo(
    () => ({
      leftOpen,
      rightOpen,
      toggleLeft,
      toggleRight,
      closeLeft,
      closeRight,
      openLeft,
      openRight,
      vercelStatuses: vercel.statuses,
      vercelLoading: vercel.loading,
      vercelLastPollAt: vercel.lastPollAt,
      refreshVercel: vercel.refresh,
      vercelTokenPresent: vercel.tokenPresent,
      vercelProjectCount: vercel.projectCount,
      focusedProjectId,
      selectVercelProject,
      focusedDeploymentStatus,
      mediaJobs,
      addMediaJob,
      updateMediaJob,
      removeMediaJob,
      vibeLines,
      pushVibeMessage,
      startAssistantStream,
      appendAssistantStreamChunk,
      finalizeAssistantStream,
      failAssistantStream,
      clearVibeLines,
      ollamaBusy,
      setOllamaBusy,
      globalCommandActive,
      setGlobalCommandActive,
    }),
    [
      leftOpen,
      rightOpen,
      toggleLeft,
      toggleRight,
      closeLeft,
      closeRight,
      openLeft,
      openRight,
      vercel.statuses,
      vercel.loading,
      vercel.lastPollAt,
      vercel.refresh,
      vercel.tokenPresent,
      vercel.projectCount,
      focusedProjectId,
      selectVercelProject,
      focusedDeploymentStatus,
      mediaJobs,
      addMediaJob,
      updateMediaJob,
      removeMediaJob,
      vibeLines,
      pushVibeMessage,
      startAssistantStream,
      appendAssistantStreamChunk,
      finalizeAssistantStream,
      failAssistantStream,
      clearVibeLines,
      ollamaBusy,
      globalCommandActive,
      setGlobalCommandActive,
    ],
  );

  return (
    <MgmtStopContext.Provider value={value}>{children}</MgmtStopContext.Provider>
  );
}

export function useMgmtStop() {
  const ctx = useContext(MgmtStopContext);
  if (!ctx)
    throw new Error("useMgmtStop must be used within MgmtStopProvider");
  return ctx;
}
