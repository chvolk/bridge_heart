# Coder capacity and frontend trials

These are the earlier capacity experiments. For the deployed two-slot configuration and the subsequent application trials, see [Normal Mode evaluation](../normal-dual/README.md).

## Recommendation

Two 32K slots are worth using when two independent tasks generate substantial code at the same time. They share the same Q8 model. Bridge now checks for two available slots before overlapping its read-only reviewer and tester. Planning depends on exploration and continues to run after it. The paired benchmark runner still schedules trials sequentially. A second, smaller model is unnecessary for the workload tested here.

Keep 64K as a candidate for tasks with genuinely large prompts. A 54,815-token synthetic lookup passed once in 58.0 seconds. Prefill took 52.2 seconds. This demonstrates capacity for one prompt. It does not establish reliable long-context repair, higher quality or busy-day coexistence. We tested 65,536 tokens, slightly above the proposed 62K.

## Normal Mode chat alongside Coder

The [coexistence trials](coexist.json) on 2026-12-21 used the main Qwen3-Next 80B Q4 model at 16,384 context through Karen's usual Ollama gate. The table pairs the same two short questions in all three conditions. Each answer used 35 or 41 output tokens and finished normally. Times are seconds from request to first visible text and to end of stream, excluding warm-up. Each busy sample started one second after dispatching synthetic code generation. Coder's slots were busy at both ends of each chat request.

| Coder load | First text, question 1 / 2 | Full reply, question 1 / 2 | Chat decode tokens/s, question 1 / 2 |
| --- | ---: | ---: | ---: |
| Idle on original service | 0.087 / 0.178 | 0.835 / 1.664 | 46.88 / 27.62 |
| One active 32K slot | 0.143 / 0.289 | 2.624 / 3.328 | 14.10 / 13.50 |
| Two active 32K slots | 0.120 / 0.264 | 2.351 / 3.311 | 15.69 / 13.46 |

The dual run completed four exact proposals in two batches taking 19.264 and 21.705 seconds. The matched single runs finished one proposal each in 17.362 and 17.110 seconds. Chat slowed under coding load. The small difference between one and two active slots is inconclusive. After the second pair Karen switched to Qwen3.6 35B, so the probe stopped before question 3. No forced reload of the chat model was attempted. The observations describe an already resident model. They exclude cold starts, long chat histories, voice, vision, tool use, and end-to-end assistant routing.

### Memory and deployment

