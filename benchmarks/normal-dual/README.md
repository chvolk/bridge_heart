# Bridge on Karen's Normal Mode Coder

21 December 2026 · [Sanitized measurements](results.json) · [Service configuration](../../ops/karen/README.md)

One Qwen3-Coder-30B-A3B Q8_0 instance served two 32,768-token slots. Requests used the existing server sampling defaults for the lead, temperature zero for specialists and Bridge's stable prompt layout. The short desktop and phone preview used the baseline profile with seed 101. No other model settings changed.

## First pass

Two independent runners launched 20 adaptive goals, each with a 210-second agent budget. Each runner processed its queue in order. Final scoring ran outside the budget, including on timeouts. A task passed only if Bridge finished and the independent grader accepted the workspace.

| Area | Passed | Observations |
| --- | ---: | --- |
| Git and MCP | 3/3 | Staged vs working changes, CI review, version lookup |
| Game mods and legacy configuration | 4/4 | Cosmoteer yard, Fabric manifest, order conflicts, video settings |
| Refactoring and operations | 1/2 | Rename passed. Service and client ports were correct at termination, but repeated reads prevented completion. |
| Backend, identity and billing fixtures | 6/6 | Django, PostgreSQL, REST list, API, tenant boundaries and event handling |
| Frontend, data and gameplay | 2/5 | UTC chart series and cumulative scoring passed. Next.js and pagination produced correct workspaces but failed to finish. The layout failed at the intermediate viewport. |
| **Overall** | **16/20** | **19 correct workspaces, zero false completions, zero infrastructure failures** |

This is a selected sample, with one attempt per task. Scheduling, generated text, and occupancy varied. It measures this configuration under load. There was no matched 20-case one-slot comparison.

## What changed after the first attempts

- A goal limited to one output can skip planning. Explicit plans, milestones, multi-file work, existing todos and team workflows retain their normal flow.
- The lead gets a reminder to run its required diagnostic. It can request exploratory function probes explicitly or use them after a failed check. After a failed check and a repair, duplicate edits or repeated unchanged reads can focus one model turn on diagnostics. The tool still needs approval where applicable.
- Next.js fixture failures carry the underlying error. The responsive browser grader distinguishes required and observed layout and reports computed styles. The acceptance criteria stayed fixed.
- The benchmark reports progress once per minute. Specialist results are recorded by role, even when the reviewer and tester finish together.

Already in the initial run, Bridge could reattach relevant excerpts from explicitly named, previously read specifications after failed diagnostics. The excerpts are treated as untrusted data and invalidated when the tracked version changes.

## Targeted follow-up

Five of six passed. These are separate unseeded attempts with the same 210-second limit. The two web fixtures had updated failure messages. A pass here does not replace a miss from the first run.

| Task | Initial seconds | Follow-up seconds | Follow-up outcome |
| --- | ---: | ---: | --- |
| Service configuration | 118.9 | 46.4 | Passed, 4 reads vs 13 on the first attempt |
| Next.js filter | 152.2 | 29.8 | Passed, 6 model calls vs 25 |
| Paginated scrape | 210.0 | 51.5 | Passed after a browser timeout detected a loop. Two writes vs eight |
| Responsive layout | 210.0 | 172.3 | Passed at all three widths. Still expensive at 23 calls |
| Git index | 65.7 | 23.2 | Repeated unchanged inspection without writing a report |
| PostgreSQL ranking | 52.2 | 21.2 | Passed |

When inspection repeats unchanged before a bounded task's first edit, the lead now gets a prompt to reuse available evidence, identify a specific missing fact, and produce the requested output if ready. After this change both Git trials and both MCP CI review trials passed. This is a small recovery sample. Git inspection remains a candidate for repeated seeded testing.

## Integrated release dashboard

The later [incremental construction trials](../incremental-dashboard/README.md) include the first completed dashboard that passed all scoring stages and the screenshots from that run.

The first attempt wrote four files and timed out at 840 seconds. All three backend milestone attempts failed. The lead had read only its own implementation. It used local mock models despite the contract specifying injected model classes, and a function accepted the wrong number of arguments. The browser journey never ran successfully.

Bridge now routes an explicit instruction such as `Read docs/spec.md first.` through the built-in scoped file reader before planning. The lead receives the tool result with its version tracked. This applies to simple project-relative Markdown, text or reStructuredText paths named in a goal. An approval refusal stops the run. Existing scope checks and read length limits still apply.

The second run confirmed that the lead read the contract. It passed the Django/PostgreSQL milestone, the JavaScript client milestone and visible examples. It then repeated diagnostics while its checklist remained unfinished and stopped after 494.2 seconds. Independent grading found a client-side exception rendering a deep link even though both API requests returned HTTP 200. This attempt ran without the other queue competing for inference, so the timing change cannot be attributed to the reading change alone.

