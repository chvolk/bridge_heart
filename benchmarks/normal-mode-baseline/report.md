# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 2/3 | 0 | 2 | 0 | 125.6 | 146 | 24.9 | 72140.0 | 59 | 31 | 7 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| api | 1 | auto | Pass | 125.6 | 72140 | 15 | 15 | — |
| counter | 1 | auto | Pass | 17.7 | 19694 | 6 | 6 | — |
| docs-version | 1 | auto | Fail | 146 | 202636 | 40 | 38 | Reached maximum agent turns (40) / challenge — Recheck only these fields against the records already received: method (expected string), citation (expected stri |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 0 | 1/2 | 147235 |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| api | 1 | auto | diagnosis | 1472 | 6817 | 24482 | 910 | lead 124495 |
| counter | 1 | auto | fix | 1964 | 3520 | 9977 | 411 | lead 17046 |
| docs-version | 1 | auto | diagnosis | 1556 | 8721 | 126011 | 6 | lead 145926 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| api | 1 | auto | 1/1 | 142 | - |
| counter | 1 | auto | 1/1 | 199 | - |
| docs-version | 1 | auto | 0/4 | 0 | Failed: Recheck only these fields against the records already received: method (expected string), citation (expected string) |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| api | 1 | auto | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| counter | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| docs-version | 1 | auto | 0 | 0 | 1 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
