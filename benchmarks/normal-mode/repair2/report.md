# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 0/3 | 0 | 0 | 0 | 467.7 | 548.7 | 0.0 | 244333.0 | 120 | 68 | 44 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | Fail | 548.7 | 311184 | 37 | 48 | Three specialist reviews requested further changes. Resume after inspecting findings. / Test failure due to timeout in browser automation when focusing on 'Sinc |
| journey-releases | 2 | auto | Fail | 467.7 | 244333 | 28 | 39 | Goal paused after five unsuccessful attempts. Inspect Milestone failed: app/client.js GET pages -  POST -  refresh -  error handling - app/client.js paginated l |
| journey-releases | 3 | auto | Fail | 326.4 | 157614 | 23 | 33 | Goal paused after five unsuccessful attempts. Inspect Milestone failed: app/client.js GET pages -  POST -  refresh -  error handling - app/client.js paginated l |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 6 | 0/3 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | diagnosis | 2235 | 22042 | 77114 | 32363 | explorer 4569, planner 12445, lead 423397, reviewer 22868, tester 8043 |
| journey-releases | 2 | auto | diagnosis | 1986 | 15787 | 36947 | 15976 | explorer 5106, planner 10263, lead 436330 |
| journey-releases | 3 | auto | diagnosis | 2103 | 11480 | 17588 | 14935 | explorer 5177, planner 12481, lead 293826 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| journey-releases | 1 | auto | 0/3 | 44950 | Failed: )     ~~~~^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^   File "fixture.py", line 251, in  module  RuntimeError: Visible state: - text: "Since:" - t |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| journey-releases | auto | qwen3-coder | 32768 | 1800 | 72f04c5c0c87de24 | 0/3 | 0/3 | 467.7 | Never passed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| journey-releases | 1 | auto | 21 | 6 | 2 | 0 | 3 | 6 | 0 |
| journey-releases | 2 | auto | 14 | 8 | 3 | 466 | 0 | 0 | 0 |
| journey-releases | 3 | auto | 13 | 7 | 2 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
