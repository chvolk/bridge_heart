// Usage: node metrics.mjs path/to/results.json [more paths from the SAME configuration]
import { readFileSync } from "node:fs";
const rows = process.argv.slice(2).flatMap((file) => JSON.parse(readFileSync(file, "utf8")));
if (!rows.length) throw Error("Supply at least one result file");
const profiles = new Set(
  rows.map((r) => JSON.stringify([r.revision, r.sampling, r.timeout, r.mode, r.context, r.model])),
);
if (profiles.size !== 1) throw Error("Different configurations. Report separately.");
const available = rows.filter((r) => !r.infrastructure);
const total = (group, f) => group.reduce((s, r) => s + (f(r) ?? 0), 0);
const seconds = total(available, (r) => r.seconds);
function median(arr) {
  const valid = arr.filter((x) => x != null).sort((a, b) => a - b);
  const n = valid.length;
  return n ? (valid[Math.floor((n - 1) / 2)] + valid[Math.floor(n / 2)]) / 2000 : undefined;
}
const passed = available.filter((r) => r.passed);
const group = Object.groupBy(available, (r) => r.id.split("-")[0]);
const routes = available.flatMap((r) => [r.route, ...(r.routeBeforeResume ?? [])]).filter(Boolean);
console.log(
  JSON.stringify(
    {
      attempted: rows.length,
      infra: rows.length - available.length,
      passed: passed.length,
      timedOut: total(available, (r) => +r.timedOut),
      correct: total(available, (r) => +r.correct),
      falseCompletion: total(available, (r) => +r.falseCompletion),
      agentSeconds: +seconds.toFixed(1),
      verifiedPerAgentHour: seconds ? +((3600 * passed.length) / seconds).toFixed(2) : null,
      medianFirstPublicPassSeconds: median(passed.map((r) => r.firstWorkingMs)),
      medianAfterIndependentCheckSeconds: median(passed.map((r) => r.afterVerificationMs)),
      peakPrompt: Math.max(0, ...routes.map((r) => r.peakPrompt ?? 0)),
      cachedTokens: routes.some((r) => r.cached != null) ? total(routes, (r) => r.cached) : null,
      compactions: total(available, (r) => r.compactions),
      repeats: total(available, (r) => r.repeatCalls),
      toolErrors: total(available, (r) => r.failedCalls),
      recovery: total(available, (r) => r.recoveryHints),
      reviewVetoes: total(available, (r) => r.reviews.filter((v) => v.verdict === "revise").length),
      answerEvidence: {
        recorded: available.filter((r) => r.finalAnswer).length,
        mentionsCheck: available.filter((r) => r.answerEvidence?.mentionsCheck).length,
        identifiesChanges: available.filter((r) => r.answerEvidence?.identifiesChanges).length,
        statesScope: available.filter((r) => r.answerEvidence?.statesScope).length,
      },
      byGroup: Object.fromEntries(
        Object.entries(group).map(([k, g]) => [k, [g.filter((r) => r.passed).length, g.length]]),
      ),
      failures: available.filter((r) => !r.passed).map((r) => r.id),
    },
    null,
    2,
  ),
);
