import { test } from "node:test";
import assert from "node:assert/strict";
import { withEverything, demoPrompt } from "../src/tools/mcpDemo.js";
import { ToolRegistry } from "../src/tools/registry.js";
import { createSession } from "../src/agent/loop.js";

test("Everything stdio discovery exposes only the three approved operations", async () => {
  await withEverything(async (tools, count) => {
    assert.ok(count > 3);
    const registry = new ToolRegistry(tools);
    assert.deepEqual(tools.map((t) => t.name).sort(), [
      "mcp_everything_echo",
      "mcp_everything_get_structured_content",
      "mcp_everything_get_sum",
    ]);
    for (const name of [
      "shell",
      "file_read",
      "mcp_everything_get_env",
      "mcp_everything_gzip_file_as_resource",
    ])
      assert.throws(() => registry.resolve(name, "{}"), /Unknown tool/);
    const resolve = (name: string, args: object) =>
      registry.resolve("mcp_everything_" + name, JSON.stringify(args));
    assert.throws(() => resolve("get_sum", { a: "1", b: 2 }));
    assert.throws(() => resolve("echo", { message: "hi", extra: true }));
    assert.throws(() => resolve("get_structured_content", { location: "Paris" }));
    const context = {
      session: createSession("test", 8192, demoPrompt),
      workspace: {
        async read() {
          throw Error("unexpected read");
        },
        async publish() {
          throw Error("unexpected write");
        },
      },
    };
    async function run(name: string, args: object, signal?: AbortSignal) {
      const tool = resolve(name, args);
      return tool.tool.call(tool.args, { ...context, signal });
    }
    assert.equal((await run("echo", { message: "Bridge 42" })).content, "Echo: Bridge 42");
    assert.equal((await run("get_sum", { a: -4, b: 7 })).content, "The sum of -4 and 7 is 3.");
    assert.equal(
      JSON.parse((await run("get_structured_content", { location: "Chicago" })).content).temperature,
      36,
    );
    await assert.rejects(run("echo", { message: "cancel" }, AbortSignal.abort()), /abort/i);
  });
});
