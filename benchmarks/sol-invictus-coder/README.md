# Sol Invictus generation benchmark

## Follow-up with structured goal checks

[Verified scenario](verified/Sol-Invictus.scenario) · [Editable design](verified/design.json) · [Run evidence and prompts](verified/runs.json)

The same full 68-node prompt ran in fresh virtual workspaces on Qwen3-Coder 30B Q8 with the same inputs, tools and time budget. The model had no access to the reference solution. The first change rejected incomplete proposals before approval. Coder repeated the same omission and paused after 167.4 seconds with no writes.

Bridge then carried the explicit parent-child list forward as data. During construction the model saw the required parent names and supplied the remaining design fields. Bridge expanded the user-specified child lists, revalidated the full arguments, checked the proposed bytes and requested approval. The acceptance reviewer saw the original objective. This measures Bridge and the model together.

| Run | Seconds | Published archives | Independent checks |
| --- | ---: | ---: | --- |
| Grouped input | 89.5 | 1 | Pass |
| Fresh run with additional reviewer guidance | 129.7 | 1 | Pass after a 69-node proposal was rejected before writing |

Both runs produced one yellow star, eight ordered planets, five dwarf planets, 30 correctly parented moons, 12 rocky asteroids and 12 icy asteroids. Every node was reachable from both starts. The saved archive comes from the 89.5-second run. Its design reproduces all three ZIP members byte for byte. Earth and Mars are one lane apart. The inspector cannot establish in-game loading or match balance.

## Earlier runs

December 20, 2026 (Arizona). Qwen3-Coder-30B-A3B Q8_0 on Karen, 32,768-token context. [Run evidence and exact prompts](results.json) · [Original-prompt ZIP](original/Sol-Invictus.scenario) · [Editable design](original/design.json)

| Test | Time | Outcome | Nodes | Lanes | Attached moons |
| --- | ---: | --- | ---: | ---: | ---: |
| Original goal | 65.3 s | Static pass after one correction | 36 | 40 | 6 |
| Full 68-node goal | 540 s | Timed out and paused | 49 | 51 | 26 |
| Full goal with explicit orbit structure | 452.7 s | Bridge reported success incorrectly | 68 | 73 | 26 |

The original goal asked for representative moons. The saved ZIP contains eight planets in order around one yellow star, Pluto, ten rocky asteroids and ten icy asteroids. Earth and Mars are one lane apart. Distances are compressed and starts use stock home worlds. Balance, rendering and game loading remain untested. The editable design omits duplicate top-level moon entries that Bridge already discarded. Rebuilding it reproduced each ZIP member byte for byte.

The strict test specified five dwarf planets, two belts with 12 objects each and 30 named moons. Coder used all 32 body slots, including 21 duplicate moon entries. It omitted Haumea, Makemake, Eris, their four moons and the entire Kuiper Belt. All five exports were identical. Bridge flagged the 49-node shortfall before timeout.

The guided prompt added the 15-entry structure, nested moon instruction, unit hints and verification sequence. After a 64-node attempt, Coder reached 68 by adding Orcus, Salacia, Quaoar and Varuna. Pluto had only Charon. The final answer wrongly claimed Styx, Nix, Kerberos and Hydra were present. Check the exact roster and parent links before accepting a goal. Detect identical archive retries by content hash.

## Method

Three independent sessions used Bridge's adaptive agent loop with the in-memory workspace and tool list from [sinsChat](../../tests/sinsChat.ts), 48 turns and 540 seconds per session. Approvals were simulated for sandbox edits and native inspection. No model shell execution, host filesystem tools, web requests or manual edits to the running design. The inputs were 15 original scenario files and three JSON files from Old Sins, plus two reserved output names. No completed reference map was supplied. Output files were isolated between runs.

Separate Python ZIP and graph checks reopened each final result, checked CRCs and JSON, inspected orbit order and moon parents, and traversed the lanes from both starts. The [previous full map](../../examples/modding/sol_invictus/Sol-Invictus-Full.scenario) passed the same strict roster checks as a positive control. Only the original-prompt passing export is included here.
