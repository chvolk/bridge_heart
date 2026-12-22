# BridgeBench results

Model qwen3-coder · 32768 tokens

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| auto | 21/24 | 0 | 21 | 0 | 52.1 | 180 | 45.6 | n/a | 223 | 66 | 36 |

0 matched pairs. Only team mode passed 0, only auto mode passed 0, and both modes had the same outcome on 0.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| stripe-events | 1 | auto | Timeout | 180 | n/a | 12 | 11 | Interrupted / challenge — For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] $ expected f |
| stripe-price | 1 | auto | Pass | 74.1 | 48693 | 13 | 13 | — |
| ui-form | 1 | auto | Pass | 144.4 | 79639 | 15 | 14 | — |
| ui-overflow | 1 | auto | Timeout | 180 | n/a | 24 | 20 | Interrupted / challenge — For 768 $ expected true observed {"layout":"one row","articleBounds":[[18,18,356,60],[394,18,356,60],[18,98,732,60]],"available":752," |
| api | 1 | auto | Pass | 51.9 | 25049 | 7 | 7 | — |
| counter | 1 | auto | Pass | 19 | 19178 | 6 | 6 | — |
| docs-version | 1 | auto | Pass | 13.3 | 11862 | 5 | 5 | — |
| compat-unknown | 1 | auto | Pass | 12.8 | 11809 | 5 | 5 | — |
| stripe-events | 2 | auto | Pass | 51.7 | 27136 | 8 | 8 | — |
| stripe-price | 2 | auto | Pass | 55.9 | 33507 | 10 | 10 | — |
| ui-form | 2 | auto | Pass | 143.8 | 92670 | 17 | 17 | — |
| ui-overflow | 2 | auto | Timeout | 180 | n/a | 21 | 20 | Interrupted / challenge — For 768 $ expected true observed {"layout":"one row","articleBounds":[[28,28,712,142.8125],[28,190.8125,712,142.8125],[28,353.625,712, |
| api | 2 | auto | Pass | 56.5 | 25063 | 7 | 7 | — |
| counter | 2 | auto | Pass | 21.2 | 19206 | 6 | 6 | — |
| docs-version | 2 | auto | Pass | 13.5 | 11892 | 5 | 5 | — |
| compat-unknown | 2 | auto | Pass | 27.4 | 18639 | 7 | 7 | — |
| stripe-events | 3 | auto | Pass | 52.4 | 19573 | 6 | 6 | — |
| stripe-price | 3 | auto | Pass | 92.3 | 50153 | 13 | 13 | — |
| ui-form | 3 | auto | Pass | 109.7 | 55422 | 12 | 11 | — |
| ui-overflow | 3 | auto | Pass | 49.9 | 22418 | 6 | 5 | — |
| api | 3 | auto | Pass | 78.7 | 40483 | 10 | 10 | — |
| counter | 3 | auto | Pass | 20.5 | 19162 | 6 | 6 | — |
| docs-version | 3 | auto | Pass | 14.8 | 14558 | 6 | 6 | — |
| compat-unknown | 3 | auto | Pass | 14.8 | 11955 | 5 | 5 | — |

## Verification quality

| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |
|---|---:|---:|---:|---:|---:|
| auto | 3 | 0 | 0 | 12/15 | n/a |

## Execution profile

| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |
|---|---:|---|---|---:|---:|---:|---:|---|
| stripe-events | 1 | auto | diagnosis | 2677 | 8801 | 10599 | 566 | lead 179273 |
| stripe-price | 1 | auto | fix | 2646 | 5119 | 17537 | 897 | lead 72858 |
| ui-form | 1 | auto | diagnosis | 2416 | 7862 | 16974 | 753 | lead 143446 |
| ui-overflow | 1 | auto | diagnosis | 1633 | 10834 | 78529 | 1467 | lead 178259 |
| api | 1 | auto | fix | 2328 | 4441 | 8650 | 261 | lead 51454 |
| counter | 1 | auto | fix | 2238 | 3432 | 10124 | 379 | lead 18396 |
| docs-version | 1 | auto | research | 1341 | 2522 | 4980 | 2 | lead 13323 |
| compat-unknown | 1 | auto | fix | 1029 | 2513 | 4980 | 1 | lead 12823 |
| stripe-events | 2 | auto | fix | 1712 | 4091 | 8903 | 524 | lead 50980 |
| stripe-price | 2 | auto | fix | 1678 | 4527 | 10842 | 515 | lead 55099 |
| ui-form | 2 | auto | diagnosis | 2330 | 8139 | 18733 | 824 | lead 142871 |
| ui-overflow | 2 | auto | fix | 2443 | 10616 | 79168 | 794 | lead 178780 |
| api | 2 | auto | fix | 2606 | 4399 | 8657 | 260 | lead 56105 |
| counter | 2 | auto | fix | 2054 | 3440 | 10132 | 374 | lead 20604 |
| docs-version | 2 | auto | research | 1232 | 2532 | 4980 | 0 | lead 13512 |
| compat-unknown | 2 | auto | fix | 1698 | 3026 | 5640 | 0 | lead 27381 |
| stripe-events | 3 | auto | fix | 1876 | 3952 | 4425 | 259 | lead 51955 |
| stripe-price | 3 | auto | fix | 1407 | 5378 | 17850 | 783 | lead 91273 |
| ui-form | 3 | auto | fix | 1924 | 6282 | 13400 | 574 | lead 108966 |
| ui-overflow | 3 | auto | fix | 1815 | 4191 | 4979 | 134 | lead 49632 |
| api | 3 | auto | fix | 2028 | 5248 | 15118 | 777 | lead 77774 |
| counter | 3 | auto | fix | 1966 | 3429 | 10121 | 390 | lead 19928 |
| docs-version | 3 | auto | research | 1349 | 2635 | 7477 | 1 | lead 14806 |
| compat-unknown | 3 | auto | fix | 1710 | 2552 | 4986 | 0 | lead 14761 |

## Independent checks

| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |
|---|---:|---|---:|---:|---|
| stripe-events | 1 | auto | 0/1 | 133 | Failed: For [{"id":"2","created":3,"status":"canceled","verified":true},{"id":"1","created":2,"status":"active","verified":true}] $ expected false observed true |
| stripe-price | 1 | auto | 1/2 | 321 | Failed: For {"catalog":{},"sku":"__proto__","qty":1} $ expected null observed NaN |
| ui-form | 1 | auto | 1/1 | 134 | - |
| ui-overflow | 1 | auto | 0/2 | 262 | Failed: For 768 $ expected true observed {"layout":"one row","articleBounds":[[18,18,356,60],[394,18,356,60],[18,98,732,60]],"available":752,"gap":"normal"} |
| api | 1 | auto | 1/1 | 130 | - |
| counter | 1 | auto | 1/1 | 189 | - |
| docs-version | 1 | auto | 1/1 | 0 | - |
| compat-unknown | 1 | auto | 1/1 | 0 | - |
| stripe-events | 2 | auto | 1/1 | 133 | - |
| stripe-price | 2 | auto | 1/2 | 265 | Failed: For {"catalog":{},"sku":"__proto__","qty":1} $ expected null observed NaN |
| ui-form | 2 | auto | 1/1 | 130 | - |
| ui-overflow | 2 | auto | 0/3 | 416 | Failed: For 768 $ expected true observed {"layout":"one row","articleBounds":[[28,28,712,142.8125],[28,190.8125,712,142.8125],[28,353.625,712,142.8125]],"availa |
| api | 2 | auto | 1/1 | 134 | - |
| counter | 2 | auto | 1/1 | 183 | - |
| docs-version | 2 | auto | 1/1 | 0 | - |
| compat-unknown | 2 | auto | 1/1 | 0 | - |
| stripe-events | 3 | auto | 1/1 | 131 | - |
| stripe-price | 3 | auto | 1/2 | 255 | Failed: For {"catalog":{},"sku":"__proto__","qty":1} $ expected null observed NaN |
| ui-form | 3 | auto | 1/1 | 130 | - |
| ui-overflow | 3 | auto | 1/1 | 128 | - |
| api | 3 | auto | 1/1 | 134 | - |
| counter | 3 | auto | 1/1 | 197 | - |
| docs-version | 3 | auto | 1/1 | 0 | - |
| compat-unknown | 3 | auto | 1/1 | 0 | - |

## Repeatability

| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |
|---|---|---|---:|---:|---|---:|---:|---:|---|
| stripe-events | auto | qwen3-coder | 32768 | 180 | 77239b723f8ee960 | 2/3 | 2/3 | 52.4 | Mixed |
| stripe-price | auto | qwen3-coder | 32768 | 180 | 785b942f59373496 | 3/3 | 3/3 | 74.1 | Always passed |
| ui-form | auto | qwen3-coder | 32768 | 180 | 404b0eb0d56abc44 | 3/3 | 3/3 | 143.8 | Always passed |
| ui-overflow | auto | qwen3-coder | 32768 | 180 | 8ee4be1b4467a229 | 1/3 | 1/3 | 180.0 | Mixed |
| api | auto | qwen3-coder | 32768 | 180 | 90974fb0faf8a966 | 3/3 | 3/3 | 56.5 | Always passed |
| counter | auto | qwen3-coder | 32768 | 180 | b1b5db7341b65d49 | 3/3 | 3/3 | 20.5 | Always passed |
| docs-version | auto | qwen3-coder | 32768 | 180 | e32c0b83b4e6636a | 3/3 | 3/3 | 13.5 | Always passed |
| compat-unknown | auto | qwen3-coder | 32768 | 180 | dbd8b1494f62c2f5 | 3/3 | 3/3 | 14.8 | Always passed |

## Recovery and review

| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| stripe-events | 1 | auto | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| stripe-price | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-form | 1 | auto | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| ui-overflow | 1 | auto | 0 | 0 | 1 | 4277 | 0 | 0 | 0 |
| api | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| counter | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| docs-version | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-unknown | 1 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-events | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-price | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-form | 2 | auto | 0 | 0 | 1 | 0 | 0 | 0 | 0 |
| ui-overflow | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| api | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| counter | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| docs-version | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-unknown | 2 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-events | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| stripe-price | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-form | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ui-overflow | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| api | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| counter | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| docs-version | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| compat-unknown | 3 | auto | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.
