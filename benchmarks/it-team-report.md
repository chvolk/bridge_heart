# BridgeBench results

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| team | 2/3 | 0 | 3 | 0 | 45.4 | 24045.0 | 66 | 34 | 8 |

0 matched pairs. Only team mode passed 0, only single mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| capacity | 1 | team | Pass | 17.9 | 16090 | 10 | 7 | — |
| service | 1 | team | Correct, incomplete | 149.3 | 209156 | 48 | 49 | Three specialist reviews requested further changes. Resume after inspecting findings. / The port configuration update failed to use the lowest available port fr |
| printer | 1 | team | Pass | 45.4 | 24045 | 16 | 10 | — |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| capacity | 1 | team | 1 | 0 | 0 | 0 | 1 | 0 | 0 |
| service | 1 | team | 12 | 4 | 0 | 0 | 6 | 6 | 0 |
| printer | 1 | team | 2 | 0 | 0 | 0 | 4 | 3 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial and timeout.
