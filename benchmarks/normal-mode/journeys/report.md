# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 0/6 | 0 | 0 | 0 | 321.0 | 441.3 | 0.0 | 142244.0 | 137 | 55 | 23 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | Fail | 325.3 | 128164 | 19 | 16 | Goal paused after five unsuccessful attempts. Inspect Failed: Database rows after import/upgrade expected [["a07","web","2025-03-05",null],["core","web","2025-0 |
| journey-stock | 1 | auto | Fail | 335.1 | 230095 | 30 | 29 | Goal paused: repeated file_read without progress. Independent tests failed: Failed: Error: Traceback (most recent call last):   File " string ", line 16, in  mo |
| journey-releases | 2 | auto | Fail | 316.7 | 130466 | 18 | 15 | Goal paused after five unsuccessful attempts. Inspect Failed: Database rows after import/upgrade expected [["a07","web","2025-03-05",null],["core","web","2025-0 |
| journey-stock | 2 | auto | Fail | 152.6 | 145485 | 24 | 23 | Goal paused: repeated diagnostics without progress. file_edit: Error: No change / challenge — Error: Traceback (most recent call last):   File " string ", line  |
| journey-releases | 3 | auto | Fail | 276.3 | 139003 | 18 | 15 | Goal paused: repeated diagnostics without progress. Failed: Database rows after import/upgrade expected [["a07","web","2025-03-05",null],["core","web","2025-03- |
| journey-stock | 3 | auto | Fail | 441.3 | 401781 | 42 | 39 | Goal paused: repeated file_read without progress. apply_patch: Error: Hunk at line 3 has more lines than expected (expected 6 old lines and 6 new lines) / chall |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 0 | 0/6 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | diagnosis | 1678 | 12880 | 21255 | 6318 | explorer 4392, planner 10005, lead 304500 |
| journey-stock | 1 | auto | diagnosis | 3699 | 14139 | 75736 | 4551 | lead 231686 |
| journey-releases | 2 | auto | diagnosis | 2064 | 13130 | 15379 | 5936 | explorer 4580, planner 9155, lead 297049 |
| journey-stock | 2 | auto | fix | 4636 | 8945 | 70073 | 4580 | lead 92368 |
| journey-releases | 3 | auto | diagnosis | 2278 | 15390 | 14680 | 4723 | explorer 6104, planner 7964, lead 257532 |
| journey-stock | 3 | auto | fix | 3370 | 17032 | 173144 | 6893 | lead 333234 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| journey-stock | 1 | auto | 0/4 | 58449 | Failed: Error: Traceback (most recent call last):   File " string ", line 16, in  module      exec(compile(data.pop("runner"),"fixture.py","exec"))     ~~~~^^^^ |
| journey-stock | 3 | auto | 0/4 | 58525 | Failed: Error: Traceback (most recent call last):   File " string ", line 16, in  module      exec(compile(data.pop("runner"),"fixture.py","exec"))     ~~~~^^^^ |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| journey-releases | auto | qwen3-coder | 32768 | 1800 | 3f4fe712092a119d | 0/3 | 0/3 | 316.7 | Never passed |
| journey-stock | auto | qwen3-coder | 32768 | 1800 | 51853e97c6ac2239 | 0/3 | 0/3 | 335.1 | Never passed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| journey-releases | 1 | auto | 0 | 0 | 2 | 2832 | 0 | 0 | 0 |
| journey-stock | 1 | auto | 0 | 0 | 1 | 5152 | 0 | 0 | 0 |
| journey-releases | 2 | auto | 0 | 0 | 2 | 2832 | 0 | 0 | 0 |
| journey-stock | 2 | auto | 0 | 0 | 0 | 2163 | 0 | 0 | 0 |
| journey-releases | 3 | auto | 0 | 0 | 3 | 4720 | 0 | 0 | 0 |
| journey-stock | 3 | auto | 0 | 0 | 0 | 9219 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
