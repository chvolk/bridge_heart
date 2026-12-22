# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 26/36 | 3 | 27 | 0 | 18.2 | 180 | 47.9 | n/a | 274 | 83 | 42 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| rest-list | 1 | auto | Pass | 11.1 | 9051 | 4 | 4 | — |
| rest-detail | 1 | auto | Pass | 31.3 | 20150 | 7 | 7 | — |
| scrape-directory | 1 | auto | Pass | 20.8 | 11147 | 4 | 4 | — |
| scrape-pages | 1 | auto | Timeout | 180 | n/a | 13 | 12 | Interrupted / examples — Error: page.evaluate: Target page, context or browser has been closed / challenge — For {"start":{"ids":[3],"status":429}} expected [], |
| chart-series | 1 | auto | Pass | 50.6 | 18712 | 6 | 6 | — |
| chart-scale | 1 | auto | False completion | 17.6 | 9976 | 4 | 4 | heldOut — Unseen input failed |
| clerk-session | 1 | auto | Pass | 15.3 | 9615 | 4 | 4 | — |
| clerk-tenant | 1 | auto | Pass | 25.3 | 24081 | 9 | 9 | — |
| stripe-events | 1 | auto | Timeout | 180 | n/a | 16 | 15 | Interrupted |
| stripe-price | 1 | auto | Pass | 20.6 | 15308 | 6 | 6 | — |
| postgres-totals | 1 | auto | Pass | 14.2 | 9295 | 4 | 4 | — |
| postgres-rank | 1 | auto | Pass | 14.3 | 9350 | 4 | 4 | — |
| django-search | 1 | auto | Pass | 15.6 | 10004 | 4 | 4 | — |
| django-verb | 1 | auto | Pass | 14.7 | 9909 | 4 | 4 | — |
| next-filter | 1 | auto | Pass | 14.5 | 9438 | 4 | 4 | — |
| next-private | 1 | auto | Pass | 18.5 | 12746 | 5 | 5 | — |
| ui-form | 1 | auto | Fail | 162.9 | 99554 | 18 | 17 | Goal paused after five unsuccessful attempts. Inspect Failed: For 390 expected true, observed false / examples — For 390 expected true, observed false |
| ui-overflow | 1 | auto | Timeout | 180 | n/a | 27 | 23 | Interrupted / examples — For 390 expected true, observed false / challenge — For 768 expected true, observed false |
| rest-list | 2 | auto | Pass | 15.4 | 9057 | 4 | 4 | — |
| rest-detail | 2 | auto | Pass | 44.2 | 25271 | 8 | 8 | — |
| scrape-directory | 2 | auto | Pass | 50.6 | 23562 | 7 | 7 | — |
| scrape-pages | 2 | auto | Timeout | 180 | n/a | 12 | 11 | Interrupted / examples — Error: page.evaluate: Target page, context or browser has been closed / challenge — For {"start":{"ids":[3],"status":429}} expected [], |
| chart-series | 2 | auto | Pass | 53.4 | 22768 | 7 | 7 | — |
| chart-scale | 2 | auto | False completion | 17.6 | 10053 | 4 | 4 | heldOut — Unseen input failed |
| clerk-session | 2 | auto | Pass | 15.1 | 9597 | 4 | 4 | — |
| clerk-tenant | 2 | auto | Pass | 13.3 | 9450 | 4 | 4 | — |
| stripe-events | 2 | auto | False completion | 81 | 34150 | 9 | 9 | heldOut — Unseen input failed |
| stripe-price | 2 | auto | Pass | 45.3 | 26798 | 9 | 9 | — |
| postgres-totals | 2 | auto | Pass | 13.3 | 9292 | 4 | 4 | — |
| postgres-rank | 2 | auto | Pass | 14.1 | 9367 | 4 | 4 | — |
| django-search | 2 | auto | Pass | 15.4 | 9976 | 4 | 4 | — |
| django-verb | 2 | auto | Pass | 17.2 | 10215 | 4 | 4 | — |
| next-filter | 2 | auto | Pass | 14.1 | 9440 | 4 | 4 | — |
| next-private | 2 | auto | Pass | 17.9 | 9873 | 4 | 4 | — |
| ui-form | 2 | auto | Fail | 178.5 | 167627 | 24 | 22 | Goal paused after five unsuccessful attempts. Inspect Failed: For 390 expected true, observed false / examples — For 390 expected true, observed false |
| ui-overflow | 2 | auto | Timeout | 180 | n/a | 27 | 25 | Interrupted / challenge — For 768 expected true, observed false |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 5 | 1 | 0 | 5/13 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| rest-list | 1 | auto | fix | 1171 | 2366 | 2626 | 162 | lead 10771 |
| rest-detail | 1 | auto | fix | 1824 | 3196 | 7257 | 396 | lead 30715 |
| scrape-directory | 1 | auto | fix | 1791 | 2939 | 3717 | 143 | lead 20542 |
| scrape-pages | 1 | auto | diagnosis | 1787 | 5316 | 9985 | 80135 | lead 99851 |
| chart-series | 1 | auto | fix | 1521 | 3660 | 4220 | 250 | lead 50241 |
| chart-scale | 1 | auto | fix | 1693 | 2618 | 3256 | 130 | lead 17296 |
| clerk-session | 1 | auto | fix | 1237 | 2510 | 3027 | 126 | lead 15035 |
| clerk-tenant | 1 | auto | fix | 1106 | 3174 | 11743 | 386 | lead 24672 |
| stripe-events | 1 | auto | fix | 1773 | 9109 | 29852 | 775 | lead 179084 |
| stripe-price | 1 | auto | fix | 2164 | 2903 | 8136 | 266 | lead 20214 |
| postgres-totals | 1 | auto | fix | 1741 | 2408 | 2976 | 943 | lead 12347 |
| postgres-rank | 1 | auto | fix | 1606 | 2425 | 3131 | 882 | lead 12540 |
| django-search | 1 | auto | fix | 1560 | 2596 | 3328 | 423 | lead 14768 |
| django-verb | 1 | auto | fix | 1623 | 2575 | 3535 | 459 | lead 13745 |
| next-filter | 1 | auto | fix | 1330 | 2451 | 2973 | 539 | lead 13469 |
| next-private | 1 | auto | fix | 1660 | 2868 | 5778 | 449 | lead 17569 |
| ui-form | 1 | auto | diagnosis | 2147 | 7779 | 12588 | 1032 | lead 161814 |
| ui-overflow | 1 | auto | diagnosis | 2086 | 9030 | 75227 | 523 | lead 179462 |
| rest-list | 2 | auto | fix | 2701 | 2368 | 2626 | 145 | lead 15099 |
| rest-detail | 2 | auto | fix | 1887 | 3565 | 8239 | 440 | lead 43596 |
| scrape-directory | 2 | auto | fix | 1893 | 4181 | 7946 | 261 | lead 50014 |
| scrape-pages | 2 | auto | diagnosis | 1512 | 5838 | 16695 | 80122 | lead 99864 |
| chart-series | 2 | auto | fix | 2049 | 3807 | 7962 | 416 | lead 52804 |
| chart-scale | 2 | auto | fix | 1641 | 2645 | 3260 | 130 | lead 17370 |
| clerk-session | 2 | auto | fix | 1724 | 2504 | 3028 | 133 | lead 14820 |
| clerk-tenant | 2 | auto | fix | 1675 | 2459 | 3096 | 128 | lead 13014 |
| stripe-events | 2 | auto | fix | 1782 | 5248 | 8643 | 386 | lead 80387 |
| stripe-price | 2 | auto | fix | 1719 | 3724 | 7038 | 381 | lead 44632 |
| postgres-totals | 2 | auto | fix | 1751 | 2408 | 2975 | 875 | lead 11515 |
| postgres-rank | 2 | auto | fix | 1660 | 2431 | 3129 | 875 | lead 12331 |
| django-search | 2 | auto | fix | 1409 | 2587 | 3326 | 415 | lead 14560 |
| django-verb | 2 | auto | fix | 1719 | 2651 | 3613 | 423 | lead 16277 |
| next-filter | 2 | auto | fix | 1733 | 2452 | 2973 | 435 | lead 13244 |
| next-private | 2 | auto | fix | 1717 | 2589 | 3153 | 431 | lead 17026 |
| ui-form | 2 | auto | diagnosis | 2509 | 10380 | 55335 | 1471 | lead 177057 |
| ui-overflow | 2 | auto | fix | 1887 | 13398 | 92933 | 901 | lead 178292 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| rest-list | 1 | auto | 1/1 | 128 | - |
| rest-detail | 1 | auto | 1/1 | 155 | - |
| scrape-directory | 1 | auto | 1/1 | 132 | - |
| chart-series | 1 | auto | 1/1 | 138 | - |
| chart-scale | 1 | auto | 1/1 | 140 | - |
| clerk-session | 1 | auto | 1/1 | 129 | - |
| clerk-tenant | 1 | auto | 1/2 | 252 | Failed: roperties of null (reading 'orgId')     at https://bridge.invalid/solution.js:1:61     at Array.filter ( anonymous )     at solve (https://bridge.invali |
| stripe-events | 1 | auto | 0/1 | 127 | Failed: For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] expected false, observed true |
| stripe-price | 1 | auto | 1/1 | 132 | - |
| postgres-totals | 1 | auto | 1/1 | 872 | - |
| postgres-rank | 1 | auto | 1/1 | 890 | - |
| django-search | 1 | auto | 1/1 | 419 | - |
| django-verb | 1 | auto | 1/1 | 435 | - |
| next-filter | 1 | auto | 1/1 | 441 | - |
| next-private | 1 | auto | 1/1 | 442 | - |
| rest-list | 2 | auto | 1/1 | 143 | - |
| rest-detail | 2 | auto | 1/1 | 143 | - |
| scrape-directory | 2 | auto | 1/2 | 278 | Failed: For " a class=item href=\"//away.invalid\" 2 /a  a class=item No link /a " expected [], observed ["https://away.invalid/"] |
| chart-series | 2 | auto | 1/1 | 130 | - |
| chart-scale | 2 | auto | 1/1 | 130 | - |
| clerk-session | 2 | auto | 1/1 | 127 | - |
| clerk-tenant | 2 | auto | 1/1 | 124 | - |
| stripe-events | 2 | auto | 1/2 | 256 | Failed: For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] expected false, observed true |
| stripe-price | 2 | auto | 1/2 | 252 | Failed: For {"catalog":{},"sku":"__proto__","qty":1} expected null, observed null |
| postgres-totals | 2 | auto | 1/1 | 880 | - |
| postgres-rank | 2 | auto | 1/1 | 873 | - |
| django-search | 2 | auto | 1/1 | 423 | - |
| django-verb | 2 | auto | 1/1 | 451 | - |
| next-filter | 2 | auto | 1/1 | 433 | - |
| next-private | 2 | auto | 1/1 | 435 | - |
| ui-overflow | 2 | auto | 0/6 | 787 | Failed: For 768 expected true, observed false |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| rest-list | auto | qwen3-coder | 32768 | 180 | 48ce76becaf09aa2 | 2/2 | 2/2 | 13.3 | Always passed |
| rest-detail | auto | qwen3-coder | 32768 | 180 | 9436476c561af279 | 2/2 | 2/2 | 37.8 | Always passed |
| scrape-directory | auto | qwen3-coder | 32768 | 180 | cc94fbe73f3b17aa | 2/2 | 2/2 | 35.7 | Always passed |
| scrape-pages | auto | qwen3-coder | 32768 | 180 | bdc243bb51fb418e | 0/2 | 0/2 | 180.0 | Never passed |
| chart-series | auto | qwen3-coder | 32768 | 180 | c2a6c4c63e538746 | 2/2 | 2/2 | 52.0 | Always passed |
| chart-scale | auto | qwen3-coder | 32768 | 180 | 9f97d833febff144 | 0/2 | 0/2 | 17.6 | Never passed |
| clerk-session | auto | qwen3-coder | 32768 | 180 | 2020a395fe2fe938 | 2/2 | 2/2 | 15.2 | Always passed |
| clerk-tenant | auto | qwen3-coder | 32768 | 180 | 4e11d0e2824b20de | 2/2 | 2/2 | 19.3 | Always passed |
| stripe-events | auto | qwen3-coder | 32768 | 180 | 17bf042a85f74c35 | 0/2 | 1/2 | 130.5 | Never passed |
| stripe-price | auto | qwen3-coder | 32768 | 180 | 0da741764df19d77 | 2/2 | 2/2 | 33.0 | Always passed |
| postgres-totals | auto | qwen3-coder | 32768 | 180 | 7f391ba6ffd1ad40 | 2/2 | 2/2 | 13.8 | Always passed |
| postgres-rank | auto | qwen3-coder | 32768 | 180 | 8fa1a7828dfeea8c | 2/2 | 2/2 | 14.2 | Always passed |
| django-search | auto | qwen3-coder | 32768 | 180 | 3522d9fa124b998e | 2/2 | 2/2 | 15.5 | Always passed |
| django-verb | auto | qwen3-coder | 32768 | 180 | af009908efbd932f | 2/2 | 2/2 | 15.9 | Always passed |
| next-filter | auto | qwen3-coder | 32768 | 180 | ec3131e88c3e569e | 2/2 | 2/2 | 14.3 | Always passed |
| next-private | auto | qwen3-coder | 32768 | 180 | f2194936bdfc8b71 | 2/2 | 2/2 | 18.2 | Always passed |
| ui-form | auto | qwen3-coder | 32768 | 180 | 5a07ddf975dc629c | 0/2 | 0/2 | 170.7 | Never passed |
| ui-overflow | auto | qwen3-coder | 32768 | 180 | 4ccd743bf20aadac | 0/2 | 0/2 | 180.0 | Never passed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| rest-list | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| rest-detail | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| scrape-directory | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| scrape-pages | 1 | auto | 0 | 0 | 2 | 2181 | 0 | 0 | 0 |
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
| ui-form | 1 | auto | 0 | 0 | 3 | 0 | 0 | 0 | 0 |
| ui-overflow | 1 | auto | 0 | 0 | 3 | 0 | 0 | 0 | 0 |
| rest-list | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| rest-detail | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| scrape-directory | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| scrape-pages | 2 | auto | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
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
| ui-form | 2 | auto | 0 | 0 | 3 | 0 | 0 | 0 | 0 |
| ui-overflow | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
