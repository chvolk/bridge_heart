# BridgeBench results

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 6/6 | 0 | 6 | 0 | 19.1 | 29 | 180.6 | 21504.0 | 37 | 2 | 0 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| fabric-update | 1 | auto | Pass | 18.6 | 19524 | 6 | 6 | — |
| luanti-item | 1 | auto | Pass | 19.6 | 22447 | 7 | 7 | — |
| legacy-video | 1 | auto | Pass | 12.2 | 14399 | 5 | 5 | — |
| mod-order | 1 | auto | Pass | 17.4 | 20561 | 7 | 7 | — |
| pak-release | 1 | auto | Pass | 22.8 | 22943 | 7 | 6 | — |
| wad-release | 1 | auto | Pass | 29 | 23019 | 7 | 6 | — |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 0 | n/a | 20482 |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| fabric-update | 1 | auto | modding | 1571 | 3610 | 9815 | 9 | lead 18572 |
| luanti-item | 1 | auto | modding | 1792 | 3461 | 10945 | 6 | lead 19555 |
| legacy-video | 1 | auto | modding | 2108 | 3043 | 6054 | 2 | lead 12228 |
| mod-order | 1 | auto | modding | 1855 | 3218 | 11520 | 1 | lead 17379 |
| pak-release | 1 | auto | modding | 2191 | 4012 | 9871 | 3 | lead 22749 |
| wad-release | 1 | auto | modding | 2085 | 3880 | 7260 | 2 | lead 28941 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| fabric-update | 1 | auto | 1/1 | 1 | - |
| luanti-item | 1 | auto | 1/1 | 0 | - |
| legacy-video | 1 | auto | 1/1 | 0 | - |
| mod-order | 1 | auto | 1/1 | 0 | - |
| pak-release | 1 | auto | 1/1 | 0 | - |
| wad-release | 1 | auto | 1/1 | 0 | - |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| fabric-update | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| luanti-item | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| legacy-video | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| mod-order | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| pak-release | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| wad-release | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
