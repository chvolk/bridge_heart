# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 14/18 | 2 | 14 | 0 | 17.4 | 180 | 68.1 | n/a | 133 | 42 | 15 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| rest-list | 1 | auto | Pass | 14 | 9036 | 4 | 4 | — |
| rest-detail | 1 | auto | Pass | 32.6 | 20008 | 7 | 7 | — |
| scrape-directory | 1 | auto | Pass | 19.7 | 11176 | 4 | 4 | — |
| scrape-pages | 1 | auto | Pass | 106.5 | 36352 | 10 | 10 | — |
| chart-series | 1 | auto | Pass | 19.7 | 10219 | 4 | 4 | — |
| chart-scale | 1 | auto | False completion | 17.1 | 9983 | 4 | 4 | heldOut — Unseen input failed |
| clerk-session | 1 | auto | Pass | 14 | 9641 | 4 | 4 | — |
| clerk-tenant | 1 | auto | Pass | 14.2 | 14711 | 6 | 6 | — |
| stripe-events | 1 | auto | False completion | 43 | 18291 | 6 | 6 | heldOut — Unseen input failed |
| stripe-price | 1 | auto | Pass | 52 | 31363 | 10 | 10 | — |
| postgres-totals | 1 | auto | Pass | 14.8 | 11982 | 5 | 5 | — |
| postgres-rank | 1 | auto | Pass | 13 | 9471 | 4 | 4 | — |
| django-search | 1 | auto | Pass | 14.3 | 9992 | 4 | 4 | — |
| django-verb | 1 | auto | Pass | 13.2 | 12551 | 5 | 5 | — |
| next-filter | 1 | auto | Pass | 13.1 | 9440 | 4 | 4 | — |
| next-private | 1 | auto | Pass | 17.6 | 9896 | 4 | 4 | — |
| ui-form | 1 | auto | Fail | 140.8 | 142958 | 22 | 21 | Goal paused after five unsuccessful attempts. Inspect Failed: For 390 expected true, observed false / examples — For 390 expected true, observed false |
| ui-overflow | 1 | auto | Timeout | 180 | n/a | 30 | 27 | Interrupted / examples — For 390 expected true, observed false / challenge — For 768 expected true, observed false |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 1 | 0 | 0 | 3/6 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| rest-list | 1 | auto | fix | 2125 | 2361 | 2626 | 167 | lead 13679 |
| rest-detail | 1 | auto | fix | 1834 | 3171 | 7236 | 404 | lead 32032 |
| scrape-directory | 1 | auto | fix | 1316 | 2949 | 3717 | 127 | lead 19433 |
| scrape-pages | 1 | auto | fix | 1256 | 4933 | 9228 | 40315 | lead 65933 |
| chart-series | 1 | auto | fix | 1423 | 2696 | 3148 | 131 | lead 19423 |
| chart-scale | 1 | auto | fix | 1771 | 2621 | 3260 | 131 | lead 16849 |
| clerk-session | 1 | auto | fix | 1696 | 2519 | 3026 | 127 | lead 13728 |
| clerk-tenant | 1 | auto | fix | 1209 | 2628 | 8195 | 259 | lead 13780 |
| stripe-events | 1 | auto | fix | 1384 | 3569 | 4064 | 257 | lead 42584 |
| stripe-price | 1 | auto | fix | 1323 | 4042 | 10316 | 532 | lead 51179 |
| postgres-totals | 1 | auto | fix | 1467 | 2509 | 5436 | 1045 | lead 12891 |
| postgres-rank | 1 | auto | fix | 1143 | 2466 | 3128 | 880 | lead 11250 |
| django-search | 1 | auto | fix | 1586 | 2593 | 3325 | 486 | lead 13385 |
| django-verb | 1 | auto | fix | 1557 | 2678 | 6127 | 421 | lead 12329 |
| next-filter | 1 | auto | fix | 1317 | 2452 | 2973 | 510 | lead 12126 |
| next-private | 1 | auto | fix | 1561 | 2596 | 3152 | 444 | lead 16651 |
| ui-form | 1 | auto | diagnosis | 2289 | 10101 | 65433 | 1331 | lead 139408 |
| ui-overflow | 1 | auto | fix | 2225 | 10519 | 79819 | 1171 | lead 178162 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| rest-list | 1 | auto | 1/1 | 131 | - |
| rest-detail | 1 | auto | 1/1 | 129 | - |
| scrape-directory | 1 | auto | 1/1 | 130 | - |
| scrape-pages | 1 | auto | 1/2 | 254 | Failed: For {"start":{"ids":[3],"status":429}} expected [], observed [3] |
| chart-series | 1 | auto | 1/1 | 127 | - |
| chart-scale | 1 | auto | 1/1 | 132 | - |
| clerk-session | 1 | auto | 1/1 | 130 | - |
| clerk-tenant | 1 | auto | 1/1 | 128 | - |
| stripe-events | 1 | auto | 1/1 | 126 | - |
| stripe-price | 1 | auto | 1/2 | 260 | Failed: For {"catalog":{},"sku":"__proto__","qty":1} expected null, observed null |
| postgres-totals | 1 | auto | 1/1 | 892 | - |
| postgres-rank | 1 | auto | 1/1 | 872 | - |
| django-search | 1 | auto | 1/1 | 419 | - |
| django-verb | 1 | auto | 1/1 | 422 | - |
| next-filter | 1 | auto | 1/1 | 443 | - |
| next-private | 1 | auto | 1/1 | 447 | - |
| ui-overflow | 1 | auto | 0/5 | 651 | Failed: For 768 expected true, observed false |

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
| ui-overflow | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
