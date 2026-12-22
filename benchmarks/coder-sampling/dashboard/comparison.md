# Matched Coder trials

3 comparable pairs, 0 infrastructure exclusions. Qwen gained 0 passes and lost 0 relative to baseline.

| Metric | Baseline | Qwen |
| --- | --- | --- |
| Completed and correct | 0/3 | 0/3 |
| Correct artifacts | 0 | 0 |
| False completions | 0 | 0 |
| Timeouts | 0 | 0 |
| Agent seconds | 1701.5 | 2073.9 |
| Passes per agent hour | 0.00 | 0.00 |
| Repeated tool requests | 63 | 75 |
| Unchanged repeats | 12 | 7 |
| Failed tool results | 47 | 43 |
| Diagnostic recovery hints | 8 | 5 |
| Requests | 108 | 133 |
| Missing usage | 0 | 0 |
| Reported prompt tokens | 1378309 | 1820655 |
| Reported generated tokens | 38889 | 44465 |
| Reported cached tokens | 1025443 | 1414620 |
| Cached fraction when reported | 74.4% | 77.7% |
| Peak lead prompt | 24136 | 24313 |
| Lead prompts above estimated input budget | 0 | 0 |
| Lead prefix changes | 0 | 0 |
| History compactions | 2 | 4 |
| Older result trims | 2 | 2 |
| Duplicate characters removed | 36476 | 13310 |
| Finish reasons | stop 9, tool_calls 97, length 2 | stop 9, tool_calls 120, length 4 |

| Task | Seed | Baseline | Qwen | Base seconds | Qwen seconds | Base unchanged | Qwen unchanged |
| --- | --- | --- | --- | --- | --- | --- | --- |
| journey-releases | 101 | failed | failed | 714.1 | 730.6 | 3 | 1 |
| journey-releases | 202 | failed | failed | 530.2 | 676.7 | 6 | 5 |
| journey-releases | 303 | failed | failed | 457.2 | 666.6 | 3 | 1 |
