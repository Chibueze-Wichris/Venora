#!/usr/bin/env node
/**
 * Generate TypeScript types from the FastAPI OpenAPI schema.
 *
 * The board's first rule: types are a contract, not documentation. Running the
 * generator against a *live* API means the client types describe the API that
 * actually exists, so a field the server added or renamed shows up as a
 * TypeScript error in this repo instead of as `undefined` in a browser.
 *
 *   node scripts/generate-api-types.mjs           # write lib/api/schema.d.ts
 *   node scripts/generate-api-types.mjs --check   # fail if it would change
 *
 * Source of truth order:
 *   1. VENORA_API_ORIGIN, if set (a running API, local or deployed)
 *   2. api/openapi.json, committed as a snapshot for CI and offline builds
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outFile = resolve(root, "lib/api/schema.d.ts");
const snapshot = resolve(root, "api/openapi.json");
const check = process.argv.includes("--check");
const origin = process.env.VENORA_API_ORIGIN;

const schemaPath = origin ? `${origin.replace(/\/$/, "")}/openapi.json` : snapshot;

if (origin) {
  const response = await fetch(schemaPath);
  if (!response.ok) {
    console.error(`Could not read OpenAPI from ${schemaPath}: ${response.status}`);
    process.exit(1);
  }
  const live = await response.json();
  if (check) {
    // Compare a normalised projection: title and version drift constantly,
    // paths and component schemas are what would break a caller.
    const previous = JSON.parse(readFileSync(snapshot, "utf8"));
    const a = JSON.stringify({ paths: live.paths, schemas: live.components?.schemas });
    const b = JSON.stringify({ paths: previous.paths, schemas: previous.components?.schemas });
    if (a !== b) {
      console.error("API contract drift: the live schema differs from api/openapi.json.");
      console.error("Run `npm run api:types` to regenerate and commit the result.");
      process.exit(1);
    }
    console.log("API contract unchanged.");
    process.exit(0);
  }
  writeFileSync(snapshot, `${JSON.stringify(live, null, 2)}\n`);
  console.log(`Updated snapshot from ${schemaPath}`);
} else if (!existsSync(snapshot)) {
  console.error(
    `No ${snapshot} and no VENORA_API_ORIGIN. Start the API and re-run, or commit a snapshot.`,
  );
  process.exit(1);
}

const banner = `/**
 * GENERATED FILE — do not edit by hand.
 * Source: ${origin ? schemaPath : "api/openapi.json"}
 * Regenerate: npm run api:types
 *
 * These types are the seam between FastAPI and Next. If a field here is wrong,
 * the API changed and the build should fail — which is the point.
 */
`;

// Write to a temp file, not /dev/stdout: the CLI opens its output path directly
// and /dev/stdout is not seekable on every platform (it fails with ENXIO here).
const tmpOut = resolve(root, "lib/api/.schema.tmp.d.ts");
execFileSync("npx", ["--yes", "openapi-typescript@7", snapshot, "--output", tmpOut], {
  cwd: root,
  stdio: "inherit",
});
const generated = readFileSync(tmpOut, "utf8");
rmSync(tmpOut, { force: true });

const next = `${banner}${generated}`;

if (check) {
  const current = existsSync(outFile) ? readFileSync(outFile, "utf8") : "";
  if (current !== next) {
    console.error("lib/api/schema.d.ts is stale. Run `npm run api:types`.");
    process.exit(1);
  }
  console.log("Generated API types are up to date.");
} else {
  writeFileSync(outFile, next);
  console.log(`Wrote ${outFile}`);
}
