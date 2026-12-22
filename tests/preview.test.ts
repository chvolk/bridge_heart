import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { eligible, settings, snapshot, preview } from "./preview/project.js";
import { imageId } from "../src/tools/lab.js";

const fixture = {
  roots: ["web"],
  heading: "Inbox",
  target: "Inbox",
  route: "/inbox/",
  mocks: { "/api/inbox": [] },
  required: ["/api/inbox"],
};
test("preview restricts offline inputs, image selection and route syntax", async () => {
  for (const file of [
    "web/.env",
    "src/secrets.ts",
    "src/secrets/key.ts",
    "src/secrets/config.js",
    "src/data/users.ts",
    "src/tests/one.ts",
    "src/fixtures/db.ts",
    "src/mocks/staff.js",
    "src/../file.ts",
    "web/src/db.sql",
    "web/src/records.json",
    "web/src/secret.key",
    "C:\\file.ts",
    "/src/file.js",
  ])
    assert.equal(eligible(file), false, file);
  assert.ok(eligible("web/src/app.tsx"));
  for (const invalid of [
    { route: "//other" },
    { route: "/../../x" },
    { assets: ["/tmp/x.css"] },
    { roots: ["../a"] },
  ])
    assert.equal(settings.safeParse({ ...fixture, ...invalid }).success, false);
  await assert.rejects(imageId("--privileged"), /Unknown/);
});
test("browser-only source stays out of model reads and bad plans cannot launch", async (t) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "bridge-fixture-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "web/src"), { recursive: true });
  for (const [file, body] of Object.entries({
    "package.json": "{}",
    "package-lock.json": "{}",
    "web/package.json": '{"scripts":{"dev":"vite"}}',
    "web/src/route.ts": "export const route='/inbox/'",
    "web/src/Inbox.tsx": "private fixture content",
    "web/src/.env": "ignored",
    "web/src/data.csv": "ignored",
  }))
    await writeFile(path.join(root, file), body);
  const config = settings.parse({ ...fixture, readable: ["web/src/route.ts"] });
  const app = await snapshot(root, config);
  assert.equal(app.visible.size, 3);
  assert.ok(!Object.hasOwn(app.files, "web/src/.env"));
  assert.ok(!Object.hasOwn(app.files, "web/src/data.csv"));
  assert.ok(Object.hasOwn(app.files, "web/src/Inbox.tsx"));
  await assert.rejects(
    app.workspace.read(path.join(app.virtualRoot, "web/src/Inbox.tsx")),
    /Readable siblings: web\/src\/route.ts/,
  );
  await assert.rejects(app.workspace.publish("write", null, "x"), /Read-only/);
  await assert.rejects(preview(app, config, "web;sh", "/inbox/", 390), /workspace/);
  await assert.rejects(preview(app, config, "web", "/settings", 390), /requested page/);
});
