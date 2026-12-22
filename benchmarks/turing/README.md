# Bridge on Turing

December 20, 2026 (Arizona). Karen was already in Big Mode with Nanbeige 4.3 33B Q8_0, one slot and 65,536 tokens. Bridge checked the model identity through the OpenAI-compatible API. No mode or server settings were changed.

**Keep Qwen3-Coder as the default for tool-heavy work.** Turing completed the full 68-node goal in 428.8 seconds with lead thinking off and temperature 0.2. Coder’s earlier successful runs took 89.5 and 129.7 seconds. Turing used up to 17,120 prompt tokens in its successful attempt, within Coder's 32,768-token budget. This workload does not measure the potential benefit of Turing's larger context.

## Short tasks

[180-second results](single-results.json) · [Run settings](single-manifest.json) · [360-second retries](extended-results.json) · [Retry settings](extended-manifest.json) · [Previous Normal Mode comparison](../coder-vs-qwen36.md)

| Task | Coder Q8 | Qwen3.6 Q8 | Turing at 180 s | Turing retry at 360 s |
| --- | ---: | ---: | ---: | ---: |
| Cumulative scoring | 73.9 s | 113.4 s | 134.3 s | — |
| Printer configuration | 27.7 s | 16.8 s | 91.6 s | — |
| Five-file refactor | 59.4 s | 79.0 s | Timeout, correct output | 223.3 s |
| Archive recovery | 58.5 s | 133.6 s | Timeout, missing output inspection | Timeout, correct output |

At 180 seconds per task, Turing completed 2/4 with 3/4 correct outputs. Both earlier deployments completed 4/4. Turing's timed-out refactor already had all five edits, a passing check and recorded change review. Archive recovery passed the three independent data checks but missed the required inspection of the new package. On fresh 360-second trials the refactor completed, and archive recovery passed all output checks including inspection. Its 21 tool calls included eight archive inspections and four plan updates. The agent had yet to finish at cutoff. No false completions were recorded.

These are single-agent trials using identical fixture hashes, in-memory projects and independent grading. The earlier models ran on a previous Bridge revision with their deployed defaults. Turing used the final settings from the full goal. The comparison measures the deployed workflows. One attempt per configuration is insufficient to rank general reasoning ability. Interrupted requests may have incomplete token usage.

## Full Sol Invictus goal

[Scenario for in-game testing](sol-invictus/Sol-Invictus.scenario) · [Editable design](sol-invictus/design.json) · [Five runs with prompts, timeline and checks](sol-invictus/runs.json) · [Independent Python check](sol-invictus/verify.py)

Bridge used the [same strict prompt as Coder](../sol-invictus-coder/README.md) on every trial. The prompt specifies 68 nodes, names all 30 moons and assigns their parents. Bridge carries these explicit groups into tool arguments, checks proposals against the objective and builds deterministic geometry and ZIP data. Turing selected local examples, the orbital design and the sequence of actions. The reference solution was unavailable to the model.

| Trial | Change from previous run | Elapsed | Outcome |
| --- | --- | ---: | --- |
| 1 | Server defaults | 540 s | Deadline during first inference. Zero tool calls. |
| 2 | Lead thinking off | 220.2 s | Sandbox denied a PowerShell file query via diagnostics. No package. |
| 3 | Describe sandbox capabilities and reject unsupported requests before approval | 540 s | Nineteen tool calls. Read and planned, no package. First reminder missed tools with implicit read access. |
| 4 | Count observed reads for the reminder and set temperature to 0.2 | 540 s | Corrected duplicate orbit distance. Archive at 402.3 s, static check at 463.3 s. Independent pass, missing final change review and response. |
| 5 | Advise skipping separate planning calls for a single structured deliverable. Describe unique distances and report conflicting entries. Allow up to 1,080 s. | 428.8 s | First proposal accepted at 172.7 s. Static checks at 213 s, recorded changes reviewed at 328.3 s. Goal complete inside the original 540 s. |

These are sequential debugging runs with evolving code and settings. They do not isolate a single cause or estimate a success rate. Trial 5 used 11 inference requests including an acceptance assessment. Its final message uses Bridge’s verified inspection summary and caveats. The harness recorded a 48-turn budget, tool metadata and approvals. Counts for interrupted requests can be missing in server usage. The path in the recorded response belongs to the virtual workspace. The saved file is the identical verified archive under a shorter filename.

The independent checker reopened all ZIP members and checked CRC, JSON, one yellow star, eight ordered planets, five dwarf worlds, 12 rocky and 12 ice asteroids, the exact moon roster, two distinct owners and full reachability along 73 lanes. Rebuilding from the saved design matched every ZIP member byte for byte. The most distant node takes 13 hops from Earth or 12 from Mars. Bridge uses compressed distances, stock starting worlds and moon-sized dwarf planets in this design. Earth and Mars share a direct lane. Actual loading, AI behavior, visual clearance and match balance still need game testing.

The harness used the virtual workspace and tool set in [tests/sinsChat.ts](../../tests/sinsChat.ts). Each trial started fresh from the same 18 read-only top-level inputs and two empty reserved filenames. No model shell execution, web access or host writes. The harness simulated approvals only for in-memory edits and native inspection. Source hashes stayed unchanged in all five trials. The saved files contain the independently checked final candidate, its editable design and the benchmark evidence. Run the following from the repository root to check the saved candidate.

```powershell
python benchmarks/turing/sol-invictus/verify.py
node dist/index.js --inspect-mod benchmarks/turing/sol-invictus/Sol-Invictus.scenario
```

## Reproduce the settings

Use a fresh PowerShell session with Karen already serving Turing. These settings affect the current process and its children. Exit that session to restore your normal configuration.

```powershell
$env:BH_MODEL = 'turing'
$env:BH_TURING_THINKING = 'off'
$env:BH_TEMPERATURE = '0.2'
bridge --model turing --check-model
npm.cmd run bench -- --model turing --mode single --cases recurring,printer,rename,sins-recovery --timeout 180
npm.cmd run bench -- --model turing --mode single --cases rename,sins-recovery --timeout 360
```

For an interactive run of the full goal in memory, use the same environment and your local examples directory. The first command prints the exact input to paste into the test session. The interactive harness prompts for approvals and leaves outputs in memory. The automated runs used the same inputs with simulated approvals and a timer. This needs the original examples to reproduce the discovery phase.

```powershell
(Get-Content -Raw -Encoding UTF8 benchmarks/turing/sol-invictus/runs.json | ConvertFrom-Json)[4].prompt
node --import tsx tests/sinsChat.ts '..\tests\Old Sins'
```
