# BridgeBench results

Model turing · 65536 tokens

Lead thinking disabled by request.

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| single | 1/2 | 0 | 2 | 0 | 291.6 | 360 | 6.2 | n/a | 40 | 7 | 0 |

0 matched pairs. Only team mode passed 0, only single mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| rename | 1 | single | Pass | 223.3 | 25745 | 7 | 19 | — |
| sins-recovery | 1 | single | Timeout | 360 | n/a | 12 | 21 | Interrupted |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| single | 1 | 1 | 0 | n/a | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| rename | 1 | single | refactor | 2611 | 4868 | 7475 | 312 | lead 222899 |
| sins-recovery | 1 | single | modding | 3322 | 8614 | 21278 | 25 | lead 359945 |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| rename | 1 | single | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| sins-recovery | 1 | single | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
