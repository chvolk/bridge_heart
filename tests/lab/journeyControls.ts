import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { exercise, journeys, reference } from "./capstone.js";

for (const project of ["releases", "stock"] as const) {
  const c = journeys.find((s) => s.id === "journey-" + project)!;
  const good = new Map(Object.entries({ ...reference(project), ...c.initial }));
  for (const [file, text] of Object.entries(reference(project)))
    if (c.writable.includes(file)) good.set(file, text);
  assert.ok((await c.evaluate!(new Map(Object.entries(c.initial)), "examples")).length);
  const wrong = new Map(good);
  wrong.set(
    "service.py",
    wrong.get("service.py")!.replace("Watch.objects.filter(org=org)", "Watch.objects.all()"),
  );
  assert.ok((await c.evaluate!(wrong, "examples")).some((s) => s.includes("GET")));
  for (const step of c.milestones ?? []) assert.deepEqual(await step.check(good), [], step.label);
  const invalidClient = new Map(good);
  invalidClient.set(
    "app/client.js",
    invalidClient.get("app/client.js")!.replace("const {items}", "const {rows:items}"),
  );
  assert.ok((await c.milestones![1].check(invalidClient)).some((issue) => issue.includes("client")));
  const firstOnly = new Map(good);
  firstOnly.set(
    "app/client.js",
    `export async function load(after) {
    const res=await fetch('/api/list?page=1&after='+after);
    if(!res.ok)throw Error('unavailable');
    return (await res.json()).items;
  }
  export const watch=()=>fetch('/api/watch',{method:'POST'});`,
  );
  assert.match(
    (await c.milestones![1].check(firstOnly)).join(" "),
    /observed <missing>.*page 1 returned 2, POST watch/,
  );
  const wrapped = new Map(firstOnly);
  wrapped.set(
    "app/client.js",
    firstOnly.get("app/client.js")!.replace("return (await res.json()).items", "return await res.json()"),
  );
  assert.match(
    (await c.milestones![1].check(wrapped)).join(" "),
    /expected array of length 3 observed object.*items.*page 1 returned 2/,
  );
  for (const stage of ["examples", "challenge", "heldOut"] as const) {
    const capture = !!process.argv.includes("--capture") && stage === "heldOut";
    const { issues, images } = await exercise(project, good, stage, undefined, capture);
    assert.deepEqual(issues, []);
    console.log("PASS", project, stage);
    if (capture && images) {
      const dir = ".bridge-bench/screens/" + project;
      await mkdir(dir, { recursive: true });
      for (const [key, encoded] of Object.entries(images)) {
        assert.match(key, /^(before|after)-(390|768|1440)$/);
        const bytes = Buffer.from(encoded, "base64");
        assert.equal(bytes.readUInt32BE(), 0x89504e47);
        await writeFile(dir + "/" + key + ".png", bytes, { flag: "wx" });
      }
    }
  }
  const stale = new Map(good);
  stale.set("app/client.js", stale.get("app/client.js")!.replace('method:"POST"', 'method:"GET"'));
  assert.ok(
    (await c.evaluate!(stale, "challenge")).some((s) => /Timeout|timed out|watch saves/.test(s)),
    "Stale view accepted",
  );
  console.log("PASS", project, "reject broken watch refresh");
  if (project === "releases") {
    const mismatch = new Map(good);
    mismatch.set("app/Panel.jsx", mismatch.get("app/Panel.jsx")!.replace(">Since ", ">Since: "));
    const { issues, images } = await exercise(project, mismatch, "heldOut", undefined, true);
    assert.match(issues.join(" "), /getByLabel.*Since[\s\S]*Since:/);
    assert.equal(Object.keys(images ?? {}).length, 3);
    console.log("PASS", project, "partial screenshots never count as a passing journey");
    const overflow = new Map(good);
    overflow.set(
      "app/view.css",
      overflow.get("app/view.css")! + "\n@media(max-width:330px){table{min-width:550px}}",
    );
    assert.match(
      (await c.evaluate!(overflow, "challenge")).join(" "),
      /viewport.*320.*documentWidth.*overflow/,
    );
    console.log("PASS", project, "identify narrow viewport overflow with measured widths");
  }
}
