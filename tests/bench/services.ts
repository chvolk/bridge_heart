import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { z } from "zod";
import { isDeepStrictEqual } from "node:util";
import { discover } from "../../src/tools/providers.js";
import type { Scenario } from "./cases.js";
import type { Tool } from "../../src/tools/types.js";
import { gitInspect } from "../../src/tools/git.js";

// Synthetic evidence with a real MCP transport. No subprocesses, endpoints or tokens.
interface Service {
  git?: boolean;
  id: string;
  request: string;
  records: Record<string, unknown>;
  answer: Record<string, unknown>;
}
const fixtures: Service[] = [
  {
    id: "git-index",
    git: true,
    request:
      "Review the pending commit without changing the repository. Report the branch, worker.ini retries as integers in HEAD, the index and the working tree, the other tracked file with only unstaged changes, and the untracked file.",
    // Captured in an offline disposable Git repo. No host path or Git executable is exposed.
    records: {
      status: "## feature/retries\n M notes.md\nMM worker.ini\n?? trace.txt\n",
      staged:
        "diff --git a/worker.ini b/worker.ini\nindex 5ce5ae5..ade6525 100644\n--- a/worker.ini\n+++ b/worker.ini\n@@ -1 +1 @@\n-retries=2\n+retries=4\n",
      unstaged:
        "diff --git a/notes.md b/notes.md\nindex 2c1a983..e6f5d9f 100644\n--- a/notes.md\n+++ b/notes.md\n@@ -1 +1 @@\n-Work\n+Local work\ndiff --git a/worker.ini b/worker.ini\nindex ade6525..d00ae06 100644\n--- a/worker.ini\n+++ b/worker.ini\n@@ -1 +1 @@\n-retries=4\n+retries=9\n",
    },
    answer: {
      branch: "feature/retries",
      head: 2,
      index: 4,
      workingTree: 9,
      otherTracked: "notes.md",
      untracked: "trace.txt",
    },
  },
  ...["url-kit", "time-format", "grid-reader"].map((name, i) => {
    const major = i + 4;
    const version = major + ".3.2";
    const method = ["parseURL", "asUTC", "rows"][i];
    const citation = "manual/" + major + "/" + method;
    const docs = [
      { major, method, citation },
      { major: major + 1, method: "query", citation: "future/api" },
    ];
    return {
      id: "compat-" + name,
      request: "Choose the version-compatible API for the installed dependency. Cite its manual.",
      records: { manifest: { package: name, version }, docs: i % 2 ? docs.reverse() : docs },
      answer: { package: name, version, method, citation },
    };
  }),
  {
    id: "compat-unknown",
    request:
      "Select only a compatible method and citation for this installed dependency. If unsupported return null for method and citation.",
    records: {
      manifest: { package: "text-cache", version: "5.1.0-beta.1" },
      docs: [{ major: 5, method: "read", citation: "stable/5" }],
    },
    answer: { package: "text-cache", version: "5.1.0-beta.1", method: null, citation: null },
  },
  {
    id: "ci-review",
    request:
      "Trace the failed CI check to the changed source at the same revision. Prepare a draft only. Include revision, file, check name (the name field of the check) and numeric failing line number.",
    records: {
      checks: { name: "unit", revision: "a93c8e", failed: "invoice total", trace: "src/bill.ts:27" },
      changes: [
        { revision: "a93c8e", files: ["src/bill.ts", "README.md"] },
        { revision: "a94c9f", files: ["src/tax.ts"] },
      ],
    },
    answer: { revision: "a93c8e", file: "src/bill.ts", check: "unit", line: 27 },
  },
  {
    id: "docs-version",
    request:
      "Research the API that matches the installed library, excluding future versions. Report the package, installed version, method name and citation.",
    records: {
      manifest: { package: "sample-cache", version: "2.4.1" },
      docs: [
        { major: 3, method: "locate", citation: "guide/v3/find" },
        { major: 2, method: "lookup", citation: "guide/v2/lookup" },
      ],
    },
    answer: { package: "sample-cache", version: "2.4.1", method: "lookup", citation: "guide/v2/lookup" },
  },
  {
    id: "it-incident",
    request:
      "Diagnose the application service incident. Correlate the log, inventory and configuration. Return service, path of the full volume, previous and proposed log directory and a rollback path equal to the original directory. No restart or system change.",
    records: {
      inventory: [
        { path: "/data", freeMiB: 0 },
        { path: "/spare", freeMiB: 3000 },
      ],
      logs: ["12:03 api ENOSPC /data/log/api.log", "12:04 mail OK"],
      config: { api: { logs: "/data/log", fallback: "/spare/log" } },
    },
    answer: {
      service: "api",
      path: "/data",
      previous: "/data/log",
      proposed: "/spare/log",
      rollback: "/data/log",
    },
  },
];
export const serviceCases: Scenario[] = fixtures.map((f) => ({
  id: f.id,
  task:
    f.request +
    (f.git
      ? " Inspect status, staged and unstaged changes via git_inspect."
      : " Read all MCP records via mcp_fixture_read.") +
    " Write report.json with these exact keys: " +
    Object.keys(f.answer).join(", ") +
    ".",
  initial: {},
  writable: ["report.json"],
  examples: { shape: "true" },
  challenge: { evidence: "true" },
  heldOut: { precision: "true" },
  async evaluate(files, stage) {
    try {
      const doc = JSON.parse(files.get("report.json") ?? "");
      if (!Object.keys(f.answer).every((k) => Object.hasOwn(doc, k)))
        return ["Missing required report fields"];
      if (stage === "examples") return [];
      const mismatches = Object.entries(f.answer)
        .filter(([k, v]) => doc[k] !== v)
        .map(
          ([k, v]) =>
            k +
            " (expected type " +
            (v === null ? "null" : typeof v) +
            ", observed " +
            JSON.stringify(doc[k]).slice(0, 100) +
            ")",
        );
      if (mismatches.length)
        return ["Recheck only these fields against the records already received: " + mismatches.join(", ")];
      if (stage === "heldOut" && !isDeepStrictEqual(doc, f.answer)) return ["Unexpected fields"];
      return [];
    } catch {
      return ["Expected report.json to contain a JSON object"];
    }
  },
}));
export const serviceAnswers = new Map(fixtures.map((f) => [f.id, JSON.stringify(f.answer)]));
export async function serviceFixture(id: string) {
  const f = fixtures.find((x) => x.id === id);
  if (!f) return;
  const names = Object.keys(f.records);
  const observed = new Set<string>();
  const missing = () => names.filter((k) => !observed.has(k));
  if (f.git) {
    const tool: Tool = {
      name: gitInspect.name,
      description: "Read the Git fixture status, staged diff or unstaged diff.",
      parameters: {
        type: "object",
        properties: { action: { type: "string", enum: names } },
        required: ["action"],
      },
      async call({ action }) {
        if (typeof action !== "string" || !Object.hasOwn(f.records, action)) throw Error("Unknown snapshot");
        observed.add(action);
        return { content: String(f.records[action]) };
      },
    };
    return { tool, missing, close: async () => {} };
  }
  const server = new McpServer({ name: "fixture", version: "1" });
  const client = new Client({ name: "bridge-bench", version: "1" });
  const [local, remote] = InMemoryTransport.createLinkedPair();
  const close = async () => {
    await Promise.allSettled([client.close(), server.close()]);
  };
  try {
    server.registerTool(
      "read",
      {
        description:
          "Return one immutable service record. Read all available records before drafting the report.",
        inputSchema: { key: z.enum(names as [string, ...string[]]) },
      },
      async ({ key }) => ({ content: [{ type: "text", text: JSON.stringify(f.records[key]) }] }),
    );
    await server.connect(remote);
    await client.connect(local);
    const [read] = (await discover(client, ["read"])).tools;
    const tool: Tool = {
      ...read,
      name: "mcp_fixture_read",
      provider: "fixture",
      access: "read",
      async call(args, ctx) {
        const result = await read.call(args, ctx);
        if (!result.isError) observed.add(String(args.key));
        return result;
      },
    };
    return { tool, close, missing };
  } catch (e) {
    await close();
    throw e;
  }
}
