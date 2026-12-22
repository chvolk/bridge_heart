# BridgeBench results

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| team | 1/5 | 0 | 2 | 0 | 214.3 | n/a | 79 | 23 | 21 |

0 matched pairs. Only team mode passed 0, only single mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| tasks | 1 | team | Pass | 214.3 | 85343 | 21 | 13 | — |
| csv | 1 | team | Correct, incomplete | 152.4 | 81425 | 25 | 18 | Goal paused: repeated diagnostics without progress. file_write: Error: No change, unfinished todo items / Test results show encodeRow function passes basic beha |
| api | 1 | team | Fail | 135.5 | 60355 | 17 | 14 | Goal paused after five unsuccessful attempts. Inspect Failed: lookup Error: page.evaluate: TypeError: Cannot read properties of null (reading 'id') / examples — |
| engine | 1 | team | Timeout | 360 | n/a | 16 | 11 | Interrupted / examples — Error: Expected a clickable #market button containing Generator. Observed buttons: [] / challenge — Error: Expected a clickable #market |
| duel | 1 | team | Timeout | 360 | n/a | 27 | 23 | Interrupted / examples — Duel failed: Redistribution: Gain exactly two materials expected 10, got 8 Resource Shortage: Opponent loses two materials expected 3,  |

## Recovery and review

| Task | Trial | Mode | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|
| tasks | 1 | team | 0 | 0 | 3 | 2 | 0 |
| csv | 1 | team | 1 | 1100 | 2 | 4 | 0 |
| api | 1 | team | 2 | 0 | 0 | 0 | 0 |
| engine | 1 | team | 1 | 0 | 0 | 0 | 0 |
| duel | 1 | team | 3 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial and timeout.
