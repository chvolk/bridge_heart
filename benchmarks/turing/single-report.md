# BridgeBench results

Model turing · 65536 tokens

Lead thinking disabled by request.

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| single | 2/4 | 0 | 3 | 0 | 157.2 | 180 | 12.3 | n/a | 43 | 8 | 1 |

0 matched pairs. Only team mode passed 0, only single mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| recurring | 1 | single | Pass | 134.3 | 14048 | 5 | 6 | — |
| printer | 1 | single | Pass | 91.6 | 11943 | 5 | 6 | — |
| rename | 1 | single | Timeout | 180 | n/a | 7 | 20 | Interrupted |
| sins-recovery | 1 | single | Timeout | 180 | n/a | 6 | 11 | Interrupted / tools — Missing verification mod_archive |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| single | 2 | 1 | 0 | 1/1 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| recurring | 1 | single | fix | 2337 | 3109 | 2011 | 474 | lead 133779 |
| printer | 1 | single | operations | 2245 | 2641 | 2830 | 8 | lead 91540 |
| rename | 1 | single | refactor | 2585 | 4302 | 7196 | 268 | lead 179687 |
| sins-recovery | 1 | single | modding | 3296 | 5034 | 7449 | 17 | lead 179972 |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| recurring | 1 | single | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| printer | 1 | single | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| rename | 1 | single | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sins-recovery | 1 | single | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
