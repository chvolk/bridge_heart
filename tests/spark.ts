// No host tools, dynamic imports, evaluation, persistence, or execution of generated code.
import path from "node:path";
import assert from "node:assert/strict";
import { agentLoop, createSession } from "../src/agent/loop.js";
import { detectServer } from "../src/api/client.js";
import { fileReadTool } from "../src/tools/fileRead.js";
import { fileEditTool, fileWriteTool, multiEditTool, type Workspace } from "../src/tools/files.js";
import { todoTool } from "../src/tools/workflow.js";
import type { Tool } from "../src/tools/types.js";

const root = path.resolve("/virtual");
const file = (name: string) => path.join(root, name);
const files = new Map([[file("math.ts"), "export const add = (a: number, b: number) => a - b;\n"]]);
const workspace: Workspace = {
  async read(key) {
    return files.get(key) ?? null;
  },
  async publish(key, before, after) {
    assert.equal(files.get(key) ?? null, before);
    files.set(key, after);
  },
};
let checks = () =>
  files.size === 2 &&
  files.get(file("math.ts"))?.trim() === "export const add = (a: number, b: number) => a + b;" &&
  files.get(file("index.ts"))?.trim() === 'export { add } from "./math";';
const tools: Tool[] = [
  fileReadTool,
  fileEditTool,
  fileWriteTool,
  multiEditTool,
  todoTool,
  {
    name: "diagnostics",
    effect: "verify",
    description: "Compare virtual files with the current task requirements.",
    parameters: { type: "object", properties: {} },
    async call() {
      return checks() ? { content: "Passed" } : { content: "Files do not match request", isError: true };
    },
  },
  {
    name: "git_diff",
    effect: "review",
    description: "Inspect final virtual files.",
    parameters: { type: "object", properties: {} },
    async call() {
      return { content: JSON.stringify([...files]) };
    },
  },
];
const server = await detectServer(process.env.BH_MODEL);
const session = createSession(
  server.model,
  server.contextWindow,
  "You are a coding agent in a virtual project. Use structured tools. Track the plan with todo_write. After edits run diagnostics and git_diff, then mark tasks done.",
);
session.root = session.cwd = root;
const first =
  'Read math.ts and fix add by changing only the operator to +. Create index.ts containing exactly: export { add } from "./math";';
async function exercise(prompt: string) {
  let completed = false;
  for await (const event of agentLoop(prompt, session, {
    workspace,
    tools,
    signal: AbortSignal.timeout(180000),
    approve: async () => ({ allow: true }),
  })) {
    if (event.type === "tool_result")
      console.log(event.name.replace(/[^a-z_]/gi, ""), event.isError ? "failed" : "ok");
    if (event.type === "turn_complete") completed = true;
    if (event.type === "error") console.error(JSON.stringify(event.message));
  }
  assert.ok(completed && checks() && session.reviewed && session.verification.startsWith("Passed"));
}
await exercise(first);
console.log("Virtual two-file task passed");

files.set(file("client.ts"), 'import { add } from "./index";\nexport const result = add(1, 2);\n');
files.set(file("test.ts"), 'import { add } from "./math";\nconsole.assert(add(4, 3) === 7);\n');
const expected = new Map([...files].map(([key, value]) => [key, value.trim().replaceAll("add", "sum")]));
expected.set(file("README.md"), "Use sum(a, b).");
checks = () =>
  files.size === expected.size && [...expected].every(([key, value]) => files.get(key)?.trim() === value);
await exercise(
  "New task. Read math.ts, index.ts, client.ts and test.ts. Rename add to sum in all four files. Preserve everything else exactly. Use multi_edit for the two replacements in client.ts. Create README.md containing exactly: Use sum(a, b). Track the plan with todo_write and verify the result.",
);
console.log("Virtual five-file refactor passed");
