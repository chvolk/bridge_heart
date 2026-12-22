// Trusted local smoke test only. Never pass a generated mod or an existing profile.
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, readFile, readdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { setTimeout as pause } from "node:timers/promises";
import { once } from "node:events";
import path from "node:path";
import assert from "node:assert/strict";
import { parseCosmoteer } from "../src/tools/cosmoteer.js";
import { readGpu } from "./telemetry.js";
import { version } from "../src/tools/files.js";

if (process.platform !== "win32") throw Error("Windows Cosmoteer installation required");
const game =
  process.env.BH_COSMOTEER_DIR ??
  path.join(process.env["ProgramFiles(x86)"]!, "Steam", "steamapps", "common", "Cosmoteer");
if (!path.isAbsolute(game)) throw Error("Specify the absolute game directory");
const source = await readFile("examples/modding/pocket_yard/mod.rules", "utf8");
const mod = parseCosmoteer(source);
assert.equal(mod.id, "bridge.pocket_yard");
assert.deepEqual(mod.targets, [
  { target: "<ships/base_ship.rules>", fields: ["MaxBorders"], grid: { width: 80, height: 80 } },
]);
const base = await readFile(path.join(game, "Data/ships/base_ship.rules"), "utf8");
assert.match(
  base,
  /MaxBorders\s*\{\s*Left\s*=\s*-60\s+Right\s*=\s*60\s+Top\s*=\s*-60\s+Bottom\s*=\s*60\s*\}/,
);
const root = await mkdtemp(path.join(tmpdir(), "bridge-cosmoteer-"));
const save = path.join(root, "save"),
  cache = path.join(root, "cache"),
  dir = path.join(save, "Mods", "pocket_yard");
const samples = [];
try {
  await mkdir(dir, { recursive: true });
  await mkdir(cache);
  await writeFile(path.join(dir, "mod.rules"), source, { flag: "wx" });
  await writeFile(
    path.join(save, "settings.rules"),
    "GameSettings { EnabledMods [" + JSON.stringify(dir.replaceAll("\\", "/")) + "] }",
    { flag: "wx" },
  );
  const cwd = path.join(game, "Bin");
  const proc = spawn(
    path.join(cwd, "Cosmoteer.exe"),
    [
      "--nosteam",
      "--no-audio",
      "--rootsavepath",
      save,
      "--rootcachepath",
      cache,
      "--caption",
      "BridgePocketYardSmoke",
    ],
    { cwd, windowsHide: true, stdio: "ignore" },
  );
  await once(proc, "spawn");
  const exit = once(proc, "exit");
  try {
    const start = Date.now();
    while (Date.now() - start < 180000) {
      await pause(2000);
      if (proc.exitCode !== null || proc.signalCode !== null) throw Error("Game exited before loading");
      const logs = path.join(save, "Logs");
      const name = (await readdir(logs).catch(() => [])).find((n) => n.endsWith(".txt"));
      if (!name) continue;
      const text = await readFile(path.join(logs, name), "utf8");
      const gpu = await readGpu().catch(() => null);
      if (gpu) samples.push(gpu);
      if (/DeserializeException|RulesException|Exception loading|Error loading/i.test(text))
        throw Error("Game reported a loading error");
      const elapsed = text.match(/Loaded game data in ([\d.]+) seconds/);
      if (!elapsed) continue;
      const build = text.match(/Cosmoteer version (\S+)/)?.[1];
      assert.ok(build && mod.compatible.includes(build), "Game version outside declared coverage");
      assert.match(text, /\[User Folder\] - bridge\.pocket_yard \(1\.0\.0\)/);
      assert.equal(await readFile(path.join(game, "Data/ships/base_ship.rules"), "utf8"), base);
      console.log(
        JSON.stringify(
          {
            build,
            mod: mod.id,
            sha256: version(source),
            dataSeconds: Number(elapsed[1]),
            cacheWarnings: (text.match(/System\.IO\.IOException/g) ?? []).length,
            scope: "loader only",
            localGpu: samples,
          },
          null,
          2,
        ),
      );
      break;
    }
    if (Date.now() - start >= 180000) throw Error("Cosmoteer load timed out");
  } finally {
    if (proc.exitCode === null && proc.signalCode === null) proc.kill();
    await exit;
  }
} finally {
  // This directory was created by this test and never contains user saves.
  await rm(root, { recursive: true, force: true, maxRetries: 4 });
}
