import { z } from "zod";
import { webFetchTool } from "./webFetch.js";
import type { Tool } from "./types.js";

const repoPattern = "^[A-Za-z0-9][A-Za-z0-9-]{0,38}/[A-Za-z0-9_.-]{1,100}$";
const revisionPattern = "^[a-fA-F0-9]{40}$";
const number = z.number().int().positive().safe();
const input = z.object({
  repo: z
    .string()
    .regex(new RegExp(repoPattern))
    .refine((name) => ![".", ".."].includes(name.split("/")[1])),
  run: number.optional(),
  revision: z.string().regex(new RegExp(revisionPattern)).optional(),
  page: number.max(100).default(1),
});
const summary = z.object({
  name: z.string().nullable(),
  conclusion: z.string().nullable(),
  status: z.string(),
});
const record = summary.extend({ head_sha: z.string().regex(new RegExp(revisionPattern)), id: number });
const runs = z.object({ total_count: z.number().int().nonnegative(), workflow_runs: z.array(record).max(5) });
const jobs = z.object({
  total_count: z.number().int().nonnegative(),
  jobs: z.array(record.extend({ run_id: number, steps: z.array(summary).optional() })).max(30),
});
export function ciReport(args: Record<string, unknown>, body: unknown) {
  const { repo, run, revision, page } = input.parse(args);
  const base = "https://github.com/" + repo + "/actions/runs/";
  const check = (sha: string) => {
    if (revision && revision.toLowerCase() !== sha.toLowerCase()) throw Error("CI revision mismatch");
  };
  if (!run) {
    const data = runs.parse(body);
    return {
      repo,
      page,
      total: data.total_count,
      runs: data.workflow_runs.map((r) => {
        check(r.head_sha);
        return { ...r, url: base + r.id };
      }),
    };
  }
  const data = jobs.parse(body);
  return {
    repo,
    page,
    total: data.total_count,
    jobs: data.jobs.map(({ steps, ...job }) => {
      if (job.run_id !== run) throw Error("CI run mismatch");
      check(job.head_sha);
      return {
        ...job,
        url: base + run + "/job/" + job.id,
        failedSteps: steps?.filter((s) => s.conclusion === "failure").map((s) => s.name),
      };
    }),
  };
}

export const githubCI: Tool = {
  name: "github_ci",
  access: "network",
  needsApproval: true,
  description:
    "Read public GitHub Actions metadata for owner/repo. Without run list five recent completed runs per page. Pass run ID and full revision to check up to 30 jobs and failed step names per page. No authentication, log download or posting.",
  parameters: {
    type: "object",
    properties: {
      repo: { type: "string", pattern: repoPattern },
      run: { type: "integer", minimum: 1 },
      revision: { type: "string", pattern: revisionPattern },
      page: { type: "integer", minimum: 1, maximum: 100 },
    },
    required: ["repo"],
  },
  async call(args, ctx) {
    const { repo, run, revision, page } = input.parse(args);
    const path = run
      ? "/" + run + "/jobs?per_page=30"
      : "?per_page=5&status=completed" + (revision ? "&head_sha=" + revision : "");
    const url = "https://api.github.com/repos/" + repo + "/actions/runs" + path + "&page=" + page;
    const result = await webFetchTool.call({ url }, ctx);
    if (result.isError) return result;
    return { content: JSON.stringify(ciReport(args, JSON.parse(result.content))) };
  },
};
