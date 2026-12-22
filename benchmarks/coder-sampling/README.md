# Normal Mode Coder sampling experiment

**Keep server defaults.** In 24 scored attempts the profiles tied at 5/12 each. The candidate cleared more client integration checks but did not complete a dashboard. Three seeds per task give a useful failure analysis and limited evidence about future success rates. Compare the official tool template separately before changing context size or server tuning.

## New full-stack dashboard

[Matched results](dashboard/comparison.md) · [Trial details](dashboard/report.md) · [Request records](dashboard/results.json) · [Manifest](dashboard/manifest.json)

| Final checks passed | Baseline | Candidate |
| --- | ---: | ---: |
| Database, organization scope and HTTP service | 3/3 | 3/3 |
| API client including pagination and refresh | 0/3 | 2/3 |
| Full browser journey | 0/3 | 0/3 |

Four attempts retrieved only the first page and missed the third record. On the two candidate attempts with a passing client, [seed 202](dashboard/journey-releases-auto-2-qwen-before-768.png) failed the watchlist refresh and [seed 303](dashboard/journey-releases-auto-3-qwen-before-768.png) showed no results on a filtered deep link. The screenshots show the pre-interaction state. Both profiles withheld completion every time. Four runs hit 40 turns and two baseline runs hit the repeated failure limit. No dashboard run timed out.

The candidate consumed 2,073.9 agent seconds and 44,465 generated tokens, compared with 1,701.5 seconds and 38,889 tokens for baseline. It had fewer unchanged repeats (7 versus 12) and more total repeated requests (75 versus 63) across a larger number of turns. The experiment does not establish the template or context length as the cause.

Across all six runs the lead prefix fingerprint stayed constant within each session. The highest lead prompt was 24,313 tokens. Four older-result trim events and six history compactions occurred. All six summary requests hit their own 512-token limit, so Bridge used its deterministic transcript excerpts. No lead completion hit its length cap. The two baseline runs without summaries also failed pagination.

## Focused repairs

[Matched results](focused/comparison.md) · [Trial details](focused/report.md) · [Request records](focused/results.json) · [Manifest](focused/manifest.json)

| Task | Baseline | Candidate |
| --- | ---: | ---: |
| API repair | 2/3 | 2/3 |
| Responsive layout | 1/3 | 0/3 |
| Simulated subscription events | 2/3 | 3/3 |
| Total | 5/9 | 5/9 |

The profiles exchanged two wins each. The candidate completed the event-ordering fixture consistently. In responsive layout, five of six attempts left the articles stacked at 768px. Baseline also reported success on an API implementation that failed the held-out zero case.

The candidate used 950.4 agent seconds against 1,082.3 for baseline. It repeated 16 unchanged calls against 20. Three candidate runs timed out against one for baseline. Each timeout lost the final usage record, so reported token totals are lower bounds. A fast failed attempt also reduces total time.

## Controls

Both arms used Karen's Normal Mode `qwen3-coder` endpoint with one 32,768-token slot, one task at a time. Each fixture and seed ran once per profile with alternating order. Both used adaptive routing, the stable layout, the same tool availability, independent scoring and the same Bridge source fingerprint. Seeds were 101, 202 and 303. The agent could use up to 40 turns. The focused time limit was 180 seconds per attempt, the dashboard limit 1,800 seconds. Cache state and external load were uncontrolled. Only the lead's five sampling fields varied within a pair.

| Request field | baseline | qwen |
| --- | ---: | ---: |
| temperature | 0.2 | 0.7 |
| top_k | 40 | 20 |
| top_p | 0.9 | 0.8 |
| min_p | 0.05 | 0 |
| repeat_penalty | 1 | 1.05 |

Bridge sent all five fields and the seed at the top level of the request body, including repairs. Summaries and acceptance checks used explicit baseline values. Specialists used the baseline with temperature zero. The request log records client settings and reported usage for each logical request. Transport retries within the SDK count together. An omitted setting outside this experiment inherits the server default. No server config, template, model or context change was part of this test.

The model only had synthetic in-memory workspaces and approved virtual operations. The lab ran generated code in disposable offline containers with no host mounts. PostgreSQL used temporary memory storage. Authentication, events and billing were local doubles. Only the controller wrote reports and captured screenshots. No production integrations were exercised.

## Context and recovery

