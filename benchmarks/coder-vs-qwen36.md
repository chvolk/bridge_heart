# Bridge on Karen in Normal Mode

Run on December 20, 2026 (Arizona). [Raw BridgeBench results](coder-vs-qwen36-results.json)

Each model got a fresh copy of each task, the same single-agent workflow, and 180 seconds. The models ran sequentially and alternated first position. The virtual workspace allowed only designated outputs. JavaScript ran in sandboxed Chromium. The models had no shell or direct access to the host filesystem.

Both models passed all four tasks. Coder finished three of them faster and used 36% less total agent time (219.5 vs 342.8 seconds). Qwen3.6 won the printer task. The largest time difference came from Sins II archive recovery, which accounted for 75.1 seconds of the 123.3-second gap.

| Task | Qwen3-Coder 30B Q8 | Qwen3.6 35B Q8 |
| --- | --- | --- |
| Scoring across turns | Pass in 73.9 s | Pass in 113.4 s |
| Printer configuration | Pass in 27.7 s | Pass in 16.8 s |
| Five-file refactor | Pass in 59.4 s | Pass in 79 s |
| Sins II archive recovery | Pass in 58.5 s | Pass in 133.6 s |

| Model | Passes | Correct outputs | Agent seconds | Inference calls | Reported output tokens | Tool calls | Tool errors | Repeated calls | Peak prompt tokens |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| qwen3-coder | 4/4 | 4/4 | 219.5 | 52 | 5485 | 51 | 1 | 10 | 7067 |
| qwen3.6:35b-a3b-q8_0 | 4/4 | 4/4 | 342.8 | 41 | 10621 | 56 | 2 | 8 | 7676 |

Correct outputs passed the examples, challenge and held-out checks, plus required archive inspection where applicable. A pass also required the agent to finish. Time excludes independent grading. Servers may account for reasoning tokens differently. Tool errors include failed diagnostics during repairs. Repeated calls have the same tool name and arguments and may be justified after edits.

Both models failed their first diagnostic on the scoring task and recovered. That test repairs one function. The Sins II task rebuilds an archive from prepared files and checks preservation. Neither task measures full game creation or in-game compatibility.

This compares the deployed configurations. Coder used llama.cpp with 32,768 tokens. Qwen3.6 used the shared server with a 16,384-token Bridge budget. Server defaults, other workloads and run-to-run variation can affect elapsed time. One trial per model per task cannot establish reliability. Earlier exploratory printer runs are excluded.

## Reproduction

Bridge source fingerprint `391b2568f3fbed6e6a522604e6b19cabe2726a098d335759fafdefe7c3a15e9e`

Run in PowerShell from the Bridge directory with Karen in Normal Mode and the default model settings.

```powershell
npm.cmd run bench -- --model qwen3-coder --mode single --cases recurring --timeout 180
npm.cmd run bench -- --model qwen3.6 --mode single --cases recurring --timeout 180
npm.cmd run bench -- --model qwen3.6 --mode single --cases printer --timeout 180
npm.cmd run bench -- --model qwen3-coder --mode single --cases printer --timeout 180
npm.cmd run bench -- --model qwen3-coder --mode single --cases rename --timeout 180
npm.cmd run bench -- --model qwen3.6 --mode single --cases rename --timeout 180
npm.cmd run bench -- --model qwen3.6 --mode single --cases sins-recovery --timeout 180
npm.cmd run bench -- --model qwen3-coder --mode single --cases sins-recovery --timeout 180
```
