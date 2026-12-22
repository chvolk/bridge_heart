# BridgeBench results

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| single | 2/3 | 0 | 2 | 0 | 67.1 | 24861.0 | 49 | 19 | 9 |
| team | 0/3 | 0 | 3 | 0 | 100.7 | 84901.0 | 80 | 52 | 5 |

3 matched pairs. Only team mode passed 0, only single mode passed 2, and both modes had the same outcome on 1.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| printer | 1 | single | Pass | 24.8 | 14197 | 7 | 9 | — |
| printer | 1 | team | Correct, incomplete | 148 | 84901 | 30 | 27 | Three specialist reviews requested further changes. Resume after inspecting findings. / The offline Reception printer's host was not updated despite inventory h |
| capacity | 1 | single | Fail | 130.2 | 88391 | 23 | 27 | Goal paused after five unsuccessful attempts. Inspect C:\bridge-bench\capacity.json / examples — Check threshold and lowest drive / challenge — Incorrect tie or |
| capacity | 1 | team | Correct, incomplete | 67.4 | 44401 | 19 | 20 | Goal paused: repeated diagnostics without progress. file_write: Error: No change / The capacity.json output doesn't meet the requirements for sorting and filter |
| service | 1 | single | Pass | 67.1 | 24861 | 11 | 13 | — |
| service | 1 | team | Correct, incomplete | 100.7 | 94963 | 33 | 33 | Three specialist reviews requested further changes. Resume after inspecting findings. / The system should select the lowest available port from the allowed rang |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| printer | 1 | single | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| printer | 1 | team | 5 | 1 | 0 | 0 | 3 | 3 | 0 |
| capacity | 1 | team | 5 | 0 | 0 | 749 | 1 | 1 | 0 |
| capacity | 1 | single | 4 | 0 | 4 | 0 | 0 | 0 | 0 |
| service | 1 | single | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| service | 1 | team | 8 | 0 | 0 | 0 | 3 | 3 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial and timeout.