Bridge now allows the host verifier to provide early feedback once per edit when only unfinished todos block acceptance. An open plan still blocks completion, and the normal acceptance checks still apply. Browser failures include the first captured runtime exception when available.

The third trial reached the independent browser test while Bridge was still working. It recovered from a client runtime exception and rendered the dashboard with data. The last workspace passed both service and client milestones and the visible examples. The browser challenge and held-out inputs still failed. The UI exposed a button where the contract required a link, and rendered a locale-formatted date where an ISO date was required. The 40-turn cap ended the run at 669.8 seconds. Later interactions remain unverified. The overall dashboard score is **0/3**.

A final patch surfaces role mismatches and ISO date format mismatches together. It was tested with synthetic feedback, with no further live dashboard attempt. The next reliability test should isolate this UI repair against a fixed service and client, then rerun the complete project across multiple seeds. Hold the turn limit and server load constant. Track successful user interactions as well as module checks.

## Validation

Type checking and the build passed. All 173 unit tests and 79 offline benchmark controls passed. The isolated lab suite passed, including reference projects and intentional failures. The controls establish that the graders accept working implementations and reject selected regressions. They are excluded from the model scores. The 35 recorded agent attempts include reruns and three dashboard attempts. None produced a false completion by the automated grading criteria. Mod trials are static checks and do not establish in-game compatibility.

## Private frontend preview

Bridge found the startup script and route in a snapshot of 1,194 files. It had read access to 162 routing and startup files and could write only an in-memory preview recipe. The browser controller used a prepared dependency image and synthetic HTTP responses. At 1366 and 390 pixels, Chromium saw the required content, CSS, fixture requests, empty state, disclosure behavior and no horizontal overflow. The trial completed in 44.2 seconds with nine tool calls. This covers assisted frontend startup only. Private project contents and screenshots are excluded.

## Concurrency and headroom

Four short reviewer/tester trials alternated paired, serial, serial and paired on the same two-slot server. All eight verdicts passed. Peak occupancy matched the intended 2, 1, 1 and 2 slots. Paired trials averaged 2.145 seconds and serial trials averaged 4.841 seconds. Generated lengths varied. This is a small latency check, with no claim of a proportional speedup in end-to-end development.

During a ten-minute sample of the first workloads, 269 of 300 observations had both slots active. Minimum available memory was 18,092 MiB. System-wide swap writes totaled 21.98 MiB with 384 ms of full memory stalls and zero new OOM kills. Available memory changed as other services used the shared machine. This window establishes no guaranteed reservation or worst-case bound. See the earlier [shared chat measurements](../coder-capacity/README.md) for response latency under load.

A multi-file rename passed initially during contention. A later standalone attempt paused before editing after repeated reads. After broadening the repeated-inspection guidance beyond single-output goals, the next standalone rename passed in 49.3 seconds, including one parallel pair of distinct reviewer and tester reports. The initial and standalone timings have different contention and generated outputs.

Keep the two slots for independent work and paired read-only reviews. The second slot does not increase a lead's context. Concurrent writes stay serialized within each goal. Switching to Big or Image and returning to Normal still needs a separate coordinated lifecycle test. The shared lock only protects transitions on the HomeNet paths that honor it.

## Reproduction

Use the [bench instructions](../../tests/bench/README.md) and the existing offline lab image. For the two queues, use separate PowerShell terminals with the same environment. Run the larger project and follow-ups as capacity becomes available, with at most two simultaneous runners. The test controller restricts model writes to virtual workspaces. Browser, database, identity and billing checks use isolated fixtures. Git results replay a captured offline repository. No model shell, game installation, real payments, private database or production identity provider is required.

```powershell
$env:BH_KAREN_LOCK="1"
$env:BH_PARALLEL_REVIEWS="1"
$env:BH_CACHE_LAYOUT="stable"
npm.cmd run bench -- --model qwen3-coder --mode auto --cases git-index,legacy-video,ci-review,cosmoteer-yard,docs-version,service,rename,fabric-update,mod-order,rest-list,chart-series --timeout 210
npm.cmd run bench -- --model qwen3-coder --mode auto --cases django-search,postgres-rank,next-filter,clerk-tenant,stripe-events,scrape-pages,ui-overflow,api,recurring --timeout 210
npm.cmd run bench -- --model qwen3-coder --mode auto --cases journey-releases --timeout 840
npm.cmd run bench -- --model qwen3-coder --mode auto --cases service,next-filter,scrape-pages,ui-overflow,git-index,postgres-rank --timeout 210
npm.cmd run bench -- --model qwen3-coder --mode auto --cases git-index,ci-review --repeat 2 --timeout 210
```

Reruns execute the current source. The JSON preserves the source fingerprints for each batch. The private preview requires a local, trusted fixture profile and is intentionally excluded from the public commands.
