# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 3/6 | 0 | 3 | 0 | 242.2 | 507.8 | 6.6 | 103528.5 | 125 | 46 | 38 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | Fail | 422.5 | 174057 | 21 | 23 | Goal paused after five unsuccessful attempts. Inspect Milestone failed: service.py database -  organization scope -  HTTP rows and export permissions - service. |
| journey-stock | 1 | auto | Pass | 90.7 | 61252 | 13 | 19 | — |
| journey-releases | 2 | auto | Fail | 302.1 | 118287 | 18 | 20 | Goal paused after five unsuccessful attempts. Inspect Milestone failed: service.py database -  organization scope -  HTTP rows and export permissions - service. |
| journey-stock | 2 | auto | Pass | 131.8 | 67027 | 14 | 20 | — |
| journey-releases | 3 | auto | Fail | 507.8 | 150400 | 19 | 21 | Goal paused after five unsuccessful attempts. Inspect Milestone failed: service.py database -  organization scope -  HTTP rows and export permissions - service. |
| journey-stock | 3 | auto | Pass | 182.2 | 88770 | 16 | 22 | — |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 0 | 3/6 | 219931 |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | diagnosis | 2144 | 16030 | 34496 | 6656 | explorer 5481, planner 9494, lead 400760 |
| journey-stock | 1 | auto | fix | 3836 | 6026 | 867 | 3791 | lead 8101 |
| journey-releases | 2 | auto | diagnosis | 2464 | 11224 | 16383 | 5789 | explorer 5392, planner 9866, lead 281008 |
| journey-stock | 2 | auto | fix | 7214 | 6243 | 867 | 3745 | lead 15047 |
| journey-releases | 3 | auto | diagnosis | 3193 | 15091 | 24763 | 5767 | explorer 8192, planner 17295, lead 476523 |
| journey-stock | 3 | auto | fix | 8314 | 8444 | 8716 | 3773 | lead 55414 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| journey-stock | 1 | auto | 1/1 | 12917 | - |
| journey-stock | 2 | auto | 1/1 | 11507 | - |
| journey-stock | 3 | auto | 1/1 | 11408 | - |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| journey-releases | auto | qwen3-coder | 32768 | 1800 | fd9e214dc93ec4f4 | 0/3 | 0/3 | 422.5 | Never passed |
| journey-stock | auto | qwen3-coder | 32768 | 1800 | f0626b6914136d76 | 3/3 | 3/3 | 131.8 | Always passed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| journey-releases | 1 | auto | 5 | 5 | 2 | 0 | 0 | 0 | 0 |
| journey-stock | 1 | auto | 6 | 1 | 0 | 0 | 0 | 0 | 0 |
| journey-releases | 2 | auto | 5 | 5 | 2 | 0 | 0 | 0 | 0 |
| journey-stock | 2 | auto | 6 | 1 | 0 | 0 | 0 | 0 | 0 |
| journey-releases | 3 | auto | 5 | 5 | 2 | 0 | 0 | 0 | 0 |
| journey-stock | 3 | auto | 6 | 1 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
