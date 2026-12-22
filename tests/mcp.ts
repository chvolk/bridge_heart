import assert from "node:assert/strict";
import path from "node:path";
import { agentLoop, createSession } from "../src/agent/loop.js";
import { detectServer } from "../src/api/client.js";
import { fileWriteTool } from "../src/tools/files.js";
import { demoPrompt, withEverything } from "../src/tools/mcpDemo.js";
import type { Tool } from "../src/tools/types.js";

const server = await detectServer(process.env.BH_MODEL);
await withEverything(async (tools, count) => {
  console.log(server.model, count, "tools discovered");
  for (const team of [false, true]) {
    const session = createSession(
      server.model,
      server.contextWindow,
      demoPrompt +
        " Create the requested JSON using file_write. The project starts empty. Use diagnostics with command test and git_diff after writing.",
    );
    session.root = session.cwd = path.resolve("/virtual-mcp");
    const file = path.join(session.root, "summary.json");
    let data: string | null = null;
    const cities = new Set<string>();
    let summed = false,
      completed = false;
    const pending = new Map<string, { name: string; args: Record<string, unknown> }>();
    function validate() {
      try {
        const doc = JSON.parse(data ?? "");
        assert.deepEqual(doc, { chicago: 36, losAngeles: 73, total: 109 });
        assert.ok(summed);
        return {
          content:
            "Both city temperatures and total match the verified MCP responses. Exact JSON shape passed.",
        };
      } catch {
        return { isError: true, content: "Check both city lookups, MCP sum and exact numeric JSON fields." };
      }
    }
    const checks: Tool[] = [
      {
        name: "diagnostics",
        effect: "verify",
        description: "Validate the report with command test",
        parameters: {
          type: "object",
          properties: { command: { type: "string", enum: ["test"] } },
          required: ["command"],
        },
        async call() {
          return validate();
        },
      },
      {
        name: "git_diff",
        effect: "review",
        description: "Review the virtual file",
        parameters: { type: "object", properties: {} },
        async call() {
          return { content: session.patches };
        },
      },
    ];
    const start = performance.now();
    const task =
      '/goal --check "test" Fetch the simulated Chicago and Los Angeles records with MCP. Then call the MCP sum tool with the two temperatures. Write summary.json containing exactly three numeric fields chicago, losAngeles, total using the returned values. Verify the file.';
    for await (const e of agentLoop(task, session, {
      team,
      signal: AbortSignal.timeout(180000),
      maxTurns: 24,
      tools: [...tools, fileWriteTool, ...checks],
      verify: async () => validate(),
      workspace: {
        async read(key) {
          return key === file ? data : null;
        },
        async publish(key, before, after) {
          assert.equal(key, file);
          assert.equal(before, data);
          assert.ok(after.length < 4096);
          data = after;
        },
      },
      approve: async (r) => ({ allow: r.tool === "file_write" && r.args.file_path === "summary.json" }),
    })) {
      if (e.type === "tool_start") {
        console.log(team ? "team" : "single", e.name);
        pending.set(e.id, { name: e.name, args: e.args });
      }
      if (e.type === "tool_result" && !e.isError) {
        const call = pending.get(e.id);
        if (call?.name === "mcp_everything_get_structured_content") {
          const city = String(call.args.location);
          if (
            JSON.parse(e.content).temperature ===
            (city === "Chicago" ? 36 : city === "Los Angeles" ? 73 : null)
          )
            cities.add(city);
        }
        if (
          call?.name === "mcp_everything_get_sum" &&
          cities.has("Chicago") &&
          cities.has("Los Angeles") &&
          [call.args.a, call.args.b].sort().join() === "36,73" &&
          e.content.endsWith(" is 109.")
        )
          summed = true;
      }
      if (e.type === "turn_complete") completed = true;
      if (e.type === "error") console.error(e.message.slice(0, 200));
    }
    const correct = !validate().isError;
    console.log({ team, completed, correct, seconds: Math.round((performance.now() - start) / 100) / 10 });
    if (!completed || !correct) process.exitCode = 1;
  }
});
