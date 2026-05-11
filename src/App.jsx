import { lazy, Suspense } from "react";

import { MgmtStopProvider } from "./context/MgmtStopContext.jsx";

const AppShell = lazy(() =>
  import("./components/layout/AppShell.jsx").then((m) => ({
    default: m.AppShell,
  })),
);

function BootShell() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-masterpiece-bg text-sm text-slate-400">
      Loading Management Stop…
    </div>
  );
}

export default function App() {
  return (
    <MgmtStopProvider>
      <Suspense fallback={<BootShell />}>
        <AppShell />
      </Suspense>
    </MgmtStopProvider>
  );
}
