# Application benchmark and recovery trials

December 19, 2026, Phoenix time. The DGX Spark served qwen3-coder with a 32,768-token context. Trials used fresh in-memory workspaces and sandboxed Chromium. All attempts were scored after termination. The three stages check selected behaviors, including fresh held-out cases. A behavioral pass alone does not establish every requirement or visual quality.

## First paired run

Each workflow had 360 seconds per task and up to 40 lead turns. The order alternated by task. One attempt per workflow is a diagnostic sample. The team also received separate challenge checks during its time budget.

| Task | Single | Team |
|---|---|---|
| Task list | Claimed completion, failed the remove-button check | Passed behavior checks but stopped after three reviews |
| Engine builder | Timed out, Generator button unavailable | Timed out, Generator button unavailable |
| Galactic Engineers repair | Passed all stages in 136.5 seconds | Timed out with incorrect Redistribution effect |

[Paired report](apps-report.md) and [raw results](apps-results.json)

## Separate development retests

The original run included repeated-failure detection, shorter goal context, duplicate suppression and automatic review after pinned checks. These retests used successive code changes. They cannot be pooled as repeat trials of a single configuration.

1. [Recovery run](recovery-report.md) with [raw results](recovery-results.json). The reviewer received current source snapshots, the tester received observed evidence, and teams could replan once. The task list completed in 214.3 seconds with all checks passing. CSV passed all checks but stopped. API still failed lookup after five matching failures. Both game tasks timed out. The engine had no rendered market buttons. The duplicate filter removed 1,100 characters in CSV and none in the other four cases.
2. [Verification run](verification-report.md) with [raw results](verification-results.json). Each attempt had 300 seconds. Successful host challenges constrained the tester to pass or coverage. The reviewer also saw challenge outcomes. CSV passed every probe but the reviewer requested further edits. Showing failed public assertions helped expose the API lookup input. The resulting implementation passed lookup but accepted an invalid prefix, zero ID and extra path suffix.
3. [CSV evidence retest](assertions-report.md) with [raw results](assertions-results.json). With exact successful example and challenge assertions available to the reviewer, CSV passed in 37 seconds and one review round. Held-out assertions remained private. This was the only live attempt on the final revision.

Use `npm.cmd run bench:apps` to run the three applications on the current checkout. For repeated trials see the [benchmark guide](../tests/bench/README.md).
