# BridgeBench results

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| single | 3/3 | 0 | 3 | 0 | 37.0 | 20834.0 | 34 | 9 | 0 |
| team | 1/3 | 0 | 2 | 0 | 173.8 | n/a | 42 | 16 | 5 |

3 matched pairs. Only team mode passed 0, only single mode passed 2, and both modes had the same outcome on 1.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| printer | 1 | single | Pass | 31.1 | 16955 | 8 | 8 | — |
| printer | 1 | team | Pass | 24.2 | 11567 | 9 | 6 | — |
| capacity | 1 | single | Pass | 37 | 20834 | 9 | 12 | — |
| capacity | 1 | team | Timeout | 180 | n/a | 17 | 15 | Interrupted / examples — Observed 2 alerts, first drive E. Recompute 100 * freeGiB / totalGiB for every drive. Include exactly 10% and sort by percentage before |
| service | 1 | single | Pass | 43.9 | 22492 | 10 | 14 | — |
| service | 1 | team | Correct, incomplete | 173.8 | 60394 | 25 | 21 | Goal paused: repeated file_read without progress. The code fails to preserve the original port when no free port is available in the allowed range. Instead of k |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| printer | 1 | single | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| printer | 1 | team | 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| capacity | 1 | team | 2 | 0 | 2 | 0 | 0 | 0 | 0 |
| capacity | 1 | single | 3 | 0 | 0 | 0 | 0 | 0 | 0 |
| service | 1 | single | 4 | 0 | 0 | 0 | 0 | 0 | 0 |
| service | 1 | team | 4 | 0 | 0 | 0 | 4 | 4 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial and timeout.
