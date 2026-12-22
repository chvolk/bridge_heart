# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 10/12 | 0 | 10 | 0 | 19.0 | 180 | 52.4 | n/a | 90 | 10 | 17 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| api | 1 | auto | Pass | 178 | 88659 | 15 | 15 | — |
| counter | 1 | auto | Pass | 19 | 18876 | 6 | 6 | — |
| docs-version | 1 | auto | Pass | 12 | 11763 | 5 | 5 | — |
| compat-unknown | 1 | auto | Pass | 13.9 | 11892 | 5 | 5 | — |
| api | 2 | auto | Timeout | 180 | n/a | 14 | 13 | Interrupted / examples — lookup expected (()= {const response=handle('GET','/notes/8',[{id:8}]);if(response?.status!==200  response?.body?.id!==8)throw Error('G |
| counter | 2 | auto | Pass | 31 | 18876 | 6 | 6 | — |
| docs-version | 2 | auto | Pass | 19 | 11763 | 5 | 5 | — |
| compat-unknown | 2 | auto | Pass | 13 | 11922 | 5 | 5 | — |
| api | 3 | auto | Timeout | 180 | n/a | 13 | 12 | Interrupted / examples — list expected handle('GET','/notes',[{id:2}]).body[0].id===2 Error: page.evaluate: TypeError: Cannot read properties of null (reading ' |
| counter | 3 | auto | Pass | 22.5 | 23570 | 7 | 7 | — |
| docs-version | 3 | auto | Pass | 9.5 | 14644 | 6 | 6 | — |
| compat-unknown | 3 | auto | Pass | 8.8 | 11825 | 5 | 5 | — |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 2 | 0 | 0 | 2/4 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| api | 1 | auto | fix | 3158 | 8706 | 38219 | 983 | lead 176823 |
| counter | 1 | auto | fix | 2088 | 3382 | 9932 | 364 | lead 18410 |
| docs-version | 1 | auto | research | 1132 | 2505 | 4955 | 3 | lead 11983 |
| compat-unknown | 1 | auto | fix | 1680 | 2531 | 4986 | 2 | lead 13909 |
| api | 2 | auto | diagnosis | 335 | 6896 | 17926 | 788 | lead 179205 |
| counter | 2 | auto | fix | 3383 | 3382 | 9932 | 357 | lead 30404 |
| docs-version | 2 | auto | research | 2285 | 2505 | 4955 | 1 | lead 18989 |
| compat-unknown | 2 | auto | fix | 1559 | 2541 | 4986 | 0 | lead 12951 |
| api | 3 | auto | fix | 1985 | 7715 | 27461 | 662 | lead 179328 |
| counter | 3 | auto | fix | 517 | 4103 | 18371 | 3539 | lead 18766 |
| docs-version | 3 | auto | research | 138 | 2647 | 13198 | 1 | lead 9528 |
| compat-unknown | 3 | auto | fix | 172 | 2512 | 10630 | 1 | lead 8743 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| api | 1 | auto | 1/1 | 136 | - |
| counter | 1 | auto | 1/1 | 186 | - |
| docs-version | 1 | auto | 1/1 | 0 | - |
| compat-unknown | 1 | auto | 1/1 | 0 | - |
| counter | 2 | auto | 1/1 | 198 | - |
| docs-version | 2 | auto | 1/1 | 0 | - |
| compat-unknown | 2 | auto | 1/1 | 0 | - |
| counter | 3 | auto | 1/1 | 172 | - |
| docs-version | 3 | auto | 1/1 | 0 | - |
| compat-unknown | 3 | auto | 1/1 | 0 | - |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| api | auto | qwen3-coder | 32768 | 180 | 7a28ca59ab3c70e2 | 1/3 | 1/3 | 180.0 | Mixed |
| counter | auto | qwen3-coder | 32768 | 180 | b1b5db7341b65d49 | 3/3 | 3/3 | 22.5 | Always passed |
| docs-version | auto | qwen3-coder | 32768 | 180 | e32c0b83b4e6636a | 3/3 | 3/3 | 12.0 | Always passed |
| compat-unknown | auto | qwen3-coder | 32768 | 180 | dbd8b1494f62c2f5 | 3/3 | 3/3 | 13.0 | Always passed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| api | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| counter | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| docs-version | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-unknown | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| api | 2 | auto | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| counter | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| docs-version | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-unknown | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| api | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| counter | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| docs-version | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-unknown | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
