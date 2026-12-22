# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| team | 1/2 | 0 | 1 | 0 | 102.4 | 180 | 17.6 | n/a | 23 | 9 | 5 |
| auto | 2/2 | 0 | 2 | 0 | 33.8 | 53.6 | 106.5 | 18323.5 | 12 | 2 | 2 |

2 matched pairs. Only team mode passed 0, only auto mode passed 1, and both modes had the same outcome on 1.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| stripe-events | 1 | team | Timeout | 180 | n/a | 21 | 18 | Interrupted / challenge — For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] $ expected f |
| stripe-events | 1 | auto | Pass | 53.6 | 26980 | 8 | 8 | — |
| next-filter | 1 | team | Pass | 24.8 | 14196 | 9 | 5 | — |
| next-filter | 1 | auto | Pass | 14 | 9667 | 4 | 4 | — |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 0 | 1/1 | 18324 |
| team | 1 | 0 | 0 | 0/1 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| stripe-events | 1 | auto | fix | 1882 | 4067 | 8885 | 569 | lead 52843 |
| stripe-events | 1 | team | fix | 1891 | 8797 | 41397 | 1333 | explorer 2929, planner 2680, lead 172512 |
| next-filter | 1 | team | fix | 1849 | 2705 | 5953 | 614 | explorer 2723, planner 1943, lead 15101, reviewer 1875, tester 2005 |
| next-filter | 1 | auto | fix | 1694 | 2509 | 3080 | 488 | lead 13012 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| stripe-events | 1 | auto | 1/1 | 128 | - |
| stripe-events | 1 | team | 0/4 | 517 | Failed: For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] $ expected false observed true |
| next-filter | 1 | team | 1/1 | 497 | - |
| next-filter | 1 | auto | 1/1 | 489 | - |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| stripe-events | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-events | 1 | team | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| next-filter | 1 | team | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| next-filter | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
