const STORAGE = "nbs.ops.braveShield.v1";
const CYCLE_MS = 6 * 60 * 60 * 1000;
export const BRAVE_MAX_UNITS = 1000;
export const BRAVE_CAP_USD = 5;

function load() {
  try {
    const raw = localStorage.getItem(STORAGE);
    if (!raw) return { cycleStart: Date.now(), unitsUsed: 0 };
    const d = JSON.parse(raw);
    if (!d || typeof d.cycleStart !== "number") {
      return { cycleStart: Date.now(), unitsUsed: 0 };
    }
    return {
      cycleStart: d.cycleStart,
      unitsUsed: typeof d.unitsUsed === "number" ? d.unitsUsed : 0,
    };
  } catch {
    return { cycleStart: Date.now(), unitsUsed: 0 };
  }
}

function save(rec) {
  localStorage.setItem(STORAGE, JSON.stringify(rec));
}

function currentRecord() {
  const now = Date.now();
  let rec = load();
  if (now - rec.cycleStart >= CYCLE_MS) {
    rec = { cycleStart: now, unitsUsed: 0 };
    save(rec);
  }
  return rec;
}

export function getBraveShieldEnabled() {
  try {
    const raw = localStorage.getItem("nbs.ops.braveShield.enabled");
    if (raw === null) return true;
    return raw === "1" || raw === "true";
  } catch {
    return true;
  }
}

export function setBraveShieldEnabled(on) {
  localStorage.setItem("nbs.ops.braveShield.enabled", on ? "1" : "0");
}

export function getBraveBudgetSnapshot() {
  const rec = currentRecord();
  const remaining = Math.max(0, BRAVE_MAX_UNITS - rec.unitsUsed);
  const unitCostUsd = BRAVE_CAP_USD / BRAVE_MAX_UNITS;
  return {
    used: rec.unitsUsed,
    remaining,
    maxUnits: BRAVE_MAX_UNITS,
    capUsd: BRAVE_CAP_USD,
    approxSpendUsd: rec.unitsUsed * unitCostUsd,
    cycleEndsAt: rec.cycleStart + CYCLE_MS,
  };
}

export function consumeBraveUnit() {
  const now = Date.now();
  const rec = currentRecord();
  if (rec.unitsUsed >= BRAVE_MAX_UNITS) {
    return { ok: false, ...getBraveBudgetSnapshot() };
  }
  const next = { ...rec, unitsUsed: rec.unitsUsed + 1 };
  save(next);
  return { ok: true, ...getBraveBudgetSnapshot() };
}
