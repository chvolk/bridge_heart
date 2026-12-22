import { githubCI } from "../src/tools/github.js";
// Explicit live integration. No private repository, profile, API key or model involved.
import assert from "node:assert/strict";
import { providerTools } from "../src/tools/providers.js";
import { disk } from "../src/tools/files.js";
import { createSession } from "../src/agent/loop.js";

const name = "microsoft_docs_search";
const url = "https://learn.microsoft.com/api/mcp";
const service = providerTools({ learn: { transport: "http", url, allow: [name] } });
const ctx = {
  session: createSession("offline", 8192, ""),
  workspace: disk,
  signal: AbortSignal.timeout(45000),
};
try {
  const [search, call] = service.tools;
  const catalog = JSON.parse((await search.call({}, ctx)).content);
  assert.deepEqual(
    catalog.results.map((r: { name: string }) => r.name),
    [name],
  );
  await assert.rejects(call.prepare!({ name: "not_allowed", arguments: {} }, ctx), /unavailable/);
  const query = "PowerShell Get-FileHash SHA256 reference";
  const plan = await call.prepare!({ name, arguments: { query } }, ctx);
  assert.ok(plan.preview.includes(query) && plan.preview.includes(url));
  const result = await plan.execute();
  assert.ok(!result.isError);
  const link = result.content.match(
    /https:\/\/learn\.microsoft\.com\/[^\s"\\)<>]*get-filehash[^\s"\\)<>]*/i,
  )?.[0];
  assert.ok(link, "Search returned no matching Microsoft Learn article");
  console.log(JSON.stringify({ url, name, query, link: link.split("?")[0], unlistedToolDenied: true }));
} finally {
  await service.close();
}

const repo = "microsoft/TypeScript";
const recent = await githubCI.call({ repo }, ctx);
assert.ok(!recent.isError, recent.content.slice(0, 150));
const [last] = JSON.parse(recent.content).runs;
assert.equal(last.status, "completed");
const details = await githubCI.call({ repo, run: last.id, revision: last.head_sha }, ctx);
assert.ok(!details.isError, details.content.slice(0, 150));
const { jobs, total } = JSON.parse(details.content);
assert.ok(jobs.length > 0 && jobs.length <= total);
console.log(JSON.stringify({ workflow: last.url, revision: last.head_sha, matchedJobs: jobs.length, total }));
