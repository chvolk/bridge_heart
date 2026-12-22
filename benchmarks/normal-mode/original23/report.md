# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 29/36 | 3 | 29 | 0 | 17.1 | 180 | 69.3 | n/a | 237 | 63 | 25 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| rest-list | 1 | auto | Pass | 9.6 | 9036 | 4 | 4 | — |
| rest-detail | 1 | auto | Pass | 25.5 | 19934 | 7 | 7 | — |
| scrape-directory | 1 | auto | Pass | 13.5 | 10255 | 4 | 4 | — |
| scrape-pages | 1 | auto | Pass | 107 | 43570 | 11 | 11 | — |
| chart-series | 1 | auto | Pass | 50.8 | 22418 | 7 | 7 | — |
| chart-scale | 1 | auto | False completion | 17.4 | 9453 | 4 | 4 | heldOut — Unseen input failed |
| clerk-session | 1 | auto | Pass | 16.2 | 9269 | 4 | 4 | — |
| clerk-tenant | 1 | auto | Pass | 13.1 | 9001 | 4 | 4 | — |
| stripe-events | 1 | auto | Pass | 19.9 | 9695 | 4 | 4 | — |
| stripe-price | 1 | auto | Pass | 15.3 | 9572 | 4 | 4 | — |
| postgres-totals | 1 | auto | Pass | 14.8 | 8996 | 4 | 4 | — |
| postgres-rank | 1 | auto | Pass | 16.8 | 14142 | 6 | 6 | — |
| django-search | 1 | auto | Pass | 14 | 9044 | 4 | 4 | — |
| django-verb | 1 | auto | Pass | 13.9 | 9067 | 4 | 4 | — |
| next-filter | 1 | auto | Pass | 13.7 | 11477 | 5 | 5 | — |
| next-private | 1 | auto | Pass | 17.8 | 12277 | 5 | 5 | — |
| ui-form | 1 | auto | Fail | 115.4 | 80962 | 16 | 16 | Goal paused after five unsuccessful attempts. Inspect Failed: For 390 expected true, observed false / examples — For 390 expected true, observed false / challen |
| ui-overflow | 1 | auto | Timeout | 180 | n/a | 28 | 25 | Interrupted / challenge — For 768 expected true, observed false / heldOut — Unseen input failed |
| rest-list | 2 | auto | Pass | 15.1 | 9036 | 4 | 4 | — |
| rest-detail | 2 | auto | Pass | 36.7 | 20569 | 7 | 7 | — |
| scrape-directory | 2 | auto | Pass | 20.5 | 10317 | 4 | 4 | — |
| scrape-pages | 2 | auto | Pass | 90.1 | 30055 | 9 | 9 | — |
| chart-series | 2 | auto | Pass | 53.4 | 22653 | 7 | 7 | — |
| chart-scale | 2 | auto | False completion | 16.8 | 9391 | 4 | 4 | heldOut — Unseen input failed |
| clerk-session | 2 | auto | Pass | 15.6 | 9269 | 4 | 4 | — |
| clerk-tenant | 2 | auto | Pass | 10.2 | 9010 | 4 | 4 | — |
| stripe-events | 2 | auto | False completion | 52.5 | 21700 | 7 | 7 | heldOut — Unseen input failed |
| stripe-price | 2 | auto | Pass | 56.9 | 31973 | 10 | 10 | — |
| postgres-totals | 2 | auto | Pass | 15.4 | 11270 | 5 | 5 | — |
| postgres-rank | 2 | auto | Pass | 31.5 | 23550 | 9 | 9 | — |
| django-search | 2 | auto | Pass | 11.9 | 8993 | 4 | 4 | — |
| django-verb | 2 | auto | Pass | 13.3 | 9049 | 4 | 4 | — |
| next-filter | 2 | auto | Pass | 12.3 | 9002 | 4 | 4 | — |
| next-private | 2 | auto | Pass | 18.6 | 12289 | 5 | 5 | — |
| ui-form | 2 | auto | Timeout | 180 | n/a | 15 | 12 | Interrupted / examples — For 390 expected true, observed false / challenge — For 768 expected true, observed false / heldOut — Unseen input failed |
| ui-overflow | 2 | auto | Timeout | 180 | n/a | 16 | 12 | Interrupted / examples — For 390 expected true, observed false |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 3 | 0 | 0 | 7/11 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| rest-list | 1 | auto | fix | 1278 | 2361 | 2626 | 165 | lead 9246 |
| rest-detail | 1 | auto | fix | 1016 | 3216 | 6626 | 392 | lead 24954 |
| scrape-directory | 1 | auto | fix | 1042 | 2716 | 3021 | 128 | lead 13220 |
| scrape-pages | 1 | auto | fix | 1070 | 5691 | 9234 | 40309 | lead 66430 |
| chart-series | 1 | auto | fix | 1076 | 3805 | 7271 | 376 | lead 50263 |
| chart-scale | 1 | auto | fix | 1645 | 2490 | 2710 | 132 | lead 17119 |
| clerk-session | 1 | auto | fix | 1592 | 2430 | 2690 | 129 | lead 15926 |
| clerk-tenant | 1 | auto | fix | 1679 | 2339 | 2685 | 135 | lead 12786 |
| stripe-events | 1 | auto | fix | 1625 | 2567 | 2710 | 134 | lead 19644 |
| stripe-price | 1 | auto | fix | 1052 | 2522 | 2758 | 130 | lead 15018 |
| postgres-totals | 1 | auto | fix | 1104 | 2331 | 2676 | 1102 | lead 12766 |
| postgres-rank | 1 | auto | fix | 1139 | 2542 | 7608 | 1750 | lead 14105 |
| django-search | 1 | auto | fix | 1611 | 2356 | 2657 | 486 | lead 13086 |
| django-verb | 1 | auto | fix | 1471 | 2365 | 2681 | 420 | lead 13096 |
| next-filter | 1 | auto | fix | 1510 | 2455 | 5062 | 515 | lead 12759 |
| next-private | 1 | auto | fix | 1300 | 2771 | 5301 | 442 | lead 16860 |
| ui-form | 1 | auto | diagnosis | 1967 | 7206 | 19276 | 846 | lead 114573 |
| ui-overflow | 1 | auto | fix | 2665 | 11899 | 136034 | 1042 | lead 178024 |
| rest-list | 2 | auto | fix | 2188 | 2361 | 2626 | 142 | lead 14794 |
| rest-detail | 2 | auto | fix | 1721 | 3356 | 6762 | 380 | lead 36140 |
| scrape-directory | 2 | auto | fix | 1670 | 2737 | 3021 | 130 | lead 20249 |
| scrape-pages | 2 | auto | fix | 1138 | 4331 | 11930 | 40329 | lead 49639 |
| chart-series | 2 | auto | fix | 1369 | 3828 | 7221 | 386 | lead 52832 |
| chart-scale | 2 | auto | fix | 1216 | 2469 | 2689 | 128 | lead 16521 |
| clerk-session | 2 | auto | fix | 1625 | 2430 | 2690 | 129 | lead 15297 |
| clerk-tenant | 2 | auto | fix | 1105 | 2341 | 2711 | 126 | lead 9952 |
| stripe-events | 2 | auto | fix | 1225 | 4018 | 5943 | 259 | lead 51925 |
| stripe-price | 2 | auto | fix | 1688 | 4208 | 10556 | 510 | lead 56138 |
| postgres-totals | 2 | auto | fix | 1588 | 2372 | 4904 | 1096 | lead 13422 |
| postgres-rank | 2 | auto | fix | 1495 | 3108 | 10872 | 2632 | lead 27093 |
| django-search | 2 | auto | fix | 1417 | 2340 | 2657 | 482 | lead 10956 |
| django-verb | 2 | auto | fix | 1570 | 2359 | 2681 | 416 | lead 12485 |
| next-filter | 2 | auto | fix | 1236 | 2336 | 2688 | 523 | lead 11359 |
| next-private | 2 | auto | fix | 1634 | 2774 | 5304 | 448 | lead 17712 |
| ui-form | 2 | auto | diagnosis | 2490 | 8527 | 12488 | 693 | lead 179293 |
| ui-overflow | 2 | auto | diagnosis | 2726 | 8988 | 32171 | 585 | lead 179279 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| rest-list | 1 | auto | 1/1 | 133 | - |
| rest-detail | 1 | auto | 1/1 | 135 | - |
| scrape-directory | 1 | auto | 1/1 | 129 | - |
| scrape-pages | 1 | auto | 1/2 | 259 | Failed: For {"start":{"ids":[3],"status":429}} expected [], observed [3] |
| chart-series | 1 | auto | 1/1 | 137 | - |
| chart-scale | 1 | auto | 1/1 | 128 | - |
| clerk-session | 1 | auto | 1/1 | 127 | - |
| clerk-tenant | 1 | auto | 1/1 | 134 | - |
| stripe-events | 1 | auto | 1/1 | 129 | - |
| stripe-price | 1 | auto | 1/1 | 134 | - |
| postgres-totals | 1 | auto | 1/1 | 904 | - |
| postgres-rank | 1 | auto | 1/1 | 887 | - |
| django-search | 1 | auto | 1/1 | 440 | - |
| django-verb | 1 | auto | 1/1 | 420 | - |
| next-filter | 1 | auto | 1/1 | 429 | - |
| next-private | 1 | auto | 1/1 | 454 | - |
| ui-overflow | 1 | auto | 0/7 | 921 | Failed: For 768 expected true, observed false |
| rest-list | 2 | auto | 1/1 | 133 | - |
| rest-detail | 2 | auto | 1/1 | 133 | - |
| scrape-directory | 2 | auto | 1/1 | 127 | - |
| scrape-pages | 2 | auto | 1/1 | 133 | - |
| chart-series | 2 | auto | 1/1 | 138 | - |
| chart-scale | 2 | auto | 1/1 | 141 | - |
| clerk-session | 2 | auto | 1/1 | 126 | - |
| clerk-tenant | 2 | auto | 1/1 | 127 | - |
| stripe-events | 2 | auto | 1/2 | 255 | Failed: For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] expected false, observed true |
| stripe-price | 2 | auto | 1/2 | 256 | Failed: For {"catalog":{},"sku":"__proto__","qty":1} expected null, observed null |
| postgres-totals | 2 | auto | 1/1 | 894 | - |
| postgres-rank | 2 | auto | 1/2 | 1761 | Failed: For [["a",1],["a",1]] expected [["a",1]], observed [["a",1],["a",1]] |
| django-search | 2 | auto | 1/1 | 408 | - |
| django-verb | 2 | auto | 1/1 | 404 | - |
| next-filter | 2 | auto | 1/1 | 444 | - |
| next-private | 2 | auto | 1/1 | 428 | - |
| ui-overflow | 2 | auto | 0/1 | 129 | Failed: For 768 expected true, observed false |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| rest-list | auto | qwen3-coder | 32768 | 180 | 48ce76becaf09aa2 | 2/2 | 2/2 | 12.3 | Always passed |
| rest-detail | auto | qwen3-coder | 32768 | 180 | 9436476c561af279 | 2/2 | 2/2 | 31.1 | Always passed |
| scrape-directory | auto | qwen3-coder | 32768 | 180 | cc94fbe73f3b17aa | 2/2 | 2/2 | 17.0 | Always passed |
| scrape-pages | auto | qwen3-coder | 32768 | 180 | bdc243bb51fb418e | 2/2 | 2/2 | 98.5 | Always passed |
| chart-series | auto | qwen3-coder | 32768 | 180 | c2a6c4c63e538746 | 2/2 | 2/2 | 52.1 | Always passed |
| chart-scale | auto | qwen3-coder | 32768 | 180 | 9f97d833febff144 | 0/2 | 0/2 | 17.1 | Never passed |
| clerk-session | auto | qwen3-coder | 32768 | 180 | 2020a395fe2fe938 | 2/2 | 2/2 | 15.9 | Always passed |
| clerk-tenant | auto | qwen3-coder | 32768 | 180 | 4e11d0e2824b20de | 2/2 | 2/2 | 11.6 | Always passed |
| stripe-events | auto | qwen3-coder | 32768 | 180 | 17bf042a85f74c35 | 1/2 | 1/2 | 36.2 | Mixed |
| stripe-price | auto | qwen3-coder | 32768 | 180 | 0da741764df19d77 | 2/2 | 2/2 | 36.1 | Always passed |
| postgres-totals | auto | qwen3-coder | 32768 | 180 | 7f391ba6ffd1ad40 | 2/2 | 2/2 | 15.1 | Always passed |
| postgres-rank | auto | qwen3-coder | 32768 | 180 | 8fa1a7828dfeea8c | 2/2 | 2/2 | 24.1 | Always passed |
| django-search | auto | qwen3-coder | 32768 | 180 | 3522d9fa124b998e | 2/2 | 2/2 | 12.9 | Always passed |
| django-verb | auto | qwen3-coder | 32768 | 180 | af009908efbd932f | 2/2 | 2/2 | 13.6 | Always passed |
| next-filter | auto | qwen3-coder | 32768 | 180 | ec3131e88c3e569e | 2/2 | 2/2 | 13.0 | Always passed |
| next-private | auto | qwen3-coder | 32768 | 180 | f2194936bdfc8b71 | 2/2 | 2/2 | 18.2 | Always passed |
| ui-form | auto | qwen3-coder | 32768 | 180 | 5a07ddf975dc629c | 0/2 | 0/2 | 147.7 | Never passed |
| ui-overflow | auto | qwen3-coder | 32768 | 180 | 4ccd743bf20aadac | 0/2 | 0/2 | 180.0 | Never passed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| rest-list | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| rest-detail | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| scrape-directory | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| scrape-pages | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| chart-series | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| chart-scale | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| clerk-session | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| clerk-tenant | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-events | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-price | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| postgres-totals | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| postgres-rank | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| django-search | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| django-verb | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| next-filter | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| next-private | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-form | 1 | auto | 0 | 0 | 2 | 0 | 0 | 0 | 0 |
| ui-overflow | 1 | auto | 0 | 0 | 0 | 729 | 0 | 0 | 0 |
| rest-list | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| rest-detail | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| scrape-directory | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| scrape-pages | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| chart-series | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| chart-scale | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| clerk-session | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| clerk-tenant | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-events | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-price | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| postgres-totals | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| postgres-rank | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| django-search | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| django-verb | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| next-filter | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| next-private | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-form | 2 | auto | 0 | 0 | 2 | 0 | 0 | 0 | 0 |
| ui-overflow | 2 | auto | 0 | 0 | 1 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
