import assert from "node:assert/strict";
import test from "node:test";
import { compareFacts, jsonIssues, projectGoal, requirement, type Fact } from "../src/agent/requirements.js";
import { dispatch } from "../src/agent/dispatch.js";
import { goalSchema, parseGoal } from "../src/agent/goal.js";
import { createSession } from "../src/agent/loop.js";
import { ToolRegistry } from "../src/tools/registry.js";
import type { Tool } from "../src/tools/types.js";

const objective =
  "Create layout.json with exactly 3 named buttons across screens: Home (Start, Help), Settings (Save).";
const binding = { collection: "screens", name: "name", members: "buttons" };
const groups = [
  { parent: "Home", members: ["Start", "Help"] },
  { parent: "Settings", members: ["Save"] },
];
const right: Fact = { label: "buttons", count: 3, groups };
const swapped: Fact = {
  ...right,
  groups: [
    { parent: "Home", members: ["Start", "Save"] },
    { parent: "Settings", members: ["Help"] },
  ],
};
const rows = (fact: Fact) => fact.groups!.map((g) => ({ name: g.parent, buttons: g.members }));

test("a correct aggregate and the right names do not excuse wrong ownership", () => {
  assert.deepEqual(requirement(objective, "buttons")?.groups, groups);
  assert.deepEqual(compareFacts(objective, [right]).errors, []);
  assert.match(
    compareFacts(objective, [swapped]).errors.join(" "),
    /Home buttons: missing Help, unexpected save/,
  );
  assert.match(compareFacts(objective, [{ ...right, groups: undefined }]).errors.join(" "), /missing Start/);
  const request = "Include three tables (orders, products, customers).";
  const result = compareFacts(request, [
    { label: "tables", count: 3, members: ["customers", "orders", "orders"] },
  ]);
  assert.match(result.errors.join(" "), /missing products, unexpected orders/);
});

test("incomplete or ambiguous lists never replace the user's request", () => {
  for (const request of [
    "At least 3 buttons: Home (Start, Help), Settings (Save).",
    "Include exactly 4 buttons: Home (Start, Help), Settings (Save).",
    "Include exactly 3 buttons: Home (Start, Help), Home (Save).",
    "Do not include exactly 3 buttons: Home (Start, Help), Settings (Save).",
    "Include exactly 3 buttons for example: Home (Start, Help), Settings (Save).",
    "Exactly 3 buttons or exactly 5 buttons.",
  ])
    assert.equal(projectGoal(request, binding, "render"), request);
  assert.equal(projectGoal(objective, { ...binding, applies: () => false }, "render"), objective);
  assert.doesNotMatch(projectGoal(objective, binding, "render"), /Start, Help/);
});

test("final JSON checks work on normal files, independently of a tool's success message", () => {
  const bad = JSON.stringify({ screens: rows(swapped) });
  assert.match(jsonIssues(objective, "layout.json", bad).join(" "), /missing Help/);
  assert.deepEqual(jsonIssues(objective, "layout.json", JSON.stringify({ screens: rows(right) })), []);
  assert.deepEqual(jsonIssues(objective, "other.json", bad), []);
  assert.deepEqual(jsonIssues(objective + " Also edit theme.json.", "layout.json", bad), []);
  const flat = "Create db.json with exactly 2 tables (users, roles).";
  assert.match(jsonIssues(flat, "db.json", '{"tables":["users","groups"]}').join(" "), /missing roles/);
});

test("structured tools expand approved input, reject bad proposals, deduplicate and recheck the delivered bytes", async () => {
  const session = createSession("test", 8192, "test");
  session.goal = parseGoal(objective);
  let candidate = swapped;
  let actual = right;
  let digest = "stale";
  let writes = 0;
  const approvals: unknown[] = [];
  const render: Tool = {
    name: "render",
    description: "fixture",
    effect: "edit",
    needsApproval: true,
    groupedInput: binding,
    parameters: {
      type: "object",
      required: ["screens"],
      properties: {
        screens: {
          type: "array",
          items: {
            type: "object",
            required: ["name"],
            properties: {
              name: { type: "string" },
              buttons: { type: "array", items: { type: "string" } },
            },
          },
        },
      },
    },
    async prepare() {
      return {
        preview: "render layout",
        proposal: { digest: "current", target: "layout", check: "test", facts: [candidate] },
        async execute() {
          writes++;
          return { content: "done" };
        },
      };
    },
    async call() {
      throw Error("must prepare");
    },
  };
  const verify: Tool = {
    name: "diagnostics",
    description: "test",
    effect: "verify",
    parameters: { type: "object", properties: {} },
    async call() {
      return { content: "OK", observation: { digest, facts: [actual] } };
    },
  };
  const registry = new ToolRegistry([render, verify]);
  async function invoke(name: string, args: object = {}) {
    const stream = dispatch({ name, id: "1", arguments: JSON.stringify(args) }, registry, session, {
      approve: async (req) => {
        approvals.push(req.args);
        return { allow: true };
      },
    });
    let event = await stream.next();
    while (!event.done) event = await stream.next();
    return event.value;
  }
  const args = { screens: [{ name: "Home" }, { name: "Settings" }] };
  assert.match((await invoke("render", { screens: [{ name: "Home" }] })).content, /Missing required parents/);
  assert.match((await invoke("render", args)).content, /missing Help/);
  assert.equal(approvals.length, 0);
  candidate = right;
  await invoke("render", args);
  assert.deepEqual(approvals, [{ screens: rows(right) }]);
  assert.match((await invoke("diagnostics")).content, /stale/);
  digest = "current";
  actual = swapped;
  assert.equal((await invoke("diagnostics")).isError, true);
  assert.equal(session.goal.evidence, "");
  actual = right;
  assert.equal((await invoke("diagnostics")).isError, undefined);
  const evidence = session.goal.evidence;
  session.goal = goalSchema.parse(JSON.parse(JSON.stringify(session.goal)));
  assert.match((await invoke("render", args)).content, /No copy written/);
  assert.equal(approvals.length, 1);
  assert.equal(writes, 1);
  assert.equal(session.goal.evidence, evidence);
  assert.equal(session.goal.artifact?.verified, true);
});
