# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 12/12 | 0 | 12 | 0 | 9.5 | 14.7 | 342.9 | 14170.0 | 70 | 0 | 0 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| docs-version | 1 | auto | Pass | 10.2 | 11726 | 5 | 5 | — |
| compat-url-kit | 1 | auto | Pass | 12.8 | 14267 | 6 | 6 | — |
| compat-time-format | 1 | auto | Pass | 8.4 | 14251 | 6 | 6 | — |
| compat-grid-reader | 1 | auto | Pass | 8.3 | 14178 | 6 | 6 | — |
| docs-version | 2 | auto | Pass | 8.1 | 11726 | 5 | 5 | — |
| compat-url-kit | 2 | auto | Pass | 12.5 | 14110 | 6 | 6 | — |
| compat-time-format | 2 | auto | Pass | 13.3 | 14162 | 6 | 6 | — |
| compat-grid-reader | 2 | auto | Pass | 14 | 14249 | 6 | 6 | — |
| docs-version | 3 | auto | Pass | 14.7 | 14372 | 6 | 6 | — |
| compat-url-kit | 3 | auto | Pass | 8.2 | 14110 | 6 | 6 | — |
| compat-time-format | 3 | auto | Pass | 8.8 | 14251 | 6 | 6 | — |
| compat-grid-reader | 3 | auto | Pass | 6.7 | 14082 | 6 | 6 | — |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 0 | n/a | 13790 |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| docs-version | 1 | auto | research | 887 | 2498 | 10838 | 5 | lead 10191 |
| compat-url-kit | 1 | auto | fix | 1643 | 2568 | 7336 | 4 | lead 12810 |
| compat-time-format | 1 | auto | fix | 166 | 2566 | 12971 | 1 | lead 8398 |
| compat-grid-reader | 1 | auto | fix | 169 | 2548 | 12951 | 0 | lead 8333 |
| docs-version | 2 | auto | research | 166 | 2498 | 11318 | 2 | lead 8114 |
| compat-url-kit | 2 | auto | fix | 148 | 2540 | 12932 | 0 | lead 12437 |
| compat-time-format | 2 | auto | fix | 181 | 2547 | 12959 | 0 | lead 13311 |
| compat-grid-reader | 2 | auto | fix | 191 | 2562 | 12980 | 0 | lead 14025 |
| docs-version | 3 | auto | research | 188 | 2586 | 13108 | 0 | lead 14697 |
| compat-url-kit | 3 | auto | fix | 169 | 2540 | 12932 | 0 | lead 8174 |
| compat-time-format | 3 | auto | fix | 97 | 2566 | 12991 | 0 | lead 8830 |
| compat-grid-reader | 3 | auto | fix | 152 | 2532 | 12946 | 0 | lead 6701 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| docs-version | 1 | auto | 1/1 | 0 | - |
| compat-url-kit | 1 | auto | 1/1 | 0 | - |
| compat-time-format | 1 | auto | 1/1 | 0 | - |
| compat-grid-reader | 1 | auto | 1/1 | 0 | - |
| docs-version | 2 | auto | 1/1 | 0 | - |
| compat-url-kit | 2 | auto | 1/1 | 0 | - |
| compat-time-format | 2 | auto | 1/1 | 0 | - |
| compat-grid-reader | 2 | auto | 1/1 | 0 | - |
| docs-version | 3 | auto | 1/1 | 0 | - |
| compat-url-kit | 3 | auto | 1/1 | 0 | - |
| compat-time-format | 3 | auto | 1/1 | 0 | - |
| compat-grid-reader | 3 | auto | 1/1 | 0 | - |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| docs-version | auto | qwen3-coder | 32768 | 160 | 4276b168fe38c270 | 3/3 | 3/3 | 10.2 | Always passed |
| compat-url-kit | auto | qwen3-coder | 32768 | 160 | fdb9a0f1a901beff | 3/3 | 3/3 | 12.5 | Always passed |
| compat-time-format | auto | qwen3-coder | 32768 | 160 | 1ac5ab938b50e203 | 3/3 | 3/3 | 8.8 | Always passed |
| compat-grid-reader | auto | qwen3-coder | 32768 | 160 | a01b5c59b7076ddc | 3/3 | 3/3 | 8.3 | Always passed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| docs-version | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-url-kit | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-time-format | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-grid-reader | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| docs-version | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-url-kit | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-time-format | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-grid-reader | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| docs-version | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-url-kit | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-time-format | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-grid-reader | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
