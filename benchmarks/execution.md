# Milestone execution and IT trials

The local qwen3-coder model ran with a 32,768-token context on the DGX Spark. IT trials used a 180-second limit per attempt. The application trial used 360 seconds. The time budget excludes final scoring.

All model edits were confined to allowlisted in-memory files. The IT scenarios used synthetic inventory, logs and configuration. They exercised reasoning over records, arithmetic, diagnosis and file changes. They did not operate devices or manage running services. The application ran inside sandboxed Chromium.

Each pass required both a completed goal and successful public, challenge and held-out scoring. Correct but incomplete means the final files passed the probes and Bridge stopped before declaring success. There was one attempt per mode and task per run. Each retest used a revised workflow. These results are useful for diagnosing behavior and cannot establish a stable performance difference.

## Paired runs

| Workload | Initial single | Initial team | Revised single | Revised team |
|---|---|---|---|---|
| Printer queue | Pass, 24.8s | Correct but incomplete | Pass, 31.1s | Pass, 24.2s |
| Disk capacity | Failed | Correct but incomplete | Pass, 37.0s | Timeout |
| Service conflict | Pass, 67.1s | Correct but incomplete | Pass, 43.9s | Correct but incomplete |

The [initial comparison](it-initial-report.md) exposed repeated objections to correct files. The [second comparison](it-paired-report.md) added more specific evidence and a second source review for disputed milestone results. The solo workflow passed all three cases. The team reviewer still requested nonexistent fallback behavior in static configuration.

## Targeted retests

After adding a fixed-operation calculator and guidance for static configuration, the [team run](it-team-report.md) produced three correct outputs and two completed goals. Capacity used one calculator call for four records and completed in 17.9 seconds. The printer task completed in 45.4 seconds. The service reviewer repeatedly preferred 8003 to 8002 even though both were available. The milestone checks caught four regressions and prevented an incorrect final result.

A [separate service retest](it-service-report.md) supplied the observed sorted free ports and verified field values to the reviewer. It passed in 23.2 seconds with one review round. The [raw service result](it-service-results.json) is separate from the previous team run. Only this task was rerun after the final evidence change.

The [engine-builder trial](engine-milestones-report.md) failed the first milestone four times and timed out. The market had no matching buttons at final scoring. The checkpoint identified the blocker but the model did not fix it.

## Reproduce

Run `npm.cmd run bench:it` from the project root. See the [benchmark guide](../tests/bench/README.md) for dependencies and repetition options. Raw scores are available for the [initial](it-initial-results.json), [revised](it-paired-results.json), [team](it-team-results.json) and [engine](engine-milestones-results.json) trials.
