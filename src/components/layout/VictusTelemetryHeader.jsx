import { lazy, Suspense, useLayoutEffect, useRef } from "react";

import { DashOpsStrip } from "../dash/DashOpsStrip.jsx";

const VercelStatusStrip = lazy(
  () => import("../vercel/VercelStatusStrip.jsx"),
);

function ModuleCFallback() {
  return (
    <div
      className="h-10 scroll-mt-[var(--ops-header-height)] border-t border-masterpiece-border/60 bg-masterpiece-bg/50 animate-pulse"
      aria-hidden
    />
  );
}

/** Sync measured header pixel height onto :root for ghost rails / scroll offsets */
function useOpsHeaderHeightVar() {
  const headerRef = useRef(null);

  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const root = document.documentElement;
    const apply = () => {
      root.style.setProperty("--ops-header-height", `${Math.ceil(el.offsetHeight)}px`);
    };

    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return headerRef;
}

export function VictusTelemetryHeader() {
  const headerRef = useOpsHeaderHeightVar();

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 border-b border-masterpiece-border bg-masterpiece-bg/90 backdrop-blur-md"
    >
      <div
        data-ops-title-row
        className="flex h-14 items-center justify-center px-4"
      >
        <h1 className="text-center text-lg font-semibold tracking-tight text-white sm:text-xl">
          Victus CPU Telemetry
        </h1>
        <p className="mt-0.5 text-center text-[10px] font-semibold uppercase tracking-[0.35em] text-slate-500">
          MASTERPIECE OS OPS · Mission Control
        </p>
      </div>
      <DashOpsStrip />
      <Suspense fallback={<ModuleCFallback />}>
        <VercelStatusStrip />
      </Suspense>
    </header>
  );
}
