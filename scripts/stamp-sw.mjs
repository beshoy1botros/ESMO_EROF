/**
 * stamp-sw.mjs — puts a per-release build id into the service worker.
 *
 * The worker names its build caches after this id, so every deployment gets
 * fresh cache names and the worker's activate handler can tell which caches
 * belong to an older release and delete them.
 *
 * Runs as `postbuild`, after `react-router build` has copied public/sw.js
 * into the client output.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const TOKEN = "__SW_BUILD_VERSION__";

const candidates = [
  join(process.cwd(), "build", "client", "sw.js"),
  join(process.cwd(), "build", "sw.js"),
  join(process.cwd(), "dist", "sw.js"),
];

const swPath = candidates.find((p) => existsSync(p));

if (!swPath) {
  console.error(
    `[stamp-sw] could not find the built sw.js (looked in: ${candidates.join(", ")})`,
  );
  process.exit(1);
}

function buildId() {
  const fromVercel = process.env.VERCEL_GIT_COMMIT_SHA;
  if (fromVercel) return fromVercel.slice(0, 12);

  try {
    return execFileSync("git", ["rev-parse", "--short=12", "HEAD"], {
      encoding: "utf8",
    }).trim();
  } catch {
    /* no git available */
  }

  return Date.now().toString(36);
}

const version = buildId();
const source = readFileSync(swPath, "utf8");

if (!source.includes(TOKEN)) {
  console.error(`[stamp-sw] ${swPath} has no ${TOKEN} placeholder`);
  process.exit(1);
}

writeFileSync(swPath, source.split(TOKEN).join(version), "utf8");
console.log(`[stamp-sw] ${swPath} → build version ${version}`);
