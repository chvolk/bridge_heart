# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 1/2 | 0 | 1 | 0 | 95.2 | 166.3 | 18.9 | 39883.0 | 19 | 5 | 6 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| api | 1 | auto | Fail | 166.3 | 60074 | 13 | 13 | Goal paused after five unsuccessful attempts. Inspect Failed: lookup expected handle('GET','/notes/8',[{id:8}]).body.id===8 Error: page.evaluate: TypeError: Can |
| counter | 1 | auto | Pass | 24 | 19692 | 6 | 6 | — |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 0 | 0/1 | 79766 |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| api | 1 | auto | diagnosis | 2006 | 7264 | 7119 | 714 | lead 165591 |
| counter | 1 | auto | fix | 2200 | 3519 | 9976 | 359 | lead 23413 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| counter | 1 | auto | 1/1 | 207 | - |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| api | 1 | auto | 0 | 0 | 2 | 0 | 0 | 0 | 0 |
| counter | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
