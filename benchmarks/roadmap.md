# Roadmap implementation and evaluation

This is the initial pass. See the [integration follow-up](integration.md) for updated coverage, real game testing, hosted services and cache measurements.

Tests ran against qwen3-coder on the configured Spark with a reported 32,768-token window. BridgeBench exposed virtual files, fixed diagnostics, in-memory records and sandboxed browser interactions. The model had no host execution tool, developer repository, live service or credential access. Trusted test code separately used temporary directories, a local bare Git remote, loopback servers and disposable browser profiles.

## Initial matched comparison

[Report](roadmap-comparison-report.md) · [Results](roadmap-comparison-results.json) · [Configuration](roadmap-comparison-manifest.json)

Both configurations completed capacity and printer. Both produced correct files for the rename and then paused. The reviewer falsely reported obsolete callers. The score was 2/3 with zero false completions for each mode. The forced team completed 46.3 verified tasks per agent-hour and the initial adaptive route completed 36.1. These are extrapolations from three observations per mode on one server. There is no demonstrated throughput advantage for the adaptive controller in this sample. The refactor route already used specialists, so the rename pair reflects run variability under the same team policy.

The next change widened the reviewer's initial view of changed files within its token cap. It also gave the lead a batch replacement tool, recognized exact duplicate edit attempts at the same version and allowed a second review against independent evidence for small multi-file tasks. The [rename retest](roadmap-rename-report.md) passed in 62.6 s with a single review, 15 tools and zero tool errors. This is one development retest. The changes cannot be credited individually.

## Application recovery

The [first engine-builder run](roadmap-engine-report.md) stopped in 309.5 s after five unsuccessful attempts to render market buttons. Automatic recovery did not solve it. Additional feedback now reports the actual container markup, button parents and script locations, and the prompt explains the DOM contract for static apps. The independent scorer also checks resource accounting and whether rival scores are reachable through legal purchases. Scorer revisions are tracked separately.

The [second run](roadmap-engine-recovery-report.md) reached its 420 s limit. Its final files passed purchase and production but failed the full match. Intermediate observations showed a missing container ID even though the buttons existed. The lead tried clicking "Generator" as a CSS tag and sent internal prerequisite names to diagnostics. These findings led to button-name support, advertising just the pinned command and a public two-turn scoring regression check. Earlier engine scores used the earlier scorer and should remain separate from new retests.

The [third engine run](roadmap-engine-scoring-report.md) passed the early scoring milestone, then timed out during repair after reviewer concerns about the AI and end condition. The independent match detected a wrong player score after round six. Public feedback now checks all six rounds of consecutive scoring purchases. The held-out test starts with a production card, keeping its strategy separate.

The [fourth run](roadmap-engine-full-report.md) timed out at 540 s. The final submission failed production in round two. The trace included wrong credits after round one and two failed exact replacements. Subsequent changes added anchored line-range edits, browser observations after each interaction, viewport selection before page load and turn-phase guidance.

The [fifth run](roadmap-engine-final-report.md) used a lead temperature of 0.15 with the updated client. It timed out at 540 s without claiming success. The purchase and production checks passed. The [browser trace](roadmap-engine-final-results.json) showed one point added per turn even with several scoring cards. The independent match caught the wrong player score after round three. This run changed both sampling and client code, so it cannot show the effect of temperature alone.

After this trial the browser tool gained per-click changes for watched integers, and turn-based task guidance now asks the model to track active sources and cumulative totals separately. A fixed browser test verifies the observations. The changes have no live evidence yet for from-scratch game completion. Keep the held-out strategy and scoring checks intact.

We isolated the scoring defect in a new [recurring effects task](roadmap-recurring-report.md). The model repaired a broken function in two of two trials (median 14.3 s) without a tool error. The independent checks cover cumulative scoring, stacked purchases, turns with no purchase, an empty match, frozen input and separate matches. The smaller task supplies a function signature and omits rendering, AI and event handling. The next full-app evaluation should check whether Bridge can separate and test these rules on its own.

## MCP and resume

The [CI review run](roadmap-ci-report.md) passed in 86.7 s using only fictional data over the SDK's in-memory transport. It repeated 12 calls. Several retries followed broad challenge feedback. Later versions name the specific disputed fields without exposing the expected answer and record independent check timing separately. Replaying the completed run returned identical results without new trials. Changing the repeat count was rejected.

## Modern and legacy game mods

The [initial six tasks](roadmap-mods-initial-report.md) scored 5/6 with zero false completions. The model produced a Luanti manifest that did not declare the required dependency correctly, then kept trying to verify stale or invalid inputs. We clarified the flat manifest syntax and added diagnostics that identify the required file versions and Lua script check.

