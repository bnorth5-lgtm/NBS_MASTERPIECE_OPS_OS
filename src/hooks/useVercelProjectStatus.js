import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getVercelProjects,
  getVercelTeamId,
  getVercelToken,
} from "../config/runtimeEnv.js";

function mapReadyStateToLight(readyState) {
  const s = (readyState ?? "").toUpperCase();
  if (s === "READY") return "live";
  if (["ERROR", "CANCELED", "CANCELLED"].includes(s)) return "error";
  if (
    ["BUILDING", "QUEUED", "INITIALIZING"].includes(s) ||
    s.includes("BUILD")
  )
    return "building";
  if (["DEPLOYMENT_ERROR", "BUILD_ERROR"].includes(s)) return "error";
  return "building";
}

/**
 * Polls latest deployment per configured Vercel project.
 * Zero-spend: uses your own token from env; no hosted billables from this app.
 */
export function useVercelProjectStatus({ intervalMs = 12000 } = {}) {
  const token = getVercelToken();
  const teamId = getVercelTeamId();
  const projectConfigs = useMemo(() => getVercelProjects(), []);

  const [statuses, setStatuses] = useState(() =>
    projectConfigs.map((p) => ({
      projectId: p.id,
      label: p.label,
      light: "offline",
      deployment: null,
      fetchError: null,
    })),
  );
  const [loading, setLoading] = useState(false);
  const [lastPollAt, setLastPollAt] = useState(null);

  const refresh = useCallback(async () => {
    if (projectConfigs.length === 0) {
      setStatuses([]);
      return;
    }

    if (!token) {
      setStatuses(
        projectConfigs.map((p) => ({
          projectId: p.id,
          label: p.label,
          light: "offline",
          deployment: null,
          fetchError: "Missing VITE_VERCEL_TOKEN",
        })),
      );
      return;
    }

    setLoading(true);
    const teamQ = teamId ? `&teamId=${encodeURIComponent(teamId)}` : "";

    try {
      const results = await Promise.all(
        projectConfigs.map(async (p) => {
          const url = `https://api.vercel.com/v6/deployments?projectId=${encodeURIComponent(p.id)}&limit=1${teamQ}`;
          const res = await fetch(url, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (!res.ok) {
            const errText = await res.text();
            return {
              projectId: p.id,
              label: p.label,
              light: "error",
              deployment: null,
              fetchError: `${res.status} ${errText.slice(0, 120)}`,
            };
          }
          const body = await res.json();
          const dep =
            Array.isArray(body.deployments) && body.deployments.length > 0
              ? body.deployments[0]
              : null;
          if (!dep) {
            return {
              projectId: p.id,
              label: p.label,
              light: "building",
              deployment: null,
              fetchError: null,
            };
          }
          const readyState =
            dep.readyState ?? dep.state ?? dep.ready_state ?? "";
          return {
            projectId: p.id,
            label: p.label,
            light: mapReadyStateToLight(readyState),
            deployment: {
              id: dep.uid ?? dep.id,
              url: dep.url ?? null,
              readyState,
              createdAt: dep.createdAt ?? dep.created ?? null,
              state: dep.state ?? null,
              target: dep.target ?? null,
              inspectorUrl: dep.inspectorUrl ?? null,
            },
            fetchError: null,
          };
        }),
      );
      setStatuses(results);
      setLastPollAt(Date.now());
    } catch (e) {
      setStatuses(
        projectConfigs.map((p) => ({
          projectId: p.id,
          label: p.label,
          light: "error",
          deployment: null,
          fetchError: e instanceof Error ? e.message : String(e),
        })),
      );
    } finally {
      setLoading(false);
    }
  }, [projectConfigs, teamId, token]);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, intervalMs);
    return () => clearInterval(id);
  }, [refresh, intervalMs]);

  return {
    statuses,
    loading,
    lastPollAt,
    refresh,
    tokenPresent: Boolean(token),
    projectCount: projectConfigs.length,
  };
}
