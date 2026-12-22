# Matched Coder trials

9 comparable pairs, 0 infrastructure exclusions. Qwen gained 2 passes and lost 2 relative to baseline.

| Metric | Baseline | Qwen |
| --- | --- | --- |
| Completed and correct | 5/9 | 5/9 |
| Correct artifacts | 5 | 5 |
| False completions | 1 | 0 |
| Timeouts | 1 | 3 |
| Agent seconds | 1082.3 | 950.4 |
| Passes per agent hour | 16.63 | 18.94 |
| Repeated tool requests | 61 | 46 |
| Unchanged repeats | 20 | 16 |
| Failed tool results | 21 | 24 |
| Diagnostic recovery hints | 2 | 4 |
| Requests | 136 | 136 |
| Missing usage | 1 | 3 |
| Reported prompt tokens | 697464 | 727925 |
| Reported generated tokens | 32898 | 27724 |
| Reported cached tokens | 578774 | 600560 |
| Cached fraction when reported | 83.0% | 82.5% |
| Peak lead prompt | 8938 | 12463 |
| Lead prompts above estimated input budget | 0 | 0 |
| Lead prefix changes | 0 | 0 |
| History compactions | 0 | 0 |
| Older result trims | 0 | 0 |
| Duplicate characters removed | 0 | 2525 |
| Finish reasons | tool_calls 135, incomplete 1 | tool_calls 133, incomplete 3 |

| Task | Seed | Baseline | Qwen | Base seconds | Qwen seconds | Base unchanged | Qwen unchanged |
| --- | --- | --- | --- | --- | --- | --- | --- |
| api | 101 | pass | pass | 120.8 | 63.4 | 0 | 1 |
| ui-overflow | 101 | failed | timeout | 88.6 | 180 | 4 | 2 |
| stripe-events | 101 | timeout | pass | 180 | 47.7 | 3 | 0 |
| api | 202 | pass | timeout | 153.2 | 180 | 1 | 3 |
| ui-overflow | 202 | pass | timeout | 92.2 | 180 | 1 | 2 |
| stripe-events | 202 | pass | pass | 98.1 | 59 | 3 | 0 |
| api | 303 | false completion | pass | 103.1 | 56.6 | 0 | 1 |
| ui-overflow | 303 | failed | failed | 166 | 132.4 | 7 | 7 |
| stripe-events | 303 | pass | pass | 80.3 | 51.3 | 1 | 0 |
