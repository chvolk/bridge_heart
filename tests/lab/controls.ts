import assert from "node:assert/strict";
import { isolated } from "../../src/tools/lab.js";
import { mutate } from "./mutants.js";
import { stackCases, stackControls } from "../bench/stack.js";
import { grade } from "../bench/cases.js";
import { observe } from "../bench/stackGrade.js";
const isolation = `
import os, socket, sys, pathlib, resource
assert os.getuid()==999
assert set(os.listdir('/sys/class/net')) == {'lo'}
assert not pathlib.Path('/var/run/docker.sock').exists()
assert not pathlib.Path('/tmp/old-marker').exists()
pathlib.Path('/tmp/old-marker').touch()
assert not os.access('/opt/lab',os.W_OK)
def limit(v1,v2):
    cgroup=pathlib.Path('/sys/fs/cgroup')
    return int((cgroup/(v2 if (cgroup/v2).exists() else v1)).read_text())
assert limit('pids/pids.max','pids.max') <= 256
assert limit('memory/memory.limit_in_bytes','memory.max') <= 3*1024**3
assert not any(x.startswith(('STRIPE_', 'CLERK_', 'DATABASE_URL','PGHOST','PGPASSWORD')) for x in os.environ)
try: socket.create_connection(('192.0.2.1',443),timeout=.2)
except OSError: pass
else: raise Exception('Egress accessible')
print('isolated')
`;
for (let i = 0; i < 2; i++) assert.equal((await isolated(isolation, {})).trim(), "isolated");
await assert.rejects(isolated("import time;time.sleep(15)", {}, AbortSignal.timeout(800)), /abort|timeout/i);
await assert.rejects(isolated("print('x'*50000)", {}, undefined, 10000, 1024), /output limit/);
await assert.rejects(
  observe("route.mjs", "export function GET(){ throw new Error('specific fixture failure') }", ""),
  (e) =>
    /Error: specific fixture failure/.test(String(e)) && !/CalledProcessError|--input-type/.test(String(e)),
);
for (const c of stackCases) {
  const bad = new Map(Object.entries(c.initial)),
    good = stackControls.get(c.id)!;
  assert.ok((await grade(c, bad, "examples")).length, c.id + " accepted initial state");
  for (const stage of ["examples", "challenge", "heldOut"] as const)
    assert.deepEqual(await grade(c, good, stage), [], c.id + " " + stage);
  const mutation = mutate(c.id, good);
  if (c.id === "ui-overflow") {
    const mismatch = await observe("index.html", mutation.get("index.html")!, 768, undefined, c.id);
    assert.equal(mismatch.expectedLayout, "one row");
    assert.equal(mismatch.actualLayout, "stack vertically");
  }
  if (c.id === "ui-form") {
    const variant = (control: string) =>
      new Map([["index.html", good.get("index.html")!.replace(/<button.*?<\/button>/, control)]]);
    assert.deepEqual(await grade(c, variant('<input type="submit" value="Find">'), "examples"), []);
    for (const attrs of [
      'type="button"',
      'type="submit" disabled',
      'type="submit" style="visibility:hidden"',
      'type="submit" style="opacity:0"',
    ])
      assert.ok((await grade(c, variant("<input " + attrs + ' value="Find">'), "examples")).length, attrs);
  }
  assert.deepEqual(
    await grade(c, mutation, "examples"),
    [],
    c.id + " regression must first pass visible example",
  );
  assert.ok(
    (await grade(c, mutation, "challenge")).length || (await grade(c, mutation, "heldOut")).length,
    c.id + " accepted plausible regression",
  );
  console.log("PASS", c.id);
}
