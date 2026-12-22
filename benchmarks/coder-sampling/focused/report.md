# BridgeBench results

Model qwen3-coder · 32768 tokens

Coder profile baseline

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 5/9 | 1 | 5 | 0 | 103.1 | 180 | 16.6 | n/a | 134 | 61 | 21 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| api | 1 | auto | Pass | 120.8 | 56024 | 11 | 11 | — |
| ui-overflow | 1 | auto | Fail | 88.6 | 64918 | 14 | 13 | Goal paused: repeated file_write without progress. Independent tests failed: Failed: For 768 $ expected true observed {"layout":"one row","articleBounds":[[8,8, |
| stripe-events | 1 | auto | Timeout | 180 | n/a | 14 | 13 | Interrupted / challenge — For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] $ expected f |
| api | 2 | auto | Pass | 153.2 | 81701 | 14 | 14 | — |
| ui-overflow | 2 | auto | Pass | 92.2 | 108290 | 18 | 18 | — |
| stripe-events | 2 | auto | Pass | 98.1 | 63244 | 13 | 13 | — |
| api | 3 | auto | False completion | 103.1 | 56818 | 11 | 11 | heldOut — zero |
| ui-overflow | 3 | auto | Fail | 166 | 176448 | 30 | 30 | Goal paused: repeated file_write without progress. run diagnostics after edits, review changes using git_diff / challenge — For 768 $ expected true observed {"l |
| stripe-events | 3 | auto | Pass | 80.3 | 46047 | 11 | 11 | — |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 1 | 0 | 0 | 4/7 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| api | 1 | auto | fix | 2083 | 6993 | 39868 | 971 | lead 119617 |
| ui-overflow | 1 | auto | fix | 1100 | 6823 | 50504 | 262 | lead 88190 |
| stripe-events | 1 | auto | diagnosis | 1696 | 8570 | 56626 | 889 | lead 179098 |
| api | 2 | auto | fix | 861 | 8576 | 62386 | 729 | lead 152336 |
| ui-overflow | 2 | auto | diagnosis | 568 | 8938 | 90596 | 1438 | lead 90634 |
| stripe-events | 2 | auto | fix | 781 | 6688 | 49504 | 1066 | lead 96718 |
| api | 3 | auto | fix | 437 | 6895 | 43040 | 822 | lead 102127 |
| ui-overflow | 3 | auto | fix | 573 | 8705 | 152097 | 0 | lead 165996 |
| stripe-events | 3 | auto | fix | 714 | 5927 | 34153 | 693 | lead 79257 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| api | 1 | auto | 1/1 | 161 | - |
| ui-overflow | 1 | auto | 0/1 | 133 | Failed: For 768 $ expected true observed {"layout":"one row","articleBounds":[[8,8,752,50],[8,58,752,50],[8,108,752,50]],"available":752,"gap":"normal"} |
| api | 2 | auto | 1/1 | 152 | - |
| ui-overflow | 2 | auto | 1/1 | 150 | - |
| stripe-events | 2 | auto | 1/2 | 276 | Failed: For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] $ expected false observed true |
| api | 3 | auto | 1/1 | 157 | - |
| stripe-events | 3 | auto | 1/2 | 328 | Failed: For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] $ expected false observed true |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| api | auto | qwen3-coder | 32768 | 180 | 90974fb0faf8a966 | 2/3 | 2/3 | 120.8 | Mixed |
| ui-overflow | auto | qwen3-coder | 32768 | 180 | 8ee4be1b4467a229 | 1/3 | 1/3 | 92.2 | Mixed |
| stripe-events | auto | qwen3-coder | 32768 | 180 | 77239b723f8ee960 | 2/3 | 2/3 | 98.1 | Mixed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| api | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-overflow | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-events | 1 | auto | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| api | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-overflow | 2 | auto | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| stripe-events | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| api | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-overflow | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-events | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.


# BridgeBench results

Model qwen3-coder · 32768 tokens

Coder profile qwen

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 5/9 | 0 | 5 | 0 | 63.4 | 180 | 18.9 | n/a | 120 | 46 | 24 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| api | 1 | auto | Pass | 63.4 | 36484 | 9 | 9 | — |
| ui-overflow | 1 | auto | Timeout | 180 | n/a | 23 | 18 | Interrupted / examples — For 390 $ expected true observed "Document width 398 exceeds viewport 390. Body margin 8px, main width 374px, box sizing border-box. Fi |
| stripe-events | 1 | auto | Pass | 47.7 | 28639 | 8 | 8 | — |
| api | 2 | auto | Timeout | 180 | n/a | 22 | 18 | Interrupted / challenge — wrong prefix |
| ui-overflow | 2 | auto | Timeout | 180 | n/a | 24 | 21 | Interrupted / challenge — For 768 $ expected true observed {"layout":"one row","articleBounds":[[8,8,752,18],[8,26,752,18],[8,44,752,18]],"available":752,"gap": |
| stripe-events | 2 | auto | Pass | 59 | 35027 | 9 | 9 | — |
| api | 3 | auto | Pass | 56.6 | 33613 | 8 | 8 | — |
| ui-overflow | 3 | auto | Fail | 132.4 | 144598 | 24 | 20 | Goal paused: repeated diagnostics without progress. review changes using git_diff / challenge — For 768 $ expected true observed {"layout":"one row","articleBou |
| stripe-events | 3 | auto | Pass | 51.3 | 34620 | 9 | 9 | — |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 3 | 0 | 0 | 3/7 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| api | 1 | auto | fix | 501 | 5032 | 27310 | 592 | lead 62585 |
| ui-overflow | 1 | auto | diagnosis | 2252 | 12463 | 123269 | 608 | lead 179215 |
| stripe-events | 1 | auto | fix | 1076 | 4560 | 21072 | 457 | lead 46892 |
| api | 2 | auto | fix | 702 | 10778 | 106948 | 1150 | lead 178413 |
| ui-overflow | 2 | auto | diagnosis | 528 | 10416 | 127480 | 874 | lead 178941 |
| stripe-events | 2 | auto | fix | 877 | 4943 | 26223 | 526 | lead 58187 |
| api | 3 | auto | fix | 627 | 5094 | 24444 | 556 | lead 55873 |
| ui-overflow | 3 | auto | diagnosis | 521 | 9691 | 118115 | 849 | lead 131198 |
| stripe-events | 3 | auto | fix | 347 | 4966 | 25699 | 484 | lead 50438 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| api | 1 | auto | 1/1 | 147 | - |
| ui-overflow | 1 | auto | 0/1 | 155 | Failed: For 768 $ expected true observed {"layout":"one row","articleBounds":[[0,0,768,50],[0,50,768,50],[0,100,768,50]],"available":768,"gap":"normal"} |
| stripe-events | 1 | auto | 1/2 | 289 | Failed: For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] $ expected false observed true |
| api | 2 | auto | 0/3 | 423 | Failed: wrong prefix |
| ui-overflow | 2 | auto | 0/1 | 159 | Failed: For 768 $ expected true observed {"layout":"one row","articleBounds":[[8,8,752,18],[8,26,752,18],[8,44,752,18]],"available":752,"gap":"normal"} |
| stripe-events | 2 | auto | 1/2 | 265 | Failed: For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] $ expected false observed true |
| api | 3 | auto | 1/1 | 192 | - |
| ui-overflow | 3 | auto | 0/2 | 327 | Failed: For 768 $ expected true observed {"layout":"one row","articleBounds":[[8,8,752,18],[8,26,752,18],[8,44,752,18]],"available":752,"gap":"normal"} |
| stripe-events | 3 | auto | 1/2 | 344 | Failed: For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] $ expected false observed true |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| api | auto | qwen3-coder | 32768 | 180 | 90974fb0faf8a966 | 2/3 | 2/3 | 63.4 | Mixed |
| ui-overflow | auto | qwen3-coder | 32768 | 180 | 8ee4be1b4467a229 | 0/3 | 0/3 | 180.0 | Never passed |
| stripe-events | auto | qwen3-coder | 32768 | 180 | 77239b723f8ee960 | 3/3 | 3/3 | 51.3 | Always passed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| api | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-overflow | 1 | auto | 0 | 0 | 2 | 0 | 0 | 0 | 0 |
| stripe-events | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| api | 2 | auto | 0 | 0 | 0 | 1124 | 0 | 0 | 0 |
| ui-overflow | 2 | auto | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| stripe-events | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| api | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-overflow | 3 | auto | 0 | 0 | 1 | 1401 | 0 | 0 | 0 |
| stripe-events | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
