/**
 * Dev-only middleware: append switchboard log + serve Delicious markdown summaries +
 * hive personality dossiers under `<engine>/agent-hive/personalities`.
 */

import fs from "node:fs";
import path from "node:path";

const DELICIOUS_FOLDER = "delicious-catering";
const PERSONALITIES_SUB = path.join("agent-hive", "personalities");
const ALLOWED_SLUG = /^[a-z][a-z0-9_]{0,62}$/;
const SWITCHBOARD_TAIL_MAX = 80;

function nowStampDash() {
  const d = new Date();
  return d.toLocaleString("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function resolveEngineRoot(opsDir) {
  const raw = process.env.VITE_ENGINE_ROOT || process.env.NBS_ENGINE_ROOT;
  if (raw && String(raw).trim()) return path.resolve(String(raw).trim());
  return path.resolve(opsDir, "..");
}

/** Primary ops workspace: `delicious-catering` under engine unless overridden. */
export function resolvePrimaryOperationalRoot(engineRoot) {
  const raw =
    process.env.VITE_PRIMARY_OPS_ROOT ||
    process.env.NBS_PRIMARY_OPS_ROOT ||
    "";
  if (raw && String(raw).trim()) return path.resolve(String(raw).trim());
  return path.join(engineRoot, DELICIOUS_FOLDER);
}

function resolveSwitchboardPath(engineRoot) {
  const configured = process.env.VITE_SWITCHBOARD_LOG || "";
  if (configured && String(configured).trim())
    return path.resolve(String(configured).trim());
  return path.join(engineRoot, "nbs-switchboard", "agent_logs.json");
}

function resolvePersonalityPath(engineRoot, slug) {
  return path.join(engineRoot, PERSONALITIES_SUB, `${slug}.md`);
}

function appendSwitchboard(engineRoot, task, resource = "NBS_MASTERPIECE_OPS/AppShell.jsx", extra = {}) {
  const logPath = resolveSwitchboardPath(engineRoot);
  const entry = {
    timestamp: nowStampDash(),
    agent: "Dash",
    task,
    resource,
    visited_sites: [],
    ...extra,
  };
  try {
    let data = [];
    if (fs.existsSync(logPath)) {
      const raw = fs.readFileSync(logPath, "utf8");
      const parsed = JSON.parse(raw);
      data = Array.isArray(parsed) ? parsed : [];
    }
    data.push(entry);
    fs.mkdirSync(path.dirname(logPath), { recursive: true });
    fs.writeFileSync(logPath, JSON.stringify(data, null, 2), "utf8");
    return { ok: true, logPath };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

function readSwitchboardTail(engineRoot, limit, hint) {
  const logPath = resolveSwitchboardPath(engineRoot);
  const cap = Math.min(
    Math.max(1, Number(limit) || 24),
    SWITCHBOARD_TAIL_MAX,
  );
  let data = [];
  try {
    if (fs.existsSync(logPath)) {
      const raw = fs.readFileSync(logPath, "utf8");
      const parsed = JSON.parse(raw);
      data = Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    return { ok: false, entries: [], error: "read_parse_failed", logPath };
  }
  const h = hint && String(hint).trim().toLowerCase();
  let slice = data;
  if (h) {
    slice = data.filter((row) => {
      try {
        const blob = `${JSON.stringify(row)}`.toLowerCase();
        return blob.includes(h);
      } catch {
        return false;
      }
    });
  }
  const tail = slice.slice(-cap);
  return { ok: true, entries: tail, logPath };
}

function personalityPayload(engineRoot, slugRaw) {
  const slug = String(slugRaw || "").trim().toLowerCase();
  if (!ALLOWED_SLUG.test(slug)) {
    return { ok: false, error: "invalid_slug", slug };
  }
  const abs = resolvePersonalityPath(engineRoot, slug);
  try {
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      return { ok: false, error: "missing_file", slug, path: abs };
    }
    const content = fs.readFileSync(abs, "utf8");
    return {
      ok: true,
      slug,
      displayName:
        slug === "legal_eagle"
          ? "Legal Eagle"
          : slug === "harbor_master"
            ? "DCE Harbor Master"
            : slug === "scout"
              ? "Scout"
              : slug === "concierge"
                ? "NBS Concierge"
                : slug.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      path: abs,
      content,
    };
  } catch (e) {
    return {
      ok: false,
      slug,
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

const IGNORE_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  "coverage",
]);

function collectMarkdownRecursive(rootDir, acc, depth = 0) {
  if (depth > 12 || !fs.existsSync(rootDir)) return;
  let entries = [];
  try {
    entries = fs.readdirSync(rootDir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    const p = path.join(rootDir, ent.name);
    if (ent.isDirectory()) {
      if (IGNORE_DIRS.has(ent.name)) continue;
      collectMarkdownRecursive(p, acc, depth + 1);
    } else if (ent.isFile() && ent.name.toLowerCase().endsWith(".md")) {
      try {
        const stat = fs.statSync(p);
        acc.push({ abs: p, mtime: stat.mtimeMs });
      } catch {
        /* skip */
      }
    }
  }
}

function intelligencePayload(engineRoot) {
  const primaryRoot = resolvePrimaryOperationalRoot(engineRoot);
  const acc = [];
  if (fs.existsSync(primaryRoot) && fs.statSync(primaryRoot).isDirectory()) {
    collectMarkdownRecursive(primaryRoot, acc);
  }
  acc.sort((a, b) => b.mtime - a.mtime);
  const top = acc.slice(0, 24);
  const files = [];
  const maxChars = 48_000;
  for (const { abs } of top) {
    try {
      const stat = fs.statSync(abs);
      let content = fs.readFileSync(abs, "utf8");
      if (content.length > maxChars)
        content = content.slice(0, maxChars) + "\n\n… (truncated)";
      files.push({
        name: path.basename(abs),
        relPath: path.relative(primaryRoot, abs).split(path.sep).join("/"),
        mtimeIso: new Date(stat.mtimeMs).toISOString(),
        content,
      });
    } catch {
      /* skip */
    }
  }
  return {
    primaryOperationalRoot: primaryRoot,
    primaryOpsDisplayName:
      path.basename(primaryRoot).toLowerCase() === DELICIOUS_FOLDER
        ? "Delicious Catering & Events"
        : path.basename(primaryRoot),
    deliciousRoot: primaryRoot,
    deliciousExists:
      fs.existsSync(primaryRoot) && fs.statSync(primaryRoot).isDirectory(),
    files,
  };
}

function opsHealth(engineRoot) {
  const primaryRoot = resolvePrimaryOperationalRoot(engineRoot);
  const switchboard = resolveSwitchboardPath(engineRoot);
  let engineRootReachable = false;
  let primaryOpsExists = false;
  try {
    engineRootReachable =
      fs.existsSync(engineRoot) && fs.statSync(engineRoot).isDirectory();
    primaryOpsExists =
      engineRootReachable &&
      fs.existsSync(primaryRoot) &&
      fs.statSync(primaryRoot).isDirectory();
  } catch {
    engineRootReachable = false;
    primaryOpsExists = false;
  }

  let switchboardWritable = false;
  try {
    fs.mkdirSync(path.dirname(switchboard), { recursive: true });
    fs.accessSync(path.dirname(switchboard), fs.constants.W_OK);
    switchboardWritable = true;
  } catch {
    switchboardWritable = false;
  }
  return {
    engineRoot,
    primaryOperationalRoot: primaryRoot,
    engineRootReachable,
    deliciousExists: primaryOpsExists,
    primaryOpsExists,
    switchboardWritable,
  };
}

function parseQuery(fullUrl) {
  const q = fullUrl.indexOf("?");
  if (q < 0) return new URLSearchParams();
  return new URLSearchParams(fullUrl.slice(q + 1));
}

/** @param {{ opsDir: string }} opts */
export function masterpieceDevMiddleware({ opsDir }) {
  /** @type {import('connect').NextHandleFunction} */
  return function masterpieceApi(req, res, next) {
    const rawUrl = req.url || "";
    if (!rawUrl.startsWith("/api/masterpiece")) {
      next();
      return;
    }

    const url = rawUrl.split("?")[0] || rawUrl;
    const engineRoot = resolveEngineRoot(opsDir);

    if (req.method === "GET" && url.startsWith("/api/masterpiece/intelligence")) {
      const body = JSON.stringify(intelligencePayload(engineRoot));
      res.setHeader("Content-Type", "application/json");
      res.end(body);
      return;
    }

    if (req.method === "GET" && url.startsWith("/api/masterpiece/health")) {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(opsHealth(engineRoot)));
      return;
    }

    if (req.method === "GET" && url.startsWith("/api/masterpiece/personality")) {
      const sp = parseQuery(rawUrl);
      const slug = sp.get("slug") || "";
      const body = personalityPayload(engineRoot, slug);
      res.setHeader("Content-Type", "application/json");
      if (!body.ok) res.statusCode = body.error === "missing_file" ? 404 : 400;
      res.end(JSON.stringify(body));
      return;
    }

    if (req.method === "GET" && url.startsWith("/api/masterpiece/switchboard-tail")) {
      const sp = parseQuery(rawUrl);
      const limit = Number(sp.get("limit") || 24);
      const hint = sp.get("hint") || "";
      const body = readSwitchboardTail(engineRoot, limit, hint);
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(body));
      return;
    }

    if (req.method === "POST" && url.startsWith("/api/masterpiece/command")) {
      let raw = "";
      req.on("data", (ch) => {
        raw += ch;
      });
      req.on("end", () => {
        try {
          const parsed = JSON.parse(raw || "{}");
          const message = String(parsed.message ?? parsed.text ?? "").trim();
          if (!message) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: "empty_message" }));
            return;
          }
          const truncated = message.slice(0, 8000);
          const ingest = parsed.ingest != null ? parsed.ingest : parsed.command_lane;
          const directive =
            parsed.directive != null
              ? String(parsed.directive).slice(0, 2000)
              : "";
          const targetAgents = Array.isArray(parsed.target_agents)
            ? parsed.target_agents.map((x) => String(x).slice(0, 64)).slice(0, 12)
            : [];
          const hardwareHint = parsed.hardware_hint != null
            ? String(parsed.hardware_hint).slice(0, 500)
            : "";

          const extra = {
            command_ingest: ingest != null ? String(ingest).slice(0, 256) : undefined,
            directive: directive || undefined,
            target_agents: targetAgents.length ? targetAgents : undefined,
            hardware_hint: hardwareHint || undefined,
            raw_command: truncated,
            source_surface: "NBS_MASTERPIECE_OPS_react_global_command",
          };

          Object.keys(extra).forEach((k) => extra[k] === undefined && delete extra[k]);

          const out = appendSwitchboard(
            engineRoot,
            `Global command (React OPS): ${truncated}`,
            "NBS_MASTERPIECE_OPS/global-command",
            extra,
          );
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(out));
        } catch (e) {
          res.statusCode = 500;
          res.end(JSON.stringify({ ok: false, error: String(e) }));
        }
      });
      return;
    }

    next();
  };
}
