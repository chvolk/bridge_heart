# BridgeBench results

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 5/6 | 0 | 5 | 0 | 24.0 | 146.9 | 69.6 | 21159.5 | 57 | 18 | 8 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| fabric-update | 1 | auto | Pass | 20.6 | 19207 | 6 | 6 | — |
| luanti-item | 1 | auto | Fail | 146.9 | 135033 | 27 | 26 | Goal paused after five unsuccessful attempts. Inspect Run mod_check on the current mod.conf and lua list containing init.lua successfully before diagnostics. /  |
| legacy-video | 1 | auto | Pass | 15.4 | 14326 | 5 | 5 | — |
| mod-order | 1 | auto | Pass | 17.8 | 20390 | 7 | 7 | — |
| pak-release | 1 | auto | Pass | 30.5 | 26154 | 8 | 7 | — |
| wad-release | 1 | auto | Pass | 27.3 | 21929 | 7 | 6 | — |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 0 | 0/1 | 47408 |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| fabric-update | 1 | auto | modding | 2560 | 3530 | 9691 | 8 | lead 20544 |
| luanti-item | 1 | auto | diagnosis | 2221 | 7758 | 45761 | 9 | lead 146849 |
| legacy-video | 1 | auto | modding | 2417 | 3027 | 6015 | 2 | lead 15371 |
| mod-order | 1 | auto | modding | 2118 | 3186 | 11448 | 1 | lead 17734 |
| pak-release | 1 | auto | modding | 1449 | 4093 | 9743 | 4 | lead 30492 |
| wad-release | 1 | auto | modding | 1621 | 3693 | 6821 | 1 | lead 27292 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| fabric-update | 1 | auto | 1/1 | 0 | - |
| legacy-video | 1 | auto | 1/1 | 0 | - |
| mod-order | 1 | auto | 1/1 | 0 | - |
| pak-release | 1 | auto | 1/1 | 0 | - |
| wad-release | 1 | auto | 1/1 | 0 | - |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| fabric-update | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| luanti-item | 1 | auto | 0 | 0 | 3 | 1465 | 0 | 0 | 0 |
| legacy-video | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| mod-order | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| pak-release | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| wad-release | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
