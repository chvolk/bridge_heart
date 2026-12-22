# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 0/3 | 0 | 0 | 0 | 688.5 | 749 | 0.0 | 570352.0 | 174 | 117 | 38 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | Fail | 491.7 | 252909 | 26 | 38 | Goal paused after five unsuccessful attempts. Inspect Milestone failed: app/client.js GET pages -  POST -  refresh -  error handling - app/client.js paginated l |
| journey-releases | 2 | auto | Fail | 688.5 | 570482 | 43 | 65 | Independent verification limit reached. Inspect the unresolved checks before resuming. / challenge — Browser step show Loading, fail 503, then Retry TimeoutErro |
| journey-releases | 3 | auto | Fail | 749 | 570352 | 43 | 71 | Reached maximum agent turns (40) / challenge — Browser step show Loading, fail 503, then Retry TimeoutError: locator.click: Timeout 4000ms exceeded. Call log:   |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 0 | 0/3 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | diagnosis | 1800 | 18216 | 33376 | 17861 | explorer 5099, planner 9114, lead 459524 |
| journey-releases | 2 | auto | diagnosis | 2061 | 24254 | 309167 | 45741 | explorer 5415, planner 11099, lead 514136 |
| journey-releases | 3 | auto | diagnosis | 2071 | 24325 | 239043 | 52261 | explorer 5944, planner 11462, lead 602196 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| journey-releases | 2 | auto | 0/8 | 112025 | Failed: Browser step show Loading, fail 503, then Retry TimeoutError: locator.click: Timeout 4000ms exceeded. Call log:   - waiting for getByRole('button', { na |
| journey-releases | 3 | auto | 0/6 | 77107 | Failed: Browser step filter to empty and reset TimeoutError: locator.waitFor: Timeout 4000ms exceeded. Call log:   - waiting for getByText('No results', { exact |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| journey-releases | auto | qwen3-coder | 32768 | 1800 | 3dc5f078622185fa | 0/3 | 0/3 | 688.5 | Never passed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| journey-releases | 1 | auto | 15 | 9 | 3 | 932 | 0 | 0 | 0 |
| journey-releases | 2 | auto | 27 | 4 | 1 | 5068 | 0 | 0 | 0 |
| journey-releases | 3 | auto | 31 | 4 | 1 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
