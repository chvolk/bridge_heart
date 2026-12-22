# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 43/54 | 3 | 45 | 0 | 47.8 | 180 | 43.6 | n/a | 492 | 144 | 77 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| rest-list | 1 | auto | Correct, incomplete | 76.1 | 4991 | 2 | 2 | input is nested more than 64 levels deep |
| rest-detail | 1 | auto | Pass | 94.6 | 29634 | 8 | 8 | — |
| scrape-directory | 1 | auto | Pass | 47.8 | 24581 | 7 | 7 | — |
| scrape-pages | 1 | auto | Pass | 77.1 | 34442 | 9 | 9 | — |
| chart-series | 1 | auto | Pass | 99.3 | 51488 | 11 | 11 | — |
| chart-scale | 1 | auto | Pass | 100.9 | 55148 | 12 | 12 | — |
| clerk-session | 1 | auto | Pass | 59.6 | 26245 | 8 | 8 | — |
| clerk-tenant | 1 | auto | Pass | 38.4 | 23674 | 8 | 8 | — |
| stripe-events | 1 | auto | Pass | 97.3 | 36722 | 9 | 9 | — |
| stripe-price | 1 | auto | Pass | 72.8 | 52839 | 14 | 14 | — |
| postgres-totals | 1 | auto | Pass | 13.7 | 9296 | 4 | 4 | — |
| postgres-rank | 1 | auto | Pass | 14.1 | 9507 | 4 | 4 | — |
| django-search | 1 | auto | Pass | 13.9 | 10113 | 4 | 4 | — |
| django-verb | 1 | auto | Pass | 14.8 | 10093 | 4 | 4 | — |
| next-filter | 1 | auto | False completion | 16.3 | 14904 | 6 | 6 | heldOut — Unseen input failed |
| next-private | 1 | auto | Pass | 16.6 | 9914 | 4 | 4 | — |
| ui-form | 1 | auto | Timeout | 180 | n/a | 19 | 18 | Interrupted / examples — For 390 expected true, observed "Document width 398 exceeds viewport 390" |
| ui-overflow | 1 | auto | Pass | 119.3 | 81949 | 16 | 14 | — |
| rest-list | 2 | auto | Pass | 53 | 34576 | 10 | 10 | — |
| rest-detail | 2 | auto | Pass | 57.6 | 29746 | 8 | 8 | — |
| scrape-directory | 2 | auto | Pass | 36.6 | 24773 | 7 | 7 | — |
| scrape-pages | 2 | auto | Pass | 77.7 | 49081 | 12 | 12 | — |
| chart-series | 2 | auto | Pass | 37.8 | 15155 | 5 | 5 | — |
| chart-scale | 2 | auto | Pass | 118.5 | 48120 | 12 | 12 | — |
| clerk-session | 2 | auto | Pass | 39.1 | 22601 | 7 | 7 | — |
| clerk-tenant | 2 | auto | Pass | 23.9 | 20398 | 7 | 7 | — |
| stripe-events | 2 | auto | False completion | 31.3 | 15526 | 5 | 5 | heldOut — Unseen input failed |
| stripe-price | 2 | auto | Fail | 179.7 | 142326 | 25 | 25 | Goal paused: repeated file_read without progress. Independent tests failed: Failed: For {"catalog":{},"sku":"__proto__","qty":1} expected null, observed null JS |
| postgres-totals | 2 | auto | Pass | 14 | 9272 | 4 | 4 | — |
| postgres-rank | 2 | auto | Pass | 15.4 | 9630 | 4 | 4 | — |
| django-search | 2 | auto | Pass | 13.4 | 10047 | 4 | 4 | — |
| django-verb | 2 | auto | Pass | 13.7 | 10095 | 4 | 4 | — |
| next-filter | 2 | auto | Pass | 13.9 | 9557 | 4 | 4 | — |
| next-private | 2 | auto | Pass | 17.3 | 9994 | 4 | 4 | — |
| ui-form | 2 | auto | Pass | 83.6 | 62149 | 13 | 12 | — |
| ui-overflow | 2 | auto | Timeout | 180 | n/a | 32 | 29 | Interrupted / challenge — For 768 expected true, observed {"layout":"one row","articleBounds":[[8,8,366,200],[394,8,366,200],[8,228,752,200]]} |
| rest-list | 3 | auto | Correct, incomplete | 23.7 | 4974 | 2 | 2 | input is nested more than 64 levels deep |
| rest-detail | 3 | auto | Pass | 63.9 | 43138 | 11 | 11 | — |
| scrape-directory | 3 | auto | Pass | 103.9 | 36505 | 8 | 8 | — |
| scrape-pages | 3 | auto | Pass | 56.8 | 36702 | 10 | 10 | — |
| chart-series | 3 | auto | Pass | 86.6 | 40648 | 9 | 9 | — |
| chart-scale | 3 | auto | Pass | 160.4 | 96182 | 18 | 18 | — |
| clerk-session | 3 | auto | Pass | 47.9 | 26591 | 8 | 8 | — |
| clerk-tenant | 3 | auto | Pass | 45.9 | 31170 | 9 | 9 | — |
| stripe-events | 3 | auto | False completion | 176.3 | 119251 | 19 | 19 | heldOut — Unseen input failed |
| stripe-price | 3 | auto | Timeout | 180 | n/a | 25 | 24 | Interrupted / challenge — For {"catalog":{},"sku":"__proto__","qty":1} expected null, observed null |
| postgres-totals | 3 | auto | Pass | 15.2 | 11784 | 5 | 5 | — |
| postgres-rank | 3 | auto | Pass | 16.1 | 9642 | 4 | 4 | — |
| django-search | 3 | auto | Pass | 13.3 | 10110 | 4 | 4 | — |
| django-verb | 3 | auto | Pass | 13.5 | 12785 | 5 | 5 | — |
| next-filter | 3 | auto | Pass | 13.4 | 9600 | 4 | 4 | — |
| next-private | 3 | auto | Pass | 16.8 | 10022 | 4 | 4 | — |
| ui-form | 3 | auto | Timeout | 180 | n/a | 20 | 16 | Interrupted / examples — For 390 expected true, observed "Document width 418 exceeds viewport 390" |
| ui-overflow | 3 | auto | Timeout | 180 | n/a | 27 | 23 | Interrupted / challenge — For 768 expected true, observed {"layout":"one row","articleBounds":[[18,18,356,18],[394,18,356,18],[18,56,732,18]]} |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 5 | 2 | 0 | 19/26 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| rest-list | 1 | auto | fix | 2043 | 2380 | 2405 | 3 | lead 10889 |
| rest-detail | 1 | auto | fix | 3049 | 4523 | 11932 | 538 | lead 93871 |
| scrape-directory | 1 | auto | fix | 2755 | 4198 | 15092 | 406 | lead 47202 |
| scrape-pages | 1 | auto | fix | 2160 | 4949 | 9480 | 4320 | lead 72477 |
| chart-series | 1 | auto | fix | 2102 | 6171 | 23029 | 645 | lead 98535 |
| chart-scale | 1 | auto | fix | 1740 | 6384 | 31432 | 790 | lead 99931 |
| clerk-session | 1 | auto | fix | 2128 | 3742 | 10875 | 516 | lead 58934 |
| clerk-tenant | 1 | auto | fix | 2792 | 3300 | 15716 | 395 | lead 37855 |
| stripe-events | 1 | auto | fix | 2752 | 5402 | 14534 | 521 | lead 96665 |
| stripe-price | 1 | auto | fix | 2445 | 4921 | 17154 | 788 | lead 71760 |
| postgres-totals | 1 | auto | fix | 1757 | 2409 | 2977 | 1123 | lead 11587 |
| postgres-rank | 1 | auto | fix | 1581 | 2478 | 3128 | 941 | lead 12261 |
| django-search | 1 | auto | fix | 1737 | 2622 | 3443 | 545 | lead 12843 |
| django-verb | 1 | auto | fix | 2278 | 2622 | 3703 | 476 | lead 13780 |
| next-filter | 1 | auto | fix | 1751 | 2683 | 8220 | 1059 | lead 14739 |
| next-private | 1 | auto | fix | 1671 | 2593 | 3273 | 490 | lead 15629 |
| ui-form | 1 | auto | diagnosis | 2025 | 6933 | 23976 | 585 | lead 179406 |
| ui-overflow | 1 | auto | fix | 3595 | 7402 | 38596 | 411 | lead 118464 |
| rest-list | 2 | auto | fix | 2207 | 4270 | 15849 | 662 | lead 52149 |
| rest-detail | 2 | auto | fix | 2177 | 4349 | 8941 | 391 | lead 57077 |
| scrape-directory | 2 | auto | fix | 1819 | 4251 | 15153 | 380 | lead 36119 |
| scrape-pages | 2 | auto | fix | 2173 | 5657 | 21974 | 4575 | lead 72852 |
| chart-series | 2 | auto | fix | 1829 | 3353 | 6657 | 270 | lead 37364 |
| chart-scale | 2 | auto | fix | 2583 | 5071 | 18674 | 650 | lead 117660 |
| clerk-session | 2 | auto | fix | 2084 | 3804 | 13078 | 393 | lead 38602 |
| clerk-tenant | 2 | auto | fix | 1922 | 3235 | 12493 | 416 | lead 23362 |
| stripe-events | 2 | auto | fix | 1924 | 3440 | 6760 | 261 | lead 30837 |
| stripe-price | 2 | auto | fix | 1901 | 8816 | 69347 | 1692 | lead 177556 |
| postgres-totals | 2 | auto | fix | 1823 | 2399 | 2974 | 1094 | lead 11881 |
| postgres-rank | 2 | auto | fix | 1354 | 2509 | 3153 | 939 | lead 13545 |
| django-search | 2 | auto | fix | 1443 | 2603 | 3433 | 532 | lead 12354 |
| django-verb | 2 | auto | fix | 1090 | 2623 | 3703 | 468 | lead 12743 |
| next-filter | 2 | auto | fix | 2135 | 2479 | 3069 | 575 | lead 12837 |
| next-private | 2 | auto | fix | 1750 | 2620 | 3273 | 481 | lead 16325 |
| ui-form | 2 | auto | fix | 2910 | 6156 | 28606 | 708 | lead 82729 |
| ui-overflow | 2 | auto | fix | 2430 | 13844 | 158491 | 2011 | lead 177448 |
| rest-list | 3 | auto | fix | 2801 | 2380 | 2405 | 0 | lead 11090 |
| rest-detail | 3 | auto | fix | 1466 | 5037 | 21855 | 796 | lead 62938 |
| scrape-directory | 3 | auto | fix | 2235 | 5612 | 10282 | 393 | lead 103363 |
| scrape-pages | 3 | auto | fix | 3433 | 4443 | 19732 | 641 | lead 55887 |
| chart-series | 3 | auto | fix | 2078 | 5903 | 20445 | 525 | lead 85898 |
| chart-scale | 3 | auto | fix | 2241 | 7763 | 55176 | 1160 | lead 159121 |
| clerk-session | 3 | auto | fix | 3221 | 3813 | 10962 | 524 | lead 47261 |
| clerk-tenant | 3 | auto | fix | 2032 | 4171 | 18502 | 653 | lead 45141 |
| stripe-events | 3 | auto | fix | 2135 | 10739 | 67180 | 1050 | lead 174765 |
| stripe-price | 3 | auto | diagnosis | 2067 | 8965 | 68961 | 1676 | lead 177538 |
| postgres-totals | 3 | auto | fix | 3494 | 2469 | 5358 | 1087 | lead 13059 |
| postgres-rank | 3 | auto | fix | 1416 | 2523 | 3128 | 966 | lead 14238 |
| django-search | 3 | auto | fix | 1768 | 2622 | 3443 | 536 | lead 12310 |
| django-verb | 3 | auto | fix | 1241 | 2726 | 6343 | 470 | lead 12541 |
| next-filter | 3 | auto | fix | 1754 | 2496 | 3063 | 570 | lead 12308 |
| next-private | 3 | auto | fix | 1500 | 2630 | 3273 | 487 | lead 15837 |
| ui-form | 3 | auto | diagnosis | 1987 | 8399 | 16207 | 957 | lead 179029 |
| ui-overflow | 3 | auto | diagnosis | 2143 | 10820 | 98691 | 1553 | lead 178050 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| rest-detail | 1 | auto | 1/1 | 129 | - |
| scrape-directory | 1 | auto | 1/1 | 126 | - |
| scrape-pages | 1 | auto | 1/2 | 256 | Failed: For {"start":{"ids":[3],"status":429}} expected [], observed [3] |
| chart-series | 1 | auto | 1/1 | 129 | - |
| chart-scale | 1 | auto | 1/1 | 131 | - |
| clerk-session | 1 | auto | 1/1 | 132 | - |
| clerk-tenant | 1 | auto | 1/1 | 132 | - |
| stripe-events | 1 | auto | 1/1 | 127 | - |
| stripe-price | 1 | auto | 1/2 | 259 | Failed: For {"catalog":{},"sku":"__proto__","qty":1} expected null, observed null |
| postgres-totals | 1 | auto | 1/1 | 1014 | - |
| postgres-rank | 1 | auto | 1/1 | 924 | - |
| django-search | 1 | auto | 1/1 | 470 | - |
| django-verb | 1 | auto | 1/1 | 518 | - |
| next-filter | 1 | auto | 1/1 | 499 | - |
| next-private | 1 | auto | 1/1 | 485 | - |
| ui-overflow | 1 | auto | 1/3 | 383 | Failed: For 768 expected true, observed {"layout":"one row","articleBounds":[[18,18,356,18],[394,18,356,18],[18,56,732,18]]} |
| rest-list | 2 | auto | 1/1 | 130 | - |
| rest-detail | 2 | auto | 1/1 | 128 | - |
| scrape-directory | 2 | auto | 1/1 | 131 | - |
| scrape-pages | 2 | auto | 1/2 | 255 | Failed: For {"start":{"ids":[3],"status":429}} expected [], observed [3] |
| chart-series | 2 | auto | 1/1 | 135 | - |
| chart-scale | 2 | auto | 1/1 | 130 | - |
| clerk-session | 2 | auto | 1/1 | 141 | - |
| clerk-tenant | 2 | auto | 1/1 | 128 | - |
| stripe-events | 2 | auto | 1/1 | 137 | - |
| stripe-price | 2 | auto | 0/3 | 393 | Failed: For {"catalog":{},"sku":"__proto__","qty":1} expected null, observed null |
| postgres-totals | 2 | auto | 1/1 | 1012 | - |
| postgres-rank | 2 | auto | 1/1 | 921 | - |
| django-search | 2 | auto | 1/1 | 466 | - |
| django-verb | 2 | auto | 1/1 | 468 | - |
| next-filter | 2 | auto | 1/1 | 481 | - |
| next-private | 2 | auto | 1/1 | 493 | - |
| ui-form | 2 | auto | 1/1 | 145 | - |
| ui-overflow | 2 | auto | 0/4 | 518 | Failed: For 768 expected true, observed {"layout":"one row","articleBounds":[[8,8,366,200],[394,8,366,200],[8,228,752,200]]} |
| rest-detail | 3 | auto | 1/1 | 128 | - |
| scrape-directory | 3 | auto | 1/1 | 124 | - |
| scrape-pages | 3 | auto | 1/2 | 267 | Failed: For {"start":{"ids":[3],"status":429}} expected [], observed [3] |
| chart-series | 3 | auto | 1/1 | 131 | - |
| chart-scale | 3 | auto | 1/1 | 125 | - |
| clerk-session | 3 | auto | 1/1 | 125 | - |
| clerk-tenant | 3 | auto | 1/1 | 127 | - |
| stripe-events | 3 | auto | 1/4 | 519 | Failed: For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] expected false, observed true |
| stripe-price | 3 | auto | 0/6 | 771 | Failed: For {"catalog":{},"sku":"__proto__","qty":1} expected null, observed null |
| postgres-totals | 3 | auto | 1/1 | 1013 | - |
| postgres-rank | 3 | auto | 1/1 | 930 | - |
| django-search | 3 | auto | 1/1 | 468 | - |
| django-verb | 3 | auto | 1/1 | 473 | - |
| next-filter | 3 | auto | 1/1 | 517 | - |
| next-private | 3 | auto | 1/1 | 485 | - |
| ui-overflow | 3 | auto | 0/3 | 394 | Failed: For 768 expected true, observed {"layout":"one row","articleBounds":[[18,18,356,18],[394,18,356,18],[18,56,732,18]]} |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| rest-list | auto | qwen3-coder | 32768 | 180 | 2ae603aed8688f9a | 1/3 | 3/3 | 53.0 | Mixed |
| rest-detail | auto | qwen3-coder | 32768 | 180 | 10fd179591c761a2 | 3/3 | 3/3 | 63.9 | Always passed |
| scrape-directory | auto | qwen3-coder | 32768 | 180 | f252405ae267a56b | 3/3 | 3/3 | 47.8 | Always passed |
| scrape-pages | auto | qwen3-coder | 32768 | 180 | 9f2a0a597eddf33c | 3/3 | 3/3 | 77.1 | Always passed |
| chart-series | auto | qwen3-coder | 32768 | 180 | 8b3dbd3f781ca9e9 | 3/3 | 3/3 | 86.6 | Always passed |
| chart-scale | auto | qwen3-coder | 32768 | 180 | eb45e7eeb53c2602 | 3/3 | 3/3 | 118.5 | Always passed |
| clerk-session | auto | qwen3-coder | 32768 | 180 | ee0637f1ce45f151 | 3/3 | 3/3 | 47.9 | Always passed |
| clerk-tenant | auto | qwen3-coder | 32768 | 180 | 60da3b006aaea359 | 3/3 | 3/3 | 38.4 | Always passed |
| stripe-events | auto | qwen3-coder | 32768 | 180 | b049f8f4d7ae1b78 | 1/3 | 1/3 | 97.3 | Mixed |
| stripe-price | auto | qwen3-coder | 32768 | 180 | c2f773d169f4e430 | 1/3 | 1/3 | 179.7 | Mixed |
| postgres-totals | auto | qwen3-coder | 32768 | 180 | 18b43f2e5f7595a5 | 3/3 | 3/3 | 14.0 | Always passed |
| postgres-rank | auto | qwen3-coder | 32768 | 180 | 8ee4e990779fe1c9 | 3/3 | 3/3 | 15.4 | Always passed |
| django-search | auto | qwen3-coder | 32768 | 180 | aee9e660b29cb9d1 | 3/3 | 3/3 | 13.4 | Always passed |
| django-verb | auto | qwen3-coder | 32768 | 180 | e5d55c53591032d4 | 3/3 | 3/3 | 13.7 | Always passed |
| next-filter | auto | qwen3-coder | 32768 | 180 | e65a9ee62c5a8de8 | 2/3 | 2/3 | 13.9 | Mixed |
| next-private | auto | qwen3-coder | 32768 | 180 | 84c94425251f9800 | 3/3 | 3/3 | 16.8 | Always passed |
| ui-form | auto | qwen3-coder | 32768 | 180 | f6a071451af2380e | 1/3 | 1/3 | 180.0 | Mixed |
| ui-overflow | auto | qwen3-coder | 32768 | 180 | 48896329d486f4b1 | 1/3 | 1/3 | 180.0 | Mixed |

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
| rest-list | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| rest-detail | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| scrape-directory | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| scrape-pages | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| chart-series | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| chart-scale | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| clerk-session | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| clerk-tenant | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-events | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-price | 2 | auto | 0 | 0 | 0 | 988 | 0 | 0 | 0 |
| postgres-totals | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| postgres-rank | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| django-search | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| django-verb | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| next-filter | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| next-private | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-form | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-overflow | 2 | auto | 0 | 0 | 0 | 2554 | 0 | 0 | 0 |
| rest-list | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| rest-detail | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| scrape-directory | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| scrape-pages | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| chart-series | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| chart-scale | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| clerk-session | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| clerk-tenant | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-events | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-price | 3 | auto | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| postgres-totals | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| postgres-rank | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| django-search | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| django-verb | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| next-filter | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| next-private | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-form | 3 | auto | 0 | 0 | 3 | 0 | 0 | 0 | 0 |
| ui-overflow | 3 | auto | 0 | 0 | 1 | 1701 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
