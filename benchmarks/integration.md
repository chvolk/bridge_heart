# Integration, modding and inference checks

## What is verified

The Windows checkout passed type checking, the compiled build, 98 unit and integration tests and 71 offline controls covering 62 scenarios. The existing Galactic Engineers project also passed its ten-round AI match, restart, economy and 11 card effects. These results cover the current client and test harness. Live model results below are small development samples, with exact revisions recorded in the manifests.

## Interactive applications

Bridge can now run a classic JavaScript transition function in a fresh sandboxed Chromium page with `state_probe`. The planner asks for an example event sequence and the lead can compare returned state with rendered counters from `browser_probe`. The tool reports the first unexpected state, accepts partial nested expectations, and catches changes to the supplied JSON state. A successful model-designed check never replaces the independent challenge.

The [first development run](roadmap-integration-first-report.md) still timed out at 540 seconds. A [browser observation](roadmap-integration-first-results.json) showed the cumulative score reaching 1, 3, 6, 10 and 15, then the final End click timed out. A separate journey detected incorrect production in round two. The new public diagnostics check one purchase and production before the six-round sequence and identify a premature game end with the round and phase. The objective now states explicitly that income replaces unused credits. A separate challenge includes a turn without buying anything and a restart. The original independent full match and legal rival-score check remain.

In the [second run](roadmap-integration-interrupted-report.md), both state and DOM checks caught 7 credits instead of 4. The [trace](roadmap-integration-interrupted-results.json) ended in a connection error after 105.1 seconds. The service subsequently refused requests to its configured port. No successful end-to-end build is claimed. This was also a change in client, fixture and cache configuration, so it cannot establish a speedup or a cause of the outage.

The offline integration replay intentionally injects both faults, scripts repairs through the normal goal loop and requires a verified match. The workshop case exercises a separate UI with a queue, limited stock, cancellation, replenishment, dispatch and reset. Its reference and negative controls passed. Live workshop generation and a successful full-game run remain open. Lead requests now have a bounded reconnection delay before tool dispatch. Tests demonstrate that cancellation interrupts the delay and completed tools do not run twice.

## Real game test

The configured Spark model completed the [Cosmoteer case](roadmap-cosmoteer-report.md) in 27.7 seconds with seven tool calls and no tool failures. BridgeBench supplied a deliberately incorrect virtual file. The scorer compared all repaired bytes with the [trusted Pocket Yard sample](../examples/modding/pocket_yard/mod.rules). The real game received the reviewed example only. See the [modding guide](../MODDING.md#cosmoteer-and-pocket-yard).

Cosmoteer 0.30.5a (Steam build 26230688) used separate save and cache directories with Steam integration disabled. An initial ID-only profile left the mod disabled. Using an absolute folder path in EnabledMods made the game log list bridge.pocket_yard 1.0.0. In a fresh Creative game with No Galaxy, the Build New Ship preview showed an 80 by 80 grid. The installed base rules specify 120 by 120. No existing save, Steam subscription or Workshop upload was involved.

The [automated loader retest](cosmoteer-loader.json) loaded data in 60.6 seconds. One texture-cache file access warning was logged. The game completed loading and the test checked that the base rules were unchanged. This retest checks activation and startup. The grid observation was manual. The local RTX 3080 Ti reached 41% utilization and 3,426 MiB used across 30 whole-device samples during automated loading. One separate observation during Creative mode showed 86% and 4,046 MiB. These measurements say nothing about the remote inference GPU.

## Hosted integrations

The standalone test uses fixed public requests and the normal Bridge transport. The [Microsoft Learn MCP endpoint](https://learn.microsoft.com/en-us/training/support/mcp-developer-reference) returned the [Get-FileHash documentation](https://learn.microsoft.com/powershell/module/microsoft.powershell.utility/get-filehash). A non-allowlisted request was rejected. The new `github_ci` tool read [a public TypeScript Actions run](https://github.com/microsoft/TypeScript/actions/runs/50586083952), then matched its job to both run ID and revision `fa381208a351c8293d38ea796aed80374e92b87a`. No authentication, publication, private repository, or live network access from the model was used.

## Spark inference

The [raw samples](inference-profile.json) contain four pairs in alternating order, each with a prime and a repeat. The server reported qwen3-coder, Q8_0, one slot, and a 32,768-token window. Each request asked for a symbol from an approximately 4,000-token synthetic source index. All 16 answers matched. Only workspace verification status changed between prime and repeat within each layout.

| Median on repeat requests | Default | Stable layout |
|---|---:|---:|
| Cached tokens | 26 | 4,020 |
| Prompt processing | 2,085 ms | 76 ms |
| End-to-end time | 2,571 ms | 495 ms |
| Reported generation tokens per second | 43.1 | 31.3 |

The benefit came from less prompt processing. The outputs were short and generation throughput was lower. The experiment does not predict long coding-task performance. The new layout stays opt-in via `BH_CACHE_LAYOUT=stable`. No model, driver, power limits or server configuration changed. The server's metrics endpoint was disabled and its SSH service refused the default identity, so GPU-level telemetry on the Spark remains unverified.

## Reproduction

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
npm.cmd run bench:check
npm.cmd run test:cards
npm.cmd run test:hosted
npm.cmd run test:cosmoteer
npm.cmd run bench:gpu -- 10
npm.cmd run bench:inference
npm.cmd run bench:integration
```

The first five commands use local fixtures. The hosted check contacts the public services above. The game test launches the installed game with temporary data. GPU sampling requires local nvidia-smi. The final two commands require the configured inference service. The benchmark isolates model writes in memory. Do not run the hosted test, game or another inference load concurrently with performance comparisons.

