import { pageText } from "../src/tools/webFetch.js";
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { approvalKey, approvalScope } from "../src/approvals.js";
import { listDirectory, parseListing } from "../src/tools/listing.js";
import { gitInspect } from "../src/tools/git.js";
import { disk } from "../src/tools/files.js";
import { createSession } from "../src/agent/loop.js";

const root = process.cwd();
const scope = (tool: string, args: Record<string, unknown>, preview?: string, cwd = root) =>
  approvalScope({ tool, args, preview }, root, cwd);
test("one keystroke approves only at a blank decision prompt", () => {
  for (const c of "yYnNaAfF") {
    assert.equal(approvalKey(c, "", false), c.toLowerCase());
    assert.equal(approvalKey(c, "draft", false), undefined);
    assert.equal(approvalKey(c, "", true), undefined);
  }
  for (const c of ["y\r", "yes", "always", "a\nls", "\x1b[200~a\x1b[201~", "\x1b[A", "", "not that"])
    assert.equal(approvalKey(c, "", false), undefined);
});

test("listing scope groups local PowerShell variants but excludes scripts, providers and recursion", () => {
  for (const command of [
    "ls -Path . -Filter *.scenario",
    "dir",
    "Get-ChildItem -Filter *.scenario | Select-Object Name, Length",
    "ls -Path . -Filter *.scenario | Select-Object -First 3",
    "Get-ChildItem -Force",
    "gci -File -Name",
    "ls .\\bridge-packages\\ -Filter '*.json' -File",
  ]) {
    assert.ok(parseListing(command, root, root, true), command);
    if (process.platform === "win32")
      assert.equal(scope("shell", { command }).key, scope("shell", { command: "ls" }).key);
  }
  for (const command of [
    "ls; echo something",
    "ls -Path ..",
    "ls $HOME",
    "dir C:\\Windows",
    "ls -recurse",
    "Get-ChildItem env:",
    "ls | Out-File x",
    "ls | Select-Object -First 3 | Out-File x",
    "ls | Select-Object Name, Length; pwd",
    "ls | Select-Object -First $(foo)",
    "ls -filter $(foo)",
    "ls .git",
    "ls -Path . -Filter '*.json' & echo ok",
    "ls\npwd",
    "ls >log",
    "ls .\\..\\folder",
    "dir -File foo -Path bar",
    "ls -force -filter '$(foo)'",
  ]) {
    assert.equal(parseListing(command, root, root, true), undefined, command);
    assert.notEqual(scope("shell", { command }).key, scope("shell", { command: "ls" }).key);
  }
  assert.equal(parseListing("ls", root, path.dirname(root), true), undefined);
  assert.notEqual(scope("shell", { command: "ls" }).key, scope("diagnostics", { command: "ls" }).key);
});
test("native listings respect boundaries and filters", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "bridge-listing-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await writeFile(path.join(dir, "one.json"), "{}");
  await writeFile(path.join(dir, ".env"), "private");
  await mkdir(path.join(dir, "two.json"));
  const list = parseListing("dir -Force -Filter *.json -File -Name", dir, dir, true)!;
  assert.equal((await listDirectory(dir, list)).content, "one.json");
  assert.doesNotMatch((await listDirectory(dir, { ...list, pattern: "*" })).content, /env/);
  await assert.rejects(listDirectory(dir, { ...list, dir: path.dirname(dir) }), /Outside/);
  const session = createSession("test", 8192, "fixture");
  session.root = session.cwd = dir;
  const status = await gitInspect.call({ action: "status" }, { workspace: disk, session });
  assert.match(status.content, /not a Git repository/i);
});
test("edit approvals stay on one path and exact grants include previews, arguments and cwd", () => {
  const first = scope("file_write", { file_path: "a.json", content: "{}" }, "new").key;
  assert.equal(first, scope("file_edit", { file_path: "./a.json" }, "patch").key);
  assert.notEqual(first, scope("file_write", { file_path: "b.json" }, "new").key);
  assert.notEqual(first, scope("file_edit", { file_path: "a.json" }, "patch", path.join(root, "sub")).key);
  assert.notEqual(first, scope("batch_edit", { paths: ["a.json", "b.json"] }, "patch").key);
  for (const tool of ["mod_package", "mcp_call", "git_record", "diagnostics", "shell"]) {
    const a = scope(tool, { command: "build" }, "plan");
    assert.match(a.label, /exact/);
    assert.notEqual(a.key, scope(tool, { command: "build all" }, "plan").key);
    assert.notEqual(a.key, scope(tool, { command: "build" }, "other").key);
    assert.notEqual(a.key, scope(tool, { command: "build" }, "plan", path.join(root, "sub")).key);
  }
});
test("page reads stay on the same HTTPS origin and query-bearing requests remain exact", () => {
  const read = (url: string) => scope("web_fetch", { url });
  assert.equal(read("https://example.com/a").key, read("https://example.com/b").key);
  for (const url of [
    "https://other.example/a",
    "http://example.com/a",
    "https://example.com:8080/a",
    "https://example.com/a?search=query",
    "https://user@example.com/",
  ])
    assert.notEqual(read(url).key, read("https://example.com/a").key);
});

test("native scenario checks share a grant without covering other diagnostic commands", () => {
  const diagnostic = (command: string) => scope("diagnostics", { command }).key;
  const grant = diagnostic("bridge --inspect-mod bridge-packages/sol.scenario");
  assert.equal(grant, diagnostic("bridge --inspect-mod .\\bridge-packages\\other.scenario"));
  assert.equal(grant, diagnostic("bridge --inspect-mod sol.scenario"));
  for (const arg of [
    "../sol.scenario",
    "sol.scenario; ls",
    "sol.scenario | Write-Output",
    "sol.scenario\nls",
    "sol.scenario -h",
  ])
    assert.notEqual(grant, diagnostic("bridge --inspect-mod " + arg));
});

test("web excerpts page without losing content", () => {
  const text = "x".repeat(6000) + "last";
  assert.match(pageText(text, 0), /offset 6000/);
  assert.equal(pageText(text, 6000), "last");
});
