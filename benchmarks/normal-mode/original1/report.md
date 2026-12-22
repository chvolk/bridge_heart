# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 14/18 | 2 | 14 | 0 | 20.1 | 118.7 | 74.5 | 11486.5 | 117 | 29 | 17 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| rest-list | 1 | auto | Pass | 13.2 | 9069 | 4 | 4 | — |
| rest-detail | 1 | auto | Pass | 45.6 | 17579 | 6 | 6 | — |
| scrape-directory | 1 | auto | Pass | 21.2 | 10251 | 4 | 4 | — |
| scrape-pages | 1 | auto | Pass | 83.8 | 21036 | 7 | 7 | — |
| chart-series | 1 | auto | Pass | 43 | 21682 | 7 | 7 | — |
| chart-scale | 1 | auto | False completion | 15.6 | 9366 | 4 | 4 | heldOut — Unseen input failed |
| clerk-session | 1 | auto | Pass | 14.3 | 9390 | 4 | 4 | — |
| clerk-tenant | 1 | auto | Pass | 12.5 | 8998 | 4 | 4 | — |
| stripe-events | 1 | auto | False completion | 19.1 | 9656 | 4 | 4 | heldOut — Unseen input failed |
| stripe-price | 1 | auto | Pass | 72.3 | 41325 | 12 | 12 | — |
| postgres-totals | 1 | auto | Pass | 14.4 | 11410 | 5 | 5 | — |
| postgres-rank | 1 | auto | Pass | 33.4 | 21187 | 8 | 8 | — |
| django-search | 1 | auto | Pass | 14.4 | 9044 | 4 | 4 | — |
| django-verb | 1 | auto | Pass | 15.1 | 11563 | 5 | 5 | — |
| next-filter | 1 | auto | Pass | 13.3 | 9000 | 4 | 4 | — |
| next-private | 1 | auto | Pass | 27 | 13447 | 5 | 5 | — |
| ui-form | 1 | auto | Fail | 99.4 | 64201 | 14 | 13 | Goal paused after five unsuccessful attempts. Inspect Failed: For 390 expected true, observed false / examples — For 390 expected true, observed false / challen |
| ui-overflow | 1 | auto | Fail | 118.7 | 86855 | 18 | 17 | Goal paused after five unsuccessful attempts. Inspect Failed: For 390 expected true, observed false / examples — For 390 expected true, observed false / challen |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 0 | 0 | 0 | 4/6 | 27504 |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| rest-list | 1 | auto | fix | 1798 | 2372 | 2581 | 162 | lead 12867 |
| rest-detail | 1 | auto | fix | 1655 | 3450 | 3459 | 298 | lead 45154 |
| scrape-directory | 1 | auto | fix | 1700 | 2715 | 3021 | 139 | lead 20920 |
| scrape-pages | 1 | auto | fix | 1628 | 3720 | 3812 | 40181 | lead 43457 |
| chart-series | 1 | auto | fix | 1261 | 3671 | 7034 | 401 | lead 42431 |
| chart-scale | 1 | auto | fix | 1724 | 2463 | 2681 | 126 | lead 15288 |
| clerk-session | 1 | auto | fix | 1187 | 2467 | 2700 | 126 | lead 14044 |
| clerk-tenant | 1 | auto | fix | 1028 | 2338 | 2685 | 130 | lead 12270 |
| stripe-events | 1 | auto | fix | 1642 | 2554 | 2710 | 133 | lead 18864 |
| stripe-price | 1 | auto | fix | 1677 | 4682 | 12179 | 638 | lead 71430 |
| postgres-totals | 1 | auto | fix | 1699 | 2394 | 4981 | 887 | lead 12626 |
| postgres-rank | 1 | auto | fix | 1628 | 3075 | 8877 | 1842 | lead 30698 |
| django-search | 1 | auto | fix | 1701 | 2357 | 2657 | 419 | lead 13524 |
| django-verb | 1 | auto | fix | 1145 | 2491 | 5072 | 431 | lead 14238 |
| next-filter | 1 | auto | fix | 1632 | 2337 | 2688 | 443 | lead 12372 |
| next-private | 1 | auto | fix | 1672 | 3038 | 5596 | 439 | lead 26060 |
| ui-form | 1 | auto | diagnosis | 2519 | 5921 | 8544 | 914 | lead 98474 |
| ui-overflow | 1 | auto | diagnosis | 1958 | 6519 | 30564 | 812 | lead 117845 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| rest-list | 1 | auto | 1/1 | 130 | - |
| rest-detail | 1 | auto | 1/1 | 126 | - |
| scrape-directory | 1 | auto | 1/1 | 127 | - |
| scrape-pages | 1 | auto | 1/1 | 126 | - |
| chart-series | 1 | auto | 1/1 | 125 | - |
| chart-scale | 1 | auto | 1/1 | 132 | - |
| clerk-session | 1 | auto | 1/1 | 134 | - |
| clerk-tenant | 1 | auto | 1/1 | 130 | - |
| stripe-events | 1 | auto | 1/1 | 127 | - |
| stripe-price | 1 | auto | 1/2 | 256 | Failed: For {"catalog":{},"sku":"__proto__","qty":1} expected null, observed null |
| postgres-totals | 1 | auto | 1/1 | 882 | - |
| postgres-rank | 1 | auto | 1/1 | 893 | - |
| django-search | 1 | auto | 1/1 | 422 | - |
| django-verb | 1 | auto | 1/1 | 416 | - |
| next-filter | 1 | auto | 1/1 | 433 | - |
| next-private | 1 | auto | 1/1 | 446 | - |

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
| ui-overflow | 1 | auto | 0 | 0 | 2 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
