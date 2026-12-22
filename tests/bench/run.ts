import { readFileSync, readdirSync } from "node:fs";
import { version } from "../../src/tools/files.js";
import { report } from "./report.js";
import { readFile, rename } from "node:fs/promises";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { coderProfiles, detectServer, sampling, type CoderTrial } from "../../src/api/client.js";
import { stackCases } from "./stack.js";
import { journeys } from "../lab/capstone.js";
import { imageId, isolated } from "../../src/tools/lab.js";
import { cases } from "./cases.js";
import { trial, type Result } from "./trial.js";
const { values } = parseArgs({
  options: {
    model: { type: "string" },
    resume: { type: "string" },
    report: { type: "string", multiple: true },
    mode: { type: "string", default: "both" },
    cases: { type: "string" },
    repeat: { type: "string", default: "1" },
    timeout: { type: "string", default: "600" },
    list: { type: "boolean" },
    "sampling-pair": { type: "boolean" },
  },
});
if (values.report) {
  const runs: Result[] = [];
  for (const file of values.report) runs.push(...JSON.parse(await readFile(file, "utf8")));
  console.log(report(runs));
  process.exit(0);
}
if (values.list) {
  for (const c of [...cases, ...stackCases, ...journeys]) console.log(c.id, c.task);
  process.exit(0);
}
const mode = values.mode,
  repeats = Number(values.repeat),
  timeout = Number(values.timeout);
if (
  !["both", "team", "single", "auto", "compare"].includes(mode) ||
  !Number.isInteger(repeats) ||
  repeats < 1 ||
  repeats > 100 ||
  !Number.isInteger(timeout) ||
  timeout < 1 ||
  timeout > 7200
)
  throw Error("Expected --mode both|team|single|auto|compare --repeat 1..100 --timeout 1..7200");
const selected =
  values.cases === "journeys"
    ? journeys
    : values.cases === "stack"
      ? stackCases
      : values.cases
        ? values.cases.split(",").map((id) => {
            const c = [...cases, ...stackCases, ...journeys].find((t) => t.id === id);
            if (!c) throw Error("Unknown case " + id);
            return c;
          })
        : cases;
if (new Set(selected).size !== selected.length) throw Error("Duplicate case");
const requiresLab = selected.some(
  (c) =>
    journeys.includes(c) || (stackCases.includes(c) && c.writable.some((f) => /\.(?:sql|py|mjs)$/.test(f))),
);
let image;
if (requiresLab) {
  image = await imageId();
  await isolated(
    "import os; assert os.getuid()==999 and set(os.listdir('/sys/class/net'))=={'lo'} and not os.path.exists('/var/run/docker.sock')",
    {},
  );
}
const server = await detectServer(values.model || process.env.BH_MODEL);
const paired = !!values["sampling-pair"];
if (
  paired &&
  (mode !== "auto" ||
    server.model !== "qwen3-coder" ||
    process.env.BH_CODER_PROFILE ||
    process.env.BH_TEMPERATURE !== undefined ||
    process.env.BH_SPECIALIST_TEMPERATURE !== undefined)
)
  throw Error(
    "Use --model qwen3-coder --mode auto and unset temperature/profile overrides for --sampling-pair.",
  );
const seeds = Array.from({ length: repeats }, (_, i) => 101 + i * 101);
function profiles(n: number, i: number): (CoderTrial | undefined)[] {
  if (!paired) return [undefined];
  const plans: CoderTrial[] = [
    { profile: "baseline", seed: seeds[n - 1] },
    { profile: "qwen", seed: seeds[n - 1] },
  ];
  return (n + i) % 2 ? plans : plans.reverse();
}
const folder =
  ".bridge-bench/" + new Date().toISOString().replaceAll(":", "-") + "-" + randomUUID().slice(0, 6);