The [full development rerun](roadmap-mods-report.md) scored 6/6 with zero false completions, 37 tool calls, two repeats and no tool errors. The median was 19.1 seconds. The six cases totaled 119.6 seconds. The model updated a Fabric dependency (18.6 s), registered a Luanti item (19.6 s), preserved unrelated legacy INI settings (12.2 s), ordered dependencies (17.4 s), and packaged Quake PAK (22.8 s) and Doom PWAD (29.0 s) overlays. Independent checks parsed metadata, inspected the Lua syntax tree, and compared archive entries and bytes. The model used a virtual workspace throughout.

The final review found that two export formats sharing the same source could cancel each other's stale-input checks. The tracker now distinguishes file format, ordered input paths, archive names and encodings. After the fix, [both package tasks](roadmap-mods-packaging-report.md) passed again (PAK 33.5 s, PWAD 28.2 s) with no false completions. An offline test covers multiple releases sharing one source and rebuilding only one format.

This is a small sample on synthetic projects. No installed game, save, mod loader or generated script was launched. See the [guide and offline example](../MODDING.md), [results](roadmap-mods-results.json) and [run configuration](roadmap-mods-manifest.json).

## Final local checks

| Check | Result |
|---|---|
| TypeScript source and tests, compiled CLI | Passed in the workspace and a separate install |
| `npm.cmd test` | 91 passed, including offline mod inspection, cross-format stale release detection and Git conflict inspection |
| `npm.cmd run bench:check` | 68 controls covering 60 cases with reference solutions, negative controls and scorer checks |
| `npm.cmd run test:cards` | Existing Galactic Engineers app passed ten rounds, AI handoff, scoring, restart, market, deck cycling, affordability and all 11 effects |
| Compiled CLI with disposable home | MCP discovery and narrowing against the local Everything server, add/list/delete project notes, invalid option, offline mod exits 0/1/2 |
| PowerShell alias | `bridge --inspect-mod` checked the included Grid Bearing files with no model connection |

The [playable example](../examples/galactic-engineers/play/index.html) and the from-scratch engine benchmark are separate projects. A passing match in the example doesn't establish a passing model run.

## Capabilities and limits

| Workstream | Implemented in this pass | Next evidence or limit |
|---|---|---|
| Routing | Adaptive classification, explicit overrides, session status, budgets and failure escalation | Compare repeated trials across project sizes before further default changes |
| Repository | Bounded lexical symbol and manifest map, package scripts, guarded search, file versions and exact batch replacement | Dynamic calls, generated code and aliases can require manual tracing |
| Recovery | Symptom and source history, replan, repeat limits, step replay and independent verification when available | A paused goal can still need user input when evidence is insufficient |
| Tool ecosystem | Scoped Git including read-only conflict stages, filesystem, diagnostics, HTTP, TLS, SQLite, stdio and HTTP MCP, isolated Playwright | Trusted host shell and Git hooks are outside file-tool confinement. No automated public writes or destructive cleanup |
| Inference | Per-role latency, reported tokens, peak prompt, cache usage where supplied, sampling knobs and matched reports | No GPU counters, quantization changes, server tuning or claim of a faster backend |
| Memory | Explicit user notes, revision and configuration invalidation, expiry, inspection and deletion | No automatic inference of preferences. Root manifests cover common projects only |
| Evaluation | 60 tasks with references, negative controls, resume manifests and independent scoring | Exact-edit cases check textual fidelity. CI, library and IT service records are synthetic. No production integrations were contacted |
| Game mods | Manifest, dependency, Lua, archive and encoding checks, release packages and offline inspection | Verify with isolated game runtimes before claiming loader compatibility |

### Follow-up gates

1. Use the repeated-effects exercise as a regression check alongside full game trials. Compare repeated runs with the same source revision, sampling, time budget and full-match scorer before changing the default game workflow.
2. Repeat the paired comparison with frozen client sources before choosing sampling or concurrency settings. Collect server memory and queue measurements separately on a monitored Spark.
3. Use read-only credentials on a dedicated test project to validate real hosted documentation and CI schemas before enabling any publication workflow. Keep those secrets out of BridgeBench.
4. Add isolated language runtimes before making behavioral claims about generated shell, Python or PowerShell programs. Retain the virtual path and command restrictions throughout.
5. For game mods, use disposable loader profiles and new saves, test startup and teardown, then check the requested behavior in the game. Compare two releases that share source files to catch stale outputs.
