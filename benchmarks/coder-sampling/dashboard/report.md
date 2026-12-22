# BridgeBench results

Model qwen3-coder · 32768 tokens

Coder profile baseline

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 0/3 | 0 | 0 | 0 | 530.2 | 714.1 | 0.0 | 398768.0 | 129 | 63 | 47 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | Fail | 714.1 | 669907 | 45 | 51 | Reached maximum agent turns (40) / examples — app/client.js public exports: before=await load(""), await watch(), after=await load(""), filtered=await load("202 |
| journey-releases | 2 | auto | Fail | 530.2 | 398768 | 32 | 40 | Goal paused after five unsuccessful attempts. Inspect Milestone failed: app/client.js GET pages -  POST -  refresh -  error handling - app/client.js public expo |
| journey-releases | 3 | auto | Fail | 457.2 | 348523 | 31 | 38 | Goal paused after five unsuccessful attempts. Inspect Milestone failed: app/client.js GET pages -  POST -  refresh -  error handling - app/client.js public expo |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 0 | 0/3 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | diagnosis | 2213 | 23966 | 517482 | 18338 | explorer 5784, planner 12904, lead 645635, summary 30847 |
| journey-releases | 2 | auto | diagnosis | 1947 | 22654 | 251748 | 14144 | explorer 5399, planner 13045, lead 497523 |
| journey-releases | 3 | auto | diagnosis | 2215 | 24136 | 256213 | 14222 | explorer 5023, planner 16666, lead 421278 |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| journey-releases | auto | qwen3-coder | 32768 | 1800 | 3d1ae73c4f2bf5f5 | 0/3 | 0/3 | 530.2 | Never passed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| journey-releases | 1 | auto | 12 | 7 | 4 | 3058 | 0 | 0 | 0 |
| journey-releases | 2 | auto | 11 | 6 | 2 | 27013 | 0 | 0 | 0 |
| journey-releases | 3 | auto | 11 | 6 | 2 | 6405 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.


# BridgeBench results

Model qwen3-coder · 32768 tokens

Coder profile qwen

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 0/3 | 0 | 0 | 0 | 676.7 | 730.6 | 0.0 | 625954.0 | 160 | 75 | 43 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | Fail | 730.6 | 633931 | 44 | 52 | Reached maximum agent turns (40) / examples — app/client.js public exports: before=await load(""), await watch(), after=await load(""), filtered=await load("202 |
| journey-releases | 2 | auto | Fail | 676.7 | 605235 | 44 | 54 | Reached maximum agent turns (40) / challenge — Browser step save Watch tools and reload list TimeoutError: page.waitForFunction: Timeout 4000ms exceeded. Visibl |
| journey-releases | 3 | auto | Fail | 666.6 | 625954 | 45 | 54 | Reached maximum agent turns (40) / challenge — Browser step read filtered ISO rows on deep link TimeoutError: page.waitForSelector: Timeout 4000ms exceeded. Cal |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 0 | 0/3 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| journey-releases | 1 | auto | diagnosis | 2224 | 24308 | 480592 | 19365 | explorer 5293, planner 12133, lead 677024, summary 16700 |
| journey-releases | 2 | auto | diagnosis | 1696 | 24310 | 463869 | 29891 | explorer 5560, planner 11533, lead 572420, summary 14705 |
| journey-releases | 3 | auto | diagnosis | 1727 | 24313 | 470159 | 32593 | explorer 5792, planner 13356, lead 535272, summary 29025 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| journey-releases | 2 | auto | 0/3 | 42501 | Failed: Browser step save Watch tools and reload list TimeoutError: page.waitForFunction: Timeout 4000ms exceeded. Visible state: - main:   - text: Since   - te |
| journey-releases | 3 | auto | 0/3 | 50467 | Failed: Browser step read filtered ISO rows on deep link TimeoutError: page.waitForSelector: Timeout 4000ms exceeded. Call log:   - waiting for locator('tbody t |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| journey-releases | auto | qwen3-coder | 32768 | 1800 | 3d1ae73c4f2bf5f5 | 0/3 | 0/3 | 676.7 | Never passed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| journey-releases | 1 | auto | 13 | 7 | 3 | 4967 | 0 | 0 | 0 |
| journey-releases | 2 | auto | 17 | 4 | 1 | 5338 | 0 | 0 | 0 |
| journey-releases | 3 | auto | 15 | 4 | 1 | 3005 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
