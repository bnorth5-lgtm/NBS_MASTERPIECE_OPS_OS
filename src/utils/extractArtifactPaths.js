const EXT_PATTERN =
  "png|jpeg|jpg|webp|gif|svg|mp4|mov|wav|mp3|pdf|csv|json|md|tsx?|jsx?|zip|hdr|exr";

/**
 * Lightweight heuristics: pull plausible local file paths from assistant text after a run.
 */
export function extractArtifactPaths(text) {
  if (!text || typeof text !== "string") return [];

  const found = new Set();

  const push = (raw) => {
    const trimmed = raw.replace(/^[`'(["]+|[\]`'")\]]+$/g, "").trim();
    if (trimmed.length < 4 || trimmed.length > 520) return;
    if (/^https?:\/\//i.test(trimmed)) return;
    if (trimmed.includes("\n")) return;
    found.add(trimmed);
  };

  const extRe = new RegExp(`\\.(?:${EXT_PATTERN})$`, "i");

  const winMatches = text.matchAll(
    /\b[A-Za-z]:(?:\\[^\\/:*?"<>|\r\n]+)+\.[^\s\\/]+/gi,
  );
  for (const m of winMatches) {
    if (extRe.test(m[0])) push(m[0]);
  }

  const unixMatches = text.matchAll(
    /(?:\/|\.\/)?(?:[\w.-]+\/)+[\w.-]+\.[a-z0-9]{2,12}\b/gi,
  );
  for (const m of unixMatches) {
    const s = m[0];
    if (extRe.test(s)) push(s.startsWith("//") ? s.slice(1) : s);
  }

  const writtenPhrase =
    "(?:" +
    "saved to|wrote to|written to|file at|output(?: file)?:" +
    ")\\s+" +
    "[:`'\"]?([^\\s`'\"]+\\.(?:" +
    EXT_PATTERN +
    "))";

  const written = text.matchAll(new RegExp(writtenPhrase, "gi"));
  for (const m of written) {    if (m[1]) push(m[1]);
  }

  return [...found];
}

export function basenamePath(p) {
  const normalized = p.replace(/\\/g, "/");
  const parts = normalized.split("/");
  return parts[parts.length - 1] || normalized;
}
