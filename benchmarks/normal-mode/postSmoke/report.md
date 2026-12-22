# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 4/7 | 0 | 5 | 0 | 12.9 | 180 | 30.9 | n/a | 82 | 36 | 7 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| api | 1 | auto | Timeout | 180 | n/a | 16 | 15 | Interrupted / challenge — wrong prefix |
| counter | 1 | auto | Correct, incomplete | 64.4 | 61085 | 13 | 12 | Goal paused: repeated diagnostics without progress. range_edit: Error: range_edit: data/anchor must NOT have more than 240 characters |
| docs-version | 1 | auto | Pass | 12.9 | 11817 | 5 | 5 | — |
| compat-unknown | 1 | auto | Timeout | 180 | n/a | 34 | 33 | Interrupted / challenge — Recheck only these fields against the records already received: method (expected object), citation (expected object) / heldOut — Reche |
| compat-url-kit | 1 | auto | Pass | 12 | 11709 | 5 | 5 | — |
| compat-time-format | 1 | auto | Pass | 8.3 | 14136 | 6 | 6 | — |
| compat-grid-reader | 1 | auto | Pass | 9 | 14291 | 6 | 6 | — |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 2 | 1 | 0 | 0/2 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| api | 1 | auto | diagnosis | 1943 | 9495 | 28185 | 966 | lead 178730 |
| counter | 1 | auto | fix | 3066 | 6009 | 33765 | 1239 | lead 63114 |
| docs-version | 1 | auto | research | 1931 | 2520 | 4964 | 3 | lead 12851 |
| compat-unknown | 1 | auto | fix | 1717 | 9965 | 144941 | 2 | lead 179977 |
| compat-url-kit | 1 | auto | fix | 1447 | 2489 | 4917 | 1 | lead 11985 |
| compat-time-format | 1 | auto | fix | 207 | 2543 | 12949 | 1 | lead 8250 |
| compat-grid-reader | 1 | auto | fix | 124 | 2569 | 13022 | 2 | lead 8994 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| api | 1 | auto | 0/2 | 263 | Failed: wrong prefix |
| docs-version | 1 | auto | 1/1 | 0 | - |
| compat-unknown | 1 | auto | 0/11 | 0 | Failed: Recheck only these fields against the records already received: method (expected object), citation (expected object) |
| compat-url-kit | 1 | auto | 1/1 | 0 | - |
| compat-time-format | 1 | auto | 1/1 | 0 | - |
| compat-grid-reader | 1 | auto | 1/1 | 0 | - |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| api | 1 | auto | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| counter | 1 | auto | 0 | 0 | 0 | 1030 | 0 | 0 | 0 |
| docs-version | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-unknown | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-url-kit | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-time-format | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-grid-reader | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
