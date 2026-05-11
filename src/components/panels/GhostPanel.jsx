/**
 * Sliding “ghost” side rail — shut by default; expands over the viewport edge.
 */
export function GhostPanel({
  side,
  open,
  title,
  subtitle = "",
  children,
  onToggle,
  onBackdrop,
  railLabel,
}) {
  const isLeft = side === "left";

  const panelShift = open
    ? "translate-x-0"
    : isLeft
      ? "-translate-x-full"
      : "translate-x-full";

  const railPosition = isLeft ? "left-0" : "right-0";
  const rounded = isLeft ? "rounded-r-lg" : "rounded-l-lg";
  const borderSide = isLeft ? "border-r" : "border-l";

  const contentTop = "max(0px, var(--ops-header-height, 6rem))";
  return (
    <>
      {open ? (
        <button
          type="button"
          aria-label={`Close ${title}`}
          className={`fixed inset-x-0 bottom-4 z-20 bg-black/40 backdrop-blur-[1px] transition-opacity`}
          style={{ top: contentTop }}
          onClick={onBackdrop}
        />
      ) : null}

      <aside
        className={`pointer-events-none fixed bottom-4 z-30 flex ${railPosition}`}
        style={{ top: contentTop }}
        aria-hidden={!open && !railLabel ? true : undefined}
      >
        <div
          className={`pointer-events-auto flex shadow-2xl shadow-black/50 ${railPosition}`}
        >
          {/* Rail tab (always visible handle) */}
          <button
            type="button"
            aria-expanded={open}
            aria-controls={`ghost-panel-${side}`}
            onClick={onToggle}
            className={`relative z-40 flex min-h-[6rem] w-9 shrink-0 items-center justify-center border border-masterpiece-border bg-masterpiece-ghost ${rounded} px-1 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-200 backdrop-blur-md transition-colors hover:bg-slate-800/70 hover:text-white ${borderSide}`}
          >
            <span className="inline-block rotate-90 whitespace-nowrap">{railLabel}</span>
          </button>

          {/* Panel sheet */}
          <div
            id={`ghost-panel-${side}`}
            className={`max-w-[min(22rem,calc(100vw-4rem))] border-y border-masterpiece-border bg-masterpiece-surface/95 backdrop-blur-md transition-transform duration-200 ease-out ${borderSide} w-72 sm:w-80 ${panelShift}`}
          >
            <div className="flex h-full flex-col overflow-hidden border-masterpiece-border/60">
              <div className="border-b border-masterpiece-border px-4 py-3">
                <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                  {title}
                </h2>
                {subtitle ? (
                  <p className="mt-2 text-[11px] leading-relaxed tracking-tight text-slate-400">
                    {subtitle}
                  </p>
                ) : null}
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
