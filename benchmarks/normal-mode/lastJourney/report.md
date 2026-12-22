# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 3/6 | 0 | 3 | 0 | 340.9 | 662 | 4.9 | 210825.0 | 244 | 133 | 70 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | Fail | 662 | 559892 | 43 | 68 | Reached maximum agent turns (40) / challenge — chart [data-day,data-count] $[0][1] expected 1 observed 0, new chart $[0][1] expected 1 observed 0 / heldOut — ch |
| journey-stock | 1 | auto | Pass | 291 | 192988 | 26 | 38 | — |
| journey-releases | 2 | auto | Fail | 380.9 | 167572 | 24 | 34 | Goal paused after five unsuccessful attempts. Inspect Milestone failed: app/client.js GET pages -  POST -  refresh -  error handling - app/client.js public expo |
| journey-stock | 2 | auto | Pass | 301 | 228662 | 29 | 43 | — |
| journey-releases | 3 | auto | Fail | 467.8 | 291310 | 29 | 39 | Goal paused after five unsuccessful attempts. Inspect Milestone failed: app/client.js GET pages -  POST -  refresh -  error handling - app/client.js public expo |
| journey-stock | 3 | auto | Pass | 111.1 | 69947 | 14 | 22 | — |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 0 | 3/6 | 503457 |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | diagnosis | 2250 | 24443 | 207978 | 49002 | explorer 5087, planner 11172, lead 508862 |
| journey-stock | 1 | auto | fix | 9348 | 11446 | 911 | 3775 | lead 19958 |
| journey-releases | 2 | auto | diagnosis | 1830 | 13810 | 36645 | 15510 | explorer 5836, planner 8647, lead 350838 |
| journey-stock | 2 | auto | fix | 9316 | 12487 | 24227 | 4059 | lead 48161 |
| journey-releases | 3 | auto | diagnosis | 2221 | 20283 | 89723 | 15070 | explorer 5486, planner 12445, lead 434737 |
| journey-stock | 3 | auto | fix | 5395 | 6709 | 911 | 3831 | lead 10579 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| journey-releases | 1 | auto | 0/8 | 87463 | Failed: chart [data-day,data-count] $[0] expected ["2023-03-01",1] observed  missing ; new chart $[0] expected ["2023-03-01",1] observed  missing  |
| journey-stock | 1 | auto | 1/1 | 11652 | - |
| journey-stock | 2 | auto | 1/1 | 12568 | - |
| journey-stock | 3 | auto | 1/1 | 11824 | - |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| journey-releases | auto | qwen3-coder | 32768 | 1800 | ddb8083b9c0ea00b | 0/3 | 0/3 | 467.8 | Never passed |
| journey-stock | auto | qwen3-coder | 32768 | 1800 | f3f3a2357ff84b0e | 3/3 | 3/3 | 291.0 | Always passed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| journey-releases | 1 | auto | 29 | 4 | 1 | 0 | 0 | 0 | 0 |
| journey-stock | 1 | auto | 12 | 4 | 2 | 1993 | 0 | 0 | 0 |
| journey-releases | 2 | auto | 13 | 7 | 2 | 1791 | 0 | 0 | 0 |
| journey-stock | 2 | auto | 14 | 5 | 3 | 1450 | 0 | 0 | 0 |
| journey-releases | 3 | auto | 13 | 7 | 2 | 0 | 0 | 0 | 0 |
| journey-stock | 3 | auto | 8 | 2 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