const sources = [
  "package-lock.json",
  "package.json",
  ...["src", "tests", "examples"].flatMap((d) =>
    readdirSync(d, { recursive: true, encoding: "utf8" })
      .filter((f) => /\.(ts|js|cjs|py|css|html|json|rules|lua|conf)$|Dockerfile$/.test(f))
      .map((f) => d + "/" + f),
  ),
].sort();
const revision = version(sources.map((f) => f + version(readFileSync(f, "utf8"))).join("\n"));
const manifest = {
  image,
  revision,
  sampling: sampling(server.model),
  parallelReviews: process.env.BH_PARALLEL_REVIEWS !== "0",
  karenLock: process.env.BH_KAREN_LOCK === "1",
  node: process.version,
  ...(paired ? { seeds, coderProfiles } : {}),
  order: "alternate",
  model: server.model,
  context: server.contextWindow,
  mode,
  repeats,
  timeout,
  selected: selected.map((c) => c.id),
};
const results: Result[] = [];
if (values.resume) {
  const previous = values.resume;
  const prior = JSON.parse(await readFile(previous + "/manifest.json", "utf8"));
  if (JSON.stringify(prior) !== JSON.stringify(manifest))
    throw Error("Resume requires matching sources, model, budget and cases");
  const saved = JSON.parse(await readFile(previous + "/results.json", "utf8"));
  for (const r of saved) {
    if (
      !selected.some((c) => c.id === r.id) ||
      r.revision !== revision ||
      !profiles(r.repeat, 0).some(
        (p) => JSON.stringify(r.sampling) === JSON.stringify(sampling(server.model, p)),
      ) ||
      r.model !== server.model ||
      r.context !== server.contextWindow ||
      r.timeout !== timeout * 1000 ||
      r.repeat < 1 ||
      r.repeat > repeats ||
      !Number.isInteger(r.repeat) ||
      !(mode === "compare" ? ["auto", "team"] : mode === "both" ? ["single", "team"] : [mode]).includes(
        r.mode,
      )
    )
      throw Error("Invalid trial in resume file");
    if (!r.infrastructure) results.push(r);
  }
  report(results);
}
await mkdir(folder, { recursive: true });
console.log(server.model, folder);
await writeFile(folder + "/manifest.json", JSON.stringify(manifest, null, 2));
async function save() {
  await writeFile(folder + "/results.tmp", JSON.stringify(results, null, 2));
  await rename(folder + "/results.tmp", folder + "/results.json");
  await writeFile(folder + "/report.md", report(results));
}
await save();
for (let n = 1; n <= repeats; n++)
  for (const [i, c] of selected.entries()) {
    const order: Result["mode"][] =
      mode === "compare" ? ["auto", "team"] : mode === "both" ? ["single", "team"] : [mode as Result["mode"]];
    if ((n + i) % 2 === 0) order.reverse();
    for (const m of order)
      for (const plan of profiles(n, i)) {
        if (
          results.some(
            (r) =>
              r.id === c.id &&
              r.mode === m &&
              r.repeat === n &&
              (!plan || r.sampling.profile === plan.profile),
          )
        )
          continue;
        console.log("Running", c.id, m, n, plan ?? "");
        if (journeys.includes(c)) {
          c.capture = async (images) => {
            for (const [tag, encoded] of Object.entries(images)) {
              if (!/^(before|after)-(390|768|1440)$/.test(tag)) throw Error("Unknown screenshot");
              const bytes = Buffer.from(encoded, "base64");
              if (
                bytes.length > 800000 ||
                bytes.readUInt32BE() !== 0x89504e47 ||
                bytes.readUInt32BE(16) > 1920 ||
                bytes.readUInt32BE(20) > 5000
              )
                throw Error("Invalid screenshot");
              await writeFile(
                folder +
                  "/" +
                  c.id +
                  "-" +
                  m +
                  "-" +
                  n +
                  "-" +
                  (plan ? plan.profile + "-" : "") +
                  tag +
                  ".png",
                bytes,
                {
                  flag: "wx",
                },
              );
            }
          };
        }
        const row = await trial(c, m, server, timeout * 1000, n, undefined, revision, plan);
        results.push(row);
        console.log(
          row.passed ? "PASS" : "FAIL",
          row.seconds + "s",
          row.usage,
          JSON.stringify(row.results),
          JSON.stringify(row.stopped),
        );
        await save();
      }
  }
console.log(report(results));
if (results.some((r) => !r.passed)) process.exitCode = 1;
