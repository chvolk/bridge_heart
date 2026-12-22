# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 0/3 | 0 | 0 | 0 | 722.4 | 782.9 | 0.0 | 555312.0 | 195 | 127 | 33 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | Fail | 782.9 | 555312 | 39 | 62 | Independent verification limit reached. Inspect the unresolved checks before resuming. / challenge — Browser step show exact text Loading while the list request |
| journey-releases | 2 | auto | Fail | 722.4 | 551678 | 43 | 60 | Reached maximum agent turns (40) / challenge — Browser step filter to empty and reset TimeoutError: locator.fill: Timeout 4000ms exceeded. Call log:   - waiting |
| journey-releases | 3 | auto | Fail | 677.4 | 571480 | 47 | 73 | Reached maximum agent turns (40) / Two critical issues found: 1) service.py ingest function incorrectly sets 'units': None during import, violating contract tha |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 2 | 0/3 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | application | 2183 | 24374 | 209610 | 46114 | explorer 5086, planner 4286, lead 614022 |
| journey-releases | 2 | auto | diagnosis | 2204 | 24584 | 165216 | 32001 | explorer 5088, planner 10216, lead 608201 |
| journey-releases | 3 | auto | diagnosis | 2057 | 24992 | 252831 | 56472 | explorer 5854, planner 9095, lead 518114, reviewer 23497, tester 2474 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| journey-releases | 1 | auto | 0/8 | 112974 | Failed: Browser step show exact text Loading while the list request is pending TimeoutError: locator.waitFor: Timeout 4000ms exceeded. Call log:   - waiting for |
| journey-releases | 2 | auto | 0/5 | 66888 | Failed: Browser step filter to empty and reset TimeoutError: locator.fill: Timeout 4000ms exceeded. Call log:   - waiting for getByLabel('Since', { exact: true  |
| journey-releases | 3 | auto | 1/5 | 61848 | Failed: fits viewport [390,768,1440,320] $[3] expected true observed false |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| journey-releases | auto | qwen3-coder | 32768 | 1800 | 6de222ef7e194363 | 0/3 | 0/3 | 722.4 | Never passed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| journey-releases | 1 | auto | 27 | 3 | 0 | 0 | 0 | 0 | 0 |
| journey-releases | 2 | auto | 21 | 5 | 2 | 3765 | 0 | 0 | 0 |
| journey-releases | 3 | auto | 33 | 4 | 1 | 760 | 2 | 2 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
