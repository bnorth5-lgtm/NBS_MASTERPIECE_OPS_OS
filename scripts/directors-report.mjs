/**
 * Director's Report — aggregates a 6-hour ops snapshot for NBS MASTERPIECE.
 * Writes JSON under ./reports/ and logs an entry to ../nbs-switchboard/agent_logs.json.
 *
 * Usage: node scripts/directors-report.mjs
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
const reportsDir = join(root, "reports");
const outPath = join(
  reportsDir,
  `directors-report-${new Date().toISOString().replace(/[:]/g, "-")}.json`,
);

mkdirSync(reportsDir, { recursive: true });

const payload = {
  kind: "directors_report",
  generatedAt: new Date().toISOString(),
  project: "MASTERPIECE OS OPS",
  recipient: "northbusinessservices@gmail.com",
  cadenceHours: 6,
  notes: [
    "Brave Shield: in-app meter ($5 / 1k units per 6h browser cycle) — see Vibe Prompt bar.",
    "Dash GM tracks OpenClaw on http://127.0.0.1:18789 — do not disable that gateway.",
  ],
  host: {
    pid: process.pid,
    node: process.version,
    cwd: process.cwd(),
  },
};

writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, "utf8");

const agentLog = join(root, "..", "nbs-switchboard", "agent_logs.json");

if (existsSync(agentLog)) {
  try {
    const raw = readFileSync(agentLog, "utf8");
    const logs = JSON.parse(raw);
    if (Array.isArray(logs)) {
      logs.push({
        timestamp: new Date().toLocaleString(),
        agent: "Dash",
        task: `Director's Report archived (${outPath.replace(`${root}\\`, "").replace(`${root}/`, "")})`,
        resource: "NBS_MASTERPIECE_OPS/scripts/directors-report.mjs",
        visited_sites: [],
      });
      writeFileSync(agentLog, `${JSON.stringify(logs, null, 2)}\n`, "utf8");
    }
  } catch {
    /* keep report even if log rotation fails */
  }
}

// eslint-disable-next-line no-console
console.log(`Director's report written to ${outPath}`);
