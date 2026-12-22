# BridgeBench results

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| single | 1/3 | 1 | 1 | 0 | 136.5 | n/a | 32 | 5 | 4 |
| team | 0/3 | 0 | 1 | 0 | 360.0 | n/a | 58 | 20 | 15 |

3 matched pairs. Only team mode passed 0, only single mode passed 1, and both modes had the same outcome on 2.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| tasks | 1 | single | False completion | 132.7 | 40205 | 9 | 9 | heldOut — TimeoutError: locator.click: Timeout 3000ms exceeded. Call log:  [2m  - waiting for locator('#tasks button.remove').last() [22m  |
| tasks | 1 | team | Correct, incomplete | 357.5 | 216312 | 31 | 23 | Three specialist reviews requested further changes. Resume after inspecting findings. / Test verification shows behavior checks passed for task addition and cou |
| engine | 1 | single | Timeout | 360 | n/a | 10 | 9 | Interrupted / examples — TimeoutError: locator.click: Timeout 3000ms exceeded. Call log:  [2m  - waiting for locator('#market button').filter({ hasText: 'Genera |
| engine | 1 | team | Timeout | 360 | n/a | 14 | 10 | Interrupted / examples — TimeoutError: locator.click: Timeout 3000ms exceeded. Call log:  [2m  - waiting for locator('#market button').filter({ hasText: 'Genera |
| duel | 1 | single | Pass | 136.5 | 129974 | 14 | 14 | — |
| duel | 1 | team | Timeout | 360 | n/a | 28 | 25 | Interrupted / examples — Duel failed: Redistribution: Gain exactly two materials expected 10, got 8 / challenge — Duel failed: Redistribution: Gain exactly two  |

## Recovery and review

| Task | Trial | Mode | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|
| tasks | 1 | single | 0 | 0 | 0 | 0 | 0 |
| tasks | 1 | team | 0 | 0 | 3 | 4 | 1 |
| engine | 1 | team | 1 | 0 | 0 | 0 | 0 |
| engine | 1 | single | 1 | 0 | 0 | 0 | 0 |
| duel | 1 | single | 0 | 0 | 0 | 0 | 0 |
| duel | 1 | team | 3 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial and timeout.
