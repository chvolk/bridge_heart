# BridgeBench results

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| team | 0/2 | 0 | 1 | 0 | 189.8 | 94324.5 | 34 | 17 | 2 |

0 matched pairs. Only team mode passed 0, only single mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| csv | 1 | team | Correct, incomplete | 101.5 | 48770 | 21 | 13 | Three specialist reviews requested further changes. Resume after inspecting findings. / Found a bug in null/undefined handling and missing test coverage for edg |
| api | 1 | team | Fail | 278.2 | 139879 | 29 | 21 | Three specialist reviews requested further changes. Resume after inspecting findings. / Test failed due to incorrect path matching implementation / challenge —  |

## Recovery and review

| Task | Trial | Mode | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|
| csv | 1 | team | 0 | 0 | 3 | 3 | 0 |
| api | 1 | team | 0 | 0 | 3 | 6 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial and timeout.
