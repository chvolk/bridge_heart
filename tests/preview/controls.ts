// Offline controls require the same trusted fixture profile and prepared image as the live trial.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { snapshot, preview, settings } from "./project.js";

const [root, profile] = process.argv.slice(2);
const config = settings.parse(JSON.parse(await readFile(profile, "utf8")));
const app = await snapshot(root, config);
assert.equal(app.spaces.length, 1, "Controls require one Vite workspace");
const check = (options: typeof config, width: number) =>
  preview(app, options, app.spaces[0], config.route, width, undefined, false);
const positive = await check(config, 390);
assert.deepEqual(positive.failures, []);
assert.equal(positive.path, config.route);
assert.ok(positive.css);
if (config.disclosure) assert.ok(positive.disclosureChecked);
console.log("PASS mobile preview and fixtures");
const negative = await check(
  {
    ...config,
    required: [...config.required, "/api/never-requested"],
    emptyText: "missing-control-" + Date.now(),
  },
  1366,
);
assert.ok(negative.failures.some((f) => f.includes("Expected fixture not served")));
assert.ok(negative.failures.some((f) => f.includes("empty state absent")));
console.log("PASS 200 response with missing UI and unused fixture rejected");