- The dual Coder process used 37,115 MiB at readiness versus 34,095 MiB for the original process, an extra 2.95 GiB. The main model used about 47,091 MiB. The dual monitor saw at least 24,361 MiB (23.8 GiB) of [Linux MemAvailable](https://docs.kernel.org/filesystems/proc.html) in the successful window. Samples during the two pairs showed about 6 GiB immediately free. Available memory includes reclaimable cache. Swap was already occupied by 9,103 MiB. Neither completed dual pair saw additional swap writes or an OOM kill.
- Background use changed across restarts. Available memory before the successful switch was 28,013 MiB versus 21,071 MiB at the start of the initial test. Under the earlier, heavier single-slot conditions, subtracting the slot cost from the 19,655 MiB low gives a **planning estimate of 16.2 GiB**. This is neither a guarantee nor permission to fill all available memory. A separate 35B Q8 runner was observed at 36,724 MiB, exceeding both amounts. No test tried to pin all models simultaneously.
- Two other loads tripped the experiment's [memory pressure](https://docs.kernel.org/accounting/psi.html) guard. The initial full avg10 limit of 0.4% also caught ordinary startup transients. Later attempts allowed 2.5% while loading with a cumulative 750 ms full-stall cap, returning to 0.4% after settling. One tripped just after readiness. Consequently there is no dual large-prompt comparison with simultaneous chat. No other service was restarted. All three attempts restored the original Coder service.
- For a supervised deployment, use the same Coder unit with only `--parallel 2 -c 65536` replacing `--parallel 1 -c 32768`. Verify two idle slots of 32,768 each at `/slots` and keep the original flags for rollback. Prefer leaving the layout fixed during use. Queue optional background work in Bridge when chat is busy. Changing the slot count on demand incurs a Coder restart. No persistent change or automatic queue policy was applied.

### Other resident model

A separate series on the original one-slot service measured three short replies from Qwen3-30B-A3B Instruct Q8 while it was resident. Median reply time was 0.832 s idle, 2.041 s during code generation and 2.621 s during a 14,619-token source lookup. All nine replies began within 0.29 s. These are separate from the Qwen3-Next comparison. The synthetic lookup returned all requested rows.

The early runs interleaved individual idle and busy questions. The current [probe](coexist.py) groups questions within each workload, samples memory during requests and includes the larger lookup. Use the [Ollama resident model list](https://docs.ollama.com/api/ps) to choose an already loaded model via `BRIDGE_BENCH_CHAT_MODEL` if different from the main model. The probe checks residency before [generation](https://docs.ollama.com/api/generate), though a concurrent model switch can race this check. Compare replies with matching active counts at both ends. Early overlap deltas are cumulative since warm-up. Grouped deltas are per workload.

## Existing frontend trial

The [private frontend benchmark](../../tests/preview/README.md) used Bridge's agent loop, the 32K Coder endpoint and an offline Vite browser tool. The controller prepared the dependencies, synthetic GET fixtures and a snapshot of 1,194 files including read access to 162 startup and routing files. Bridge had to find the workspace, script and route from source and write the correct virtual launch recipe. A first run revealed confusing missing-file errors for sources restricted to the browser. Explicit feedback about the boundary and readable sibling files replaced those errors before the paired runs.

All six [matched runs](layouts.json) passed. Each required fresh Chromium checks at widths 1,366 and 390 with HTTP 200, the correct URL and heading, CSS, required API fixtures, an empty state, a disclosure toggle and no horizontal overflow. The reviewer also checked that an intentionally missing UI state and unused fixture failed with HTTP 200. No application server, database or real sign-in was tested outside the offline frontend. This measures assisted startup with prepared dependencies and fixtures. It does not measure autonomous environment provisioning.

| Layout | Seed 101 | Seed 202 | Seed 303 | Mean | Reported cached fraction | Tool calls | Peak input |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Default | 79.7 s | 59.9 s | 72.4 s | 70.7 s | 46.4% | 36 | 14,475 |
| Stable | 39.0 s | 33.6 s | 36.8 s | 36.4 s | 80.2% | 28 | 6,763 |

For similar tasks try `$env:BH_CACHE_LAYOUT="stable"` before starting Bridge. This keeps the lead's system prompt and tool definitions stable through normal state changes and appends the current observations separately. We observed a 48.4% reduction in mean time with different tool choices and cache reuse. Three seeds on one task do not justify a global default change. Private screenshots, launch recipes and source paths are excluded from this report.

## Measurements on Karen

[Retrieval measurements](capacity.json) · [Code generation measurements](generation.json)

| Measured total | One 32K slot | Two 32K slots | One 64K slot |
| --- | ---: | ---: | ---: |
| Three individual retrieval requests | 20.71 s | 23.91 s | 24.30 s |
| Three simultaneous pairs, both finished | 45.20 s | 41.63 s | 49.37 s |
| Same pairs, first answer finished | 22.59 s | 41.34 s | 24.58 s |
| Exact answers across nine common requests | 7/9 | 7/9 | 7/9 |
| Two simultaneous pairs of TypeScript tool calls, both finished | 58.99 s | 33.89 s | — |
| Same generation pairs, first answer finished | 29.25 s | 33.89 s | — |
| Exact file proposals | 4/4 | 4/4 | — |
| Observed model process memory | 34,097 MiB | 37,115 MiB | 37,147 MiB |

On long generations two slots reduced elapsed time for both pairs by 42.5% (1.74× aggregate throughput). Time to the first completed result rose 15.9%. This is a throughput tradeoff. Retrieval used 2,659, 7,209 and 14,619 prompt tokens and took 7.9% less total paired time. For the largest request pair the saving was 0.25 seconds. Independent file proposals used 441 prompt tokens and 577 generated tokens each. They were checked as inert strings. The proposals did not reach a filesystem tool. No claim about arbitrary code correctness follows from matching this regular pattern.

## Controls and caveats

- The same Qwen3-Coder-30B-A3B Q8_0 weights, llama.cpp build d317870, embedded Jinja template, GPU and explicit baseline sampling ran throughout. The order was single 32K, dual 32K, single 64K for retrieval, then single 32K and dual 32K for generation. Elapsed times include queueing. Warm-ups and model loading are excluded. These are small, ordered trials and compute contention was uncontrolled.
- The alternate servers ran temporarily on loopback in place of the Coder process. We changed only the bind endpoint, parallel count and context pool. No persistent service was edited. Coder was unavailable to other clients during those windows. The original Coder service was restarted and verified after each experiment. Other model services were not restarted.
- The same server process held both slots during the dual test. With split KV storage, the [tested llama.cpp implementation](https://github.com/ggml-org/llama.cpp/blob/d317870/src/llama-context.cpp#L369-L376) divides total context by sequence count. The dual test specified 65,536 total and verified two 32,768-token slots. Both alternate configurations used about 3 GiB more GPU process memory than the original.
- The minimum observed system memory available during alternate runs was 28,496 MiB. Swap was already in use. About 7 MiB of additional swap writes were recorded across both experiments. The guard did not trip. Measurements named memory or atStart contain available MiB, used swap MiB, cumulative swap-out MiB and memory full-stall avg10 in that order. Available memory includes reclaimable memory. These tests do not represent maximum Normal Mode demand.
- The guard checked available memory, new swap writes, memory pressure and unexpected service reactivation while the alternate server was loaded. A separate service cleanup action backed up normal restoration. No permanent configuration change was made.

## Recheck on an already active Coder server

These scripts send synthetic requests to loopback only, validate the expected idle slot layout and never change services. Run on the inference host. Supply the actual port, slots and per-slot context. A successful process exit alone does not indicate correct model answers. Inspect each sample's correct flag.

```sh
python3 probe.py --port 11510 --slots 1 --context 32768
python3 generate.py --port 11510 --slots 1 --context 32768
python3 coexist.py --port 11510 --slots 1 --context 32768
```