The [previous dashboard attempts](../normal-mode/chartCheck/results.json) reached 24,374, 24,584 and 24,992 prompt tokens. Bridge targets 24,576 input tokens at 32K to reserve 8,192 output tokens. It estimates before each request and calibrates using the previous response. Actual input can exceed that target. The largest previous prompt left 7,776 tokens. The previous summary counter did not include trimmed results. Duplicate suppression removed 0, 3,765 and 760 characters respectively. These measurements alone cannot attribute the failures to context pressure.

The paired build counts trims, summaries and duplicate suppression separately. Each request records the finish reason, elapsed time and any usage the server returned. Lead requests also record the estimated prompt, output ceiling and a fingerprint of the system prompt and tools. A constant fingerprint checks those two components only. Cache hits are measured separately from reported cached tokens.

Bridge compares nested argument objects independently of key order and keeps array order. It tracks tool name, arguments, workspace directory, result and success, ignoring elapsed times in diagnostics. An observed successful edit resets the unchanged-call tracker. Two matching observations trigger advice and four can pause a stalled goal. Repeated failures can require a fresh inspection before another edit. The verifier still runs after changes. A truncated tool call never dispatches.

After the paired build was loaded, a separate patch added up to 512 tokens of early compaction margin for multi-message history, kept the output ceiling unchanged, tracked blocked edits in the audit, pinned specialist settings at startup, recorded auxiliary request failures and required an explicit stop for acceptance and summary text. The comparison does not measure the effect of this follow-up patch.

## Follow-up on truncated summaries

[Nine synthetic responses](summary.json) · [Reproduction script](summary.mjs)

Three synthetic histories contained many failed edits followed by a different failing test. Each ran with all three instructions at baseline sampling and the original 512-token limit. The original instruction produced two truncated responses. Both shorter instructions finished all three times but omitted exact details or repeated superseded failures. One even invented edits. The text in the record is untrusted model output.

For Coder, Bridge now compacts using bounded excerpts from the start and most recent end of the retired transcript. The active request, goal state and recent transactions have separate storage. This avoids an extra inference and keeps exact evidence where it fits. Middle content may still be lost. Other models retain their summarizer and use the excerpt on failure. The offline check retained all five target identifiers in all three synthetic inputs within 2,400 characters. This check measures retention only.

```powershell
node --import tsx benchmarks/coder-sampling/summary.mjs --offline
```

## Patched dashboard retest

[Separate seed 101 pair](followup/comparison.md) · [Trial details](followup/report.md) · [Request records](followup/results.json) · [Manifest](followup/manifest.json)

The patched baseline ran 40 turns in 1,492.7 seconds, compacted five times without additional inference and failed the database import check. The candidate paused after repeated failed client edits in 381.9 seconds and still missed the second page. It never needed compaction. Neither reached a correct result. The baseline regressed on the service check compared with the original seed 101 run. This small retest changed multiple factors and cannot isolate the cause. Keep the patch results separate from the original sampling comparison.

Prioritize a standalone repair test starting from an already failing interface. Track which request, response or stored value first diverges, then check whether an edit changed the failing path before recommending another repair. Keep previous passing layers under regression checks.

## Replay

Use Node 22.17 or newer and prepare the [isolated lab](../../tests/bench/README.md) first. Start with no temperature or profile environment overrides. These commands run one paired suite at a time. Supply the resulting folder to the comparison script. A failed task gives the runner a nonzero exit status even when the report is complete.

```powershell
$env:BH_CACHE_LAYOUT="stable"
npm.cmd run bench -- --model qwen3-coder --mode auto --sampling-pair --cases api,ui-overflow,stripe-events --repeat 3 --timeout 180
npm.cmd run bench -- --model qwen3-coder --mode auto --sampling-pair --cases journey-releases --repeat 3 --timeout 1800
node benchmarks/coder-sampling/compare.mjs benchmarks/coder-sampling/focused
node benchmarks/coder-sampling/compare.mjs benchmarks/coder-sampling/dashboard
node benchmarks/coder-sampling/compare.mjs benchmarks/coder-sampling/followup
```

The last three commands recheck the archived trials offline. For fresh comparisons replace each archived path with its corresponding new run folder. To reproduce the shorter retest use the dashboard command with `--repeat 1`. Keep the same source revision and container image within each comparison. Use a separate run to investigate the template, including historical tool calls with nested objects and booleans.
