# Matched Coder trials

1 comparable pairs, 0 infrastructure exclusions. Qwen gained 0 passes and lost 0 relative to baseline.

| Metric | Baseline | Qwen |
| --- | --- | --- |
| Completed and correct | 0/1 | 0/1 |
| Correct artifacts | 0 | 0 |
| False completions | 0 | 0 |
| Timeouts | 0 | 0 |
| Agent seconds | 1492.7 | 381.9 |
| Passes per agent hour | 0.00 | 0.00 |
| Repeated tool requests | 12 | 9 |
| Unchanged repeats | 2 | 3 |
| Failed tool results | 6 | 13 |
| Diagnostic recovery hints | 0 | 2 |
| Requests | 42 | 27 |
| Missing usage | 0 | 0 |
| Reported prompt tokens | 711148 | 263064 |
| Reported generated tokens | 35889 | 9190 |
| Reported cached tokens | 522561 | 199176 |
| Cached fraction when reported | 73.5% | 75.7% |
| Peak lead prompt | 23761 | 17803 |
| Lead prompts above estimated input budget | 0 | 0 |
| Lead prefix changes | 0 | 0 |
| History compactions | 5 | 0 |
| Older result trims | 0 | 0 |
| Duplicate characters removed | 11498 | 2245 |
| Finish reasons | stop 2, tool_calls 40 | stop 3, tool_calls 24 |

| Task | Seed | Baseline | Qwen | Base seconds | Qwen seconds | Base unchanged | Qwen unchanged |
| --- | --- | --- | --- | --- | --- | --- | --- |
| journey-releases | 101 | failed | failed | 1492.7 | 381.9 | 2 | 3 |
