import { useCallback, useEffect, useState } from "react";

import { getOpenClawFetchBase } from "../config/runtimeEnv.js";

/**
 * Soft health signal for the OpenClaw gateway (default 127.0.0.1:18789).
 * Uses Vite dev proxy when available to avoid browser CORS friction.
 */
export function useOpenClawGateway({ intervalMs = 12000 } = {}) {
  const [live, setLive] = useState(null);
  const [detail, setDetail] = useState("");
  const [lastCheck, setLastCheck] = useState(null);

  const ping = useCallback(async () => {
    const base = getOpenClawFetchBase();
    const urls = [
      `${base}/`,
      `${base}/health`,
      `${base}/v1/health`,
    ];

    let sawFailure = false;

    for (const url of urls) {
      try {
        const ac = new AbortController();
        const t = window.setTimeout(() => ac.abort(), 4500);
        const res = await fetch(url, {
          method: "GET",
          signal: ac.signal,
          cache: "no-store",
        });
        window.clearTimeout(t);
        if (res.ok || res.status === 401 || res.status === 404) {
          setLive(true);
          setDetail(`${res.status} @ ${url}`);
          setLastCheck(Date.now());
          return;
        }
        sawFailure = true;
        setDetail(`HTTP ${res.status} @ ${url}`);
      } catch (e) {
        sawFailure = true;
        setDetail(e instanceof Error ? e.message : String(e));
      }
    }

    setLive(false);
    setLastCheck(Date.now());
  }, []);

  useEffect(() => {
    void ping();
    const id = window.setInterval(() => void ping(), intervalMs);
    return () => window.clearInterval(id);
  }, [ping, intervalMs]);

  return { live, detail, lastCheck, refresh: ping };
}
