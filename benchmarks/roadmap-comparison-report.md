# BridgeBench results

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| team | 2/3 | 0 | 3 | 0 | 34.6 | 91.3 | 46.3 | 13977.0 | 41 | 11 | 1 |
| auto | 2/3 | 0 | 3 | 0 | 48.8 | 107.4 | 36.1 | 18868.0 | 41 | 14 | 1 |

3 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 3.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| capacity | 1 | team | Pass | 29.6 | 13977 | 9 | 6 | — |
| capacity | 1 | auto | Pass | 43.4 | 18138 | 7 | 9 | — |
| rename | 1 | team | Correct, incomplete | 91.3 | 107332 | 35 | 29 | Goal paused: repeated diagnostics without progress. multi_edit: Error: old_string not found. Check exact whitespace and spelling. Possible match near line 1 (ve |
| rename | 1 | auto | Correct, incomplete | 107.4 | 83800 | 30 | 24 | Goal paused: repeated diagnostics without progress. multi_edit: Error: old_string not found. Check exact whitespace and spelling. Possible match near line 1 (ve |
| printer | 1 | team | Pass | 34.6 | 12865 | 9 | 6 | — |
| printer | 1 | auto | Pass | 48.8 | 18868 | 8 | 8 | — |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 1 | 2 | 0/1 | 40269 |
| team | 0 | 1 | 2 | 0/1 | 44725 |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| capacity | 1 | auto | operations | 1143 | n/a | n/a | 5 | n/a |
| capacity | 1 | team | operations | 1476 | n/a | n/a | 1 | n/a |
| rename | 1 | team | refactor | 1174 | n/a | n/a | 955 | n/a |
| rename | 1 | auto | refactor | 1618 | n/a | n/a | 1012 | n/a |
| printer | 1 | auto | operations | 2664 | n/a | n/a | 0 | n/a |
| printer | 1 | team | operations | 2643 | n/a | n/a | 1 | n/a |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| capacity | 1 | auto | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| capacity | 1 | team | 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| rename | 1 | team | 0 | 0 | 0 | 0 | 2 | 2 | 0 |
| rename | 1 | auto | 0 | 0 | 0 | 1694 | 2 | 2 | 0 |
| printer | 1 | auto | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| printer | 1 | team | 1 | 0 | 0 | 0 | 1 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
