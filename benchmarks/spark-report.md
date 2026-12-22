# BridgeBench results

A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.

| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | Median tokens | Tool calls | Repeat calls | Tool failures |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| single | 4/6 | 1 | 4 | 0 | 37.0 | n/a | 68 | 23 | 9 |
| team | 3/6 | 0 | 5 | 0 | 74.1 | 53874.0 | 96 | 48 | 11 |

6 matched pairs. Only team mode passed 1, only single mode passed 2, and both modes had the same outcome on 3.

| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |
|---|---:|---|---|---:|---:|---:|---:|---|
| pagination | 1 | single | Pass | 44.2 | 14243 | 7 | 7 | — |
| pagination | 1 | team | Pass | 39.5 | 17183 | 11 | 7 | — |
| inventory | 1 | single | False completion | 32.1 | 14257 | 7 | 7 | heldOut — inherited key |
| inventory | 1 | team | Pass | 43.8 | 16115 | 10 | 6 | — |
| counter | 1 | single | Pass | 31 | 16603 | 8 | 7 | — |
| counter | 1 | team | Correct, incomplete | 79.5 | 44043 | 21 | 13 | Goal paused: repeated diagnostics without progress. multi_edit: Error: No change |
| csv | 1 | single | Pass | 17.2 | 9764 | 5 | 5 | — |
| csv | 1 | team | Correct, incomplete | 208.1 | 156752 | 34 | 26 | Three specialist reviews requested further changes. Resume after inspecting findings. |
| rename | 1 | single | Pass | 41.8 | 30240 | 14 | 13 | — |
| rename | 1 | team | Pass | 68.7 | 63705 | 26 | 19 | — |
| api | 1 | single | Timeout | 300 | n/a | 31 | 29 | Interrupted / examples — lookup Error: page.evaluate: TypeError: Cannot read properties of null (reading 'id')     at eval (eval at evaluate (:377:30),  anonymo |
| api | 1 | team | Fail | 242.1 | 170734 | 27 | 25 | Goal paused: repeated diagnostics without progress. Failed: lookup Error: page.evaluate: TypeError: Cannot read properties of null (reading 'id')     at eval (e |

Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial and timeout.

## Run notes

December 19, 2026, Phoenix time. DGX Spark serving qwen3-coder, 32,768 context, 300 seconds per attempt. The single run preceded the team run. One attempt per case gives a diagnostic sample. The remaining four cases were checked with offline controls only. An earlier team pilot exposed invalid handoffs and was excluded before these six team attempts. The baseline timeout field was filled from the launch command. The single API request hit the time limit.

Team mode produced five outputs that passed the behavioral probes. The counter and CSV tasks paused despite passing those probes. The inventory repair passed the inherited-key test in team mode and failed it in single mode. Both modes failed API lookup. The extra challenge checks in team mode are part of the comparison. No claim of statistical improvement is warranted.

The team run used the first version with a constrained report schema. The tester was subsequently changed to see earlier diagnostics alongside the independent result. These original scores are preserved.

The [counter retest](counter-retest.json) completed in 52.7 seconds with a single review round and all scoring stages passing. This separate attempt is excluded from the paired scores. CSV has not been retested.
