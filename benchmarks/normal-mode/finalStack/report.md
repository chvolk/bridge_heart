# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 48/54 | 1 | 48 | 0 | 19.4 | 180 | 76.8 | n/a | 381 | 94 | 54 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| rest-list | 1 | auto | Pass | 23.6 | 18387 | 7 | 7 | — |
| rest-detail | 1 | auto | Pass | 17 | 10574 | 4 | 4 | — |
| scrape-directory | 1 | auto | Pass | 18.1 | 11262 | 4 | 4 | — |
| scrape-pages | 1 | auto | Pass | 16 | 10399 | 4 | 4 | — |
| chart-series | 1 | auto | Pass | 19.2 | 10465 | 4 | 4 | — |
| chart-scale | 1 | auto | Pass | 19.8 | 10502 | 4 | 4 | — |
| clerk-session | 1 | auto | Pass | 32 | 20450 | 7 | 7 | — |
| clerk-tenant | 1 | auto | Pass | 25.4 | 25019 | 9 | 9 | — |
| stripe-events | 1 | auto | Fail | 147.4 | 112595 | 19 | 19 | Goal paused: repeated diagnostics without progress. file_edit: Error: old_string not found. Check exact whitespace and spelling. Possible match near line 10 (ve |
| stripe-price | 1 | auto | Pass | 88.3 | 56400 | 14 | 14 | — |
| postgres-totals | 1 | auto | Pass | 13.2 | 9299 | 4 | 4 | — |
| postgres-rank | 1 | auto | Pass | 14.6 | 9462 | 4 | 4 | — |
| django-search | 1 | auto | Pass | 14.1 | 10212 | 4 | 4 | — |
| django-verb | 1 | auto | Pass | 13.7 | 10127 | 4 | 4 | — |
| next-filter | 1 | auto | Pass | 13.5 | 9558 | 4 | 4 | — |
| next-private | 1 | auto | Pass | 17.9 | 10034 | 4 | 4 | — |
| ui-form | 1 | auto | Fail | 161 | 108182 | 18 | 18 | Goal paused after five unsuccessful attempts. Inspect Failed: For 390 $ expected true observed "Expected a visible named submit button in the form" / examples — |
| ui-overflow | 1 | auto | Timeout | 180 | n/a | 29 | 26 | Interrupted / challenge — For 768 $ expected true observed {"layout":"one row","articleBounds":[[24,24,720,52],[24,92,720,52],[24,160,720,52]],"available":752," |
| rest-list | 2 | auto | Pass | 31.7 | 19425 | 7 | 7 | — |
| rest-detail | 2 | auto | Pass | 45.2 | 32313 | 9 | 9 | — |
| scrape-directory | 2 | auto | Pass | 52.1 | 29220 | 8 | 8 | — |
| scrape-pages | 2 | auto | Pass | 16.1 | 10331 | 4 | 4 | — |
| chart-series | 2 | auto | Pass | 50.6 | 27657 | 8 | 8 | — |
| chart-scale | 2 | auto | Pass | 15.4 | 10459 | 4 | 4 | — |
| clerk-session | 2 | auto | Pass | 14.1 | 9822 | 4 | 4 | — |
| clerk-tenant | 2 | auto | Pass | 23.7 | 19395 | 7 | 7 | — |
| stripe-events | 2 | auto | False completion | 18.2 | 10340 | 4 | 4 | heldOut — Unseen input failed |
| stripe-price | 2 | auto | Pass | 82.2 | 60849 | 15 | 15 | — |
| postgres-totals | 2 | auto | Pass | 13.9 | 9300 | 4 | 4 | — |
| postgres-rank | 2 | auto | Pass | 14 | 9483 | 4 | 4 | — |
| django-search | 2 | auto | Pass | 16.2 | 10212 | 4 | 4 | — |
| django-verb | 2 | auto | Pass | 14.9 | 10112 | 4 | 4 | — |
| next-filter | 2 | auto | Pass | 12.3 | 9573 | 4 | 4 | — |
| next-private | 2 | auto | Pass | 16.1 | 9932 | 4 | 4 | — |
| ui-form | 2 | auto | Timeout | 180 | n/a | 16 | 12 | Interrupted / examples — For 390 $ expected true observed "Expected a visible named submit button in the form" / challenge — For 768 $ expected true observed "E |
| ui-overflow | 2 | auto | Pass | 75.8 | 47982 | 11 | 9 | — |
| rest-list | 3 | auto | Pass | 27.9 | 18413 | 7 | 7 | — |
| rest-detail | 3 | auto | Pass | 56.3 | 28322 | 8 | 8 | — |
| scrape-directory | 3 | auto | Pass | 19.7 | 11229 | 4 | 4 | — |
| scrape-pages | 3 | auto | Pass | 39.8 | 21856 | 7 | 7 | — |
| chart-series | 3 | auto | Pass | 18.9 | 10437 | 4 | 4 | — |
| chart-scale | 3 | auto | Pass | 20 | 10582 | 4 | 4 | — |
| clerk-session | 3 | auto | Pass | 35.6 | 24123 | 8 | 8 | — |
| clerk-tenant | 3 | auto | Pass | 39.4 | 35910 | 11 | 11 | — |
| stripe-events | 3 | auto | Timeout | 180 | n/a | 20 | 19 | Interrupted / challenge — For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] $ expected f |
| stripe-price | 3 | auto | Pass | 46.1 | 25461 | 8 | 8 | — |
| postgres-totals | 3 | auto | Pass | 13.9 | 9547 | 4 | 4 | — |
| postgres-rank | 3 | auto | Pass | 13.9 | 9479 | 4 | 4 | — |
| django-search | 3 | auto | Pass | 14.1 | 10149 | 4 | 4 | — |
| django-verb | 3 | auto | Pass | 14.1 | 10138 | 4 | 4 | — |
| next-filter | 3 | auto | Pass | 13.1 | 9555 | 4 | 4 | — |
| next-private | 3 | auto | Pass | 17.5 | 10005 | 4 | 4 | — |
| ui-form | 3 | auto | Pass | 86.2 | 64821 | 14 | 11 | — |
| ui-overflow | 3 | auto | Pass | 64.9 | 33060 | 8 | 7 | — |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 3 | 0 | 0 | 16/21 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| rest-list | 1 | auto | fix | 1666 | 3034 | 8553 | 309 | lead 23126 |
| rest-detail | 1 | auto | fix | 1642 | 2788 | 3358 | 132 | lead 16740 |
| scrape-directory | 1 | auto | fix | 1424 | 2968 | 3808 | 131 | lead 17808 |
| scrape-pages | 1 | auto | fix | 1403 | 2731 | 3339 | 127 | lead 15722 |
| chart-series | 1 | auto | fix | 2091 | 2757 | 3337 | 136 | lead 18955 |
| chart-scale | 1 | auto | fix | 1699 | 2762 | 3487 | 141 | lead 19556 |
| clerk-session | 1 | auto | fix | 1501 | 3418 | 7363 | 392 | lead 31473 |
| clerk-tenant | 1 | auto | fix | 1225 | 3461 | 12141 | 387 | lead 24742 |
| stripe-events | 1 | auto | fix | 1366 | 9869 | 55147 | 1311 | lead 145981 |
| stripe-price | 1 | auto | fix | 1501 | 5726 | 19245 | 1086 | lead 86963 |
| postgres-totals | 1 | auto | fix | 1498 | 2409 | 2977 | 997 | lead 11232 |
| postgres-rank | 1 | auto | fix | 1791 | 2454 | 3153 | 1005 | lead 12556 |
| django-search | 1 | auto | fix | 1762 | 2648 | 3484 | 485 | lead 13028 |
| django-verb | 1 | auto | fix | 1435 | 2630 | 3745 | 541 | lead 12645 |
| next-filter | 1 | auto | fix | 1363 | 2481 | 3072 | 501 | lead 12524 |
| next-private | 1 | auto | fix | 1449 | 2632 | 3285 | 498 | lead 16898 |
| ui-form | 1 | auto | diagnosis | 1863 | 8224 | 9447 | 873 | lead 160117 |
| ui-overflow | 1 | auto | fix | 1999 | 11389 | 79943 | 1563 | lead 178027 |
| rest-list | 2 | auto | fix | 1589 | 3291 | 8817 | 271 | lead 31262 |
| rest-detail | 2 | auto | fix | 1626 | 4531 | 16790 | 533 | lead 44493 |
| scrape-directory | 2 | auto | fix | 1543 | 4765 | 8762 | 443 | lead 51317 |
| scrape-pages | 2 | auto | fix | 1481 | 2712 | 3329 | 130 | lead 15837 |
| chart-series | 2 | auto | fix | 1304 | 4125 | 12345 | 526 | lead 49904 |
| chart-scale | 2 | auto | fix | 1485 | 2748 | 3487 | 127 | lead 15102 |
| clerk-session | 2 | auto | fix | 1365 | 2561 | 3180 | 153 | lead 13835 |
| clerk-tenant | 2 | auto | fix | 1762 | 3334 | 6856 | 335 | lead 23082 |
| stripe-events | 2 | auto | fix | 1415 | 2712 | 3342 | 168 | lead 17858 |
| stripe-price | 2 | auto | fix | 1739 | 5581 | 28252 | 1120 | lead 80829 |
| postgres-totals | 2 | auto | fix | 1296 | 2409 | 2976 | 975 | lead 11974 |
| postgres-rank | 2 | auto | fix | 1699 | 2469 | 3131 | 941 | lead 12103 |
| django-search | 2 | auto | fix | 1865 | 2648 | 3484 | 477 | lead 15189 |
| django-verb | 2 | auto | fix | 1700 | 2625 | 3745 | 484 | lead 13898 |
| next-filter | 2 | auto | fix | 1242 | 2484 | 3078 | 483 | lead 11306 |
| next-private | 2 | auto | fix | 1289 | 2598 | 3285 | 494 | lead 15081 |
| ui-form | 2 | auto | diagnosis | 2303 | 8328 | 9883 | 587 | lead 179402 |
| ui-overflow | 2 | auto | diagnosis | 2075 | 5174 | 17339 | 396 | lead 75287 |
| rest-list | 3 | auto | fix | 1327 | 3049 | 8567 | 261 | lead 27450 |
| rest-detail | 3 | auto | fix | 1894 | 4371 | 12659 | 524 | lead 55649 |
| scrape-directory | 3 | auto | fix | 1964 | 2957 | 3808 | 130 | lead 19420 |
| scrape-pages | 3 | auto | fix | 1454 | 3879 | 7155 | 269 | lead 39266 |
| chart-series | 3 | auto | fix | 1906 | 2748 | 3337 | 131 | lead 18581 |
| chart-scale | 3 | auto | fix | 1687 | 2789 | 3491 | 130 | lead 19766 |
| clerk-session | 3 | auto | fix | 1358 | 3537 | 10883 | 523 | lead 34978 |
| clerk-tenant | 3 | auto | fix | 1777 | 3820 | 18762 | 776 | lead 38512 |
| stripe-events | 3 | auto | fix | 2166 | 9868 | 65788 | 1058 | lead 178553 |
| stripe-price | 3 | auto | fix | 1495 | 3842 | 10935 | 512 | lead 45453 |
| postgres-totals | 3 | auto | fix | 1287 | 2470 | 3042 | 1117 | lead 11825 |
| postgres-rank | 3 | auto | fix | 1558 | 2458 | 3153 | 944 | lead 12020 |
| django-search | 3 | auto | fix | 1819 | 2631 | 3472 | 535 | lead 13118 |
| django-verb | 3 | auto | fix | 1153 | 2634 | 3743 | 480 | lead 13113 |
| next-filter | 3 | auto | fix | 1692 | 2479 | 3072 | 561 | lead 12000 |
| next-private | 3 | auto | fix | 1529 | 2623 | 3285 | 511 | lead 16459 |
| ui-form | 3 | auto | diagnosis | 2241 | 6347 | 19743 | 564 | lead 85507 |
| ui-overflow | 3 | auto | fix | 2237 | 4895 | 6141 | 264 | lead 64445 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| rest-list | 1 | auto | 1/1 | 138 | - |
| rest-detail | 1 | auto | 1/1 | 139 | - |
| scrape-directory | 1 | auto | 1/1 | 127 | - |
| scrape-pages | 1 | auto | 1/1 | 129 | - |
| chart-series | 1 | auto | 1/1 | 132 | - |
| chart-scale | 1 | auto | 1/1 | 133 | - |
| clerk-session | 1 | auto | 1/1 | 131 | - |
| clerk-tenant | 1 | auto | 1/2 | 263 | Failed: Error: page.evaluate: TypeError: Cannot read properties of null (reading 'orgId')     at https://bridge.invalid/solution.js:1:61     at Array.filter ( a |
| stripe-events | 1 | auto | 0/1 | 135 | Failed: For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] $ expected false observed true |
| stripe-price | 1 | auto | 1/2 | 282 | Failed: For {"catalog":{},"sku":"__proto__","qty":1} $ expected null observed NaN |
| postgres-totals | 1 | auto | 1/1 | 992 | - |
| postgres-rank | 1 | auto | 1/1 | 1032 | - |
| django-search | 1 | auto | 1/1 | 523 | - |
| django-verb | 1 | auto | 1/1 | 471 | - |
| next-filter | 1 | auto | 1/1 | 488 | - |
| next-private | 1 | auto | 1/1 | 489 | - |
| ui-overflow | 1 | auto | 0/3 | 395 | Failed: For 768 $ expected true observed {"layout":"one row","articleBounds":[[24,24,720,52],[24,92,720,52],[24,160,720,52]],"available":752,"gap":"16px"} |
| rest-list | 2 | auto | 1/1 | 128 | - |
| rest-detail | 2 | auto | 1/1 | 133 | - |
| scrape-directory | 2 | auto | 1/2 | 287 | Failed: For " a class=item href=\"//away.invalid\" 2 /a  a class=item No link /a " $.length expected 0 observed 1 |
| scrape-pages | 2 | auto | 1/1 | 136 | - |
| chart-series | 2 | auto | 1/1 | 131 | - |
| chart-scale | 2 | auto | 1/1 | 125 | - |
| clerk-session | 2 | auto | 1/1 | 124 | - |
| clerk-tenant | 2 | auto | 1/2 | 299 | Failed: Error: page.evaluate: TypeError: Cannot read properties of null (reading 'orgId')     at https://bridge.invalid/solution.js:1:61     at Array.filter ( a |
| stripe-events | 2 | auto | 1/1 | 191 | - |
| stripe-price | 2 | auto | 1/2 | 273 | Failed: For {"catalog":{},"sku":"__proto__","qty":1} $ expected null observed NaN |
| postgres-totals | 2 | auto | 1/1 | 951 | - |
| postgres-rank | 2 | auto | 1/1 | 942 | - |
| django-search | 2 | auto | 1/1 | 469 | - |
| django-verb | 2 | auto | 1/1 | 470 | - |
| next-filter | 2 | auto | 1/1 | 483 | - |
| next-private | 2 | auto | 1/1 | 484 | - |
| ui-overflow | 2 | auto | 1/1 | 131 | - |
| rest-list | 3 | auto | 1/1 | 130 | - |
| rest-detail | 3 | auto | 1/1 | 129 | - |
| scrape-directory | 3 | auto | 1/1 | 124 | - |
| scrape-pages | 3 | auto | 1/2 | 260 | Failed: For {"start":{"ids":[3],"status":429}} $.length expected 0 observed 1 |
| chart-series | 3 | auto | 1/1 | 130 | - |
| chart-scale | 3 | auto | 1/1 | 127 | - |
| clerk-session | 3 | auto | 1/1 | 126 | - |
| clerk-tenant | 3 | auto | 1/1 | 129 | - |
| stripe-events | 3 | auto | 0/3 | 388 | Failed: For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] $ expected false observed true |
| stripe-price | 3 | auto | 1/1 | 132 | - |
| postgres-totals | 3 | auto | 1/1 | 936 | - |
| postgres-rank | 3 | auto | 1/1 | 920 | - |
| django-search | 3 | auto | 1/1 | 465 | - |
| django-verb | 3 | auto | 1/1 | 469 | - |
| next-filter | 3 | auto | 1/1 | 480 | - |
| next-private | 3 | auto | 1/1 | 494 | - |
| ui-form | 3 | auto | 1/1 | 133 | - |
| ui-overflow | 3 | auto | 1/1 | 128 | - |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| rest-list | auto | qwen3-coder | 32768 | 180 | 862ad785973fcfab | 3/3 | 3/3 | 27.9 | Always passed |
| rest-detail | auto | qwen3-coder | 32768 | 180 | 7876027b1a0c79b6 | 3/3 | 3/3 | 45.2 | Always passed |
| scrape-directory | auto | qwen3-coder | 32768 | 180 | b4ca1850b823c887 | 3/3 | 3/3 | 19.7 | Always passed |
| scrape-pages | auto | qwen3-coder | 32768 | 180 | 103c6d3fdda9bef0 | 3/3 | 3/3 | 16.1 | Always passed |
| chart-series | auto | qwen3-coder | 32768 | 180 | b9cc2db6ba3e2142 | 3/3 | 3/3 | 19.2 | Always passed |
| chart-scale | auto | qwen3-coder | 32768 | 180 | ddc819b953357677 | 3/3 | 3/3 | 19.8 | Always passed |
| clerk-session | auto | qwen3-coder | 32768 | 180 | 9c7cb675deac7141 | 3/3 | 3/3 | 32.0 | Always passed |
| clerk-tenant | auto | qwen3-coder | 32768 | 180 | 1b02853dbd5785db | 3/3 | 3/3 | 25.4 | Always passed |
| stripe-events | auto | qwen3-coder | 32768 | 180 | bfd66383a0bbb992 | 0/3 | 0/3 | 147.4 | Never passed |
| stripe-price | auto | qwen3-coder | 32768 | 180 | 4c81c7ac56eecd36 | 3/3 | 3/3 | 82.2 | Always passed |
| postgres-totals | auto | qwen3-coder | 32768 | 180 | 391aa6e55914b07a | 3/3 | 3/3 | 13.9 | Always passed |
| postgres-rank | auto | qwen3-coder | 32768 | 180 | 444fc2c68a5a6ebd | 3/3 | 3/3 | 14.0 | Always passed |
| django-search | auto | qwen3-coder | 32768 | 180 | 2ef888a0a48c2181 | 3/3 | 3/3 | 14.1 | Always passed |
| django-verb | auto | qwen3-coder | 32768 | 180 | 981399c94a2d8eb2 | 3/3 | 3/3 | 14.1 | Always passed |
| next-filter | auto | qwen3-coder | 32768 | 180 | f88618e1028e0b66 | 3/3 | 3/3 | 13.1 | Always passed |
| next-private | auto | qwen3-coder | 32768 | 180 | b8ad75d4931afd86 | 3/3 | 3/3 | 17.5 | Always passed |
| ui-form | auto | qwen3-coder | 32768 | 180 | 93fab1b0b3696ecb | 1/3 | 1/3 | 161.0 | Mixed |
| ui-overflow | auto | qwen3-coder | 32768 | 180 | 19349d14f4192a47 | 2/3 | 2/3 | 75.8 | Mixed |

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
| stripe-events | 1 | auto | 0 | 0 | 0 | 1382 | 0 | 0 | 0 |
| stripe-price | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| postgres-totals | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| postgres-rank | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| django-search | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| django-verb | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| next-filter | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| next-private | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-form | 1 | auto | 0 | 0 | 3 | 0 | 0 | 0 | 0 |
| ui-overflow | 1 | auto | 0 | 0 | 0 | 2642 | 0 | 0 | 0 |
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
| rest-list | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| rest-detail | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| scrape-directory | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| scrape-pages | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| chart-series | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| chart-scale | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| clerk-session | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| clerk-tenant | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-events | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-price | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| postgres-totals | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| postgres-rank | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| django-search | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| django-verb | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| next-filter | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| next-private | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-form | 3 | auto | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| ui-overflow | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
