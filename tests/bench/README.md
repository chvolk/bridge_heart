# BridgeBench

Run from the repository root with Node 22.17 or newer. Install dependencies with `npm ci` and, if needed, install Chromium with `npx.cmd playwright-core install chromium --only-shell`. Use npm.cmd in PowerShell to preserve forwarded flags.

```powershell
npm.cmd run bench:check
npm.cmd run bench -- --list
npm.cmd run bench -- --mode both --cases inventory,counter --timeout 300
npm.cmd run bench -- --mode both --cases trace,rename,tasks,engine,duel --repeat 3 --timeout 1200
```

The first two commands work offline. The last two use the configured model server. Running without options selects the 69 standard cases in both modes once with 600 seconds per attempt. The lab and journey suites are opt-in. The runner executes one goal at a time and alternates which mode starts each pair by case and repetition. Each run starts with a fresh session. Leave other inference workloads idle for timing comparisons.

The `git-index` case replays read-only status and diff observations in a virtual workspace. It requires separate evidence for staged and unstaged changes. The model cannot access the host index. Run manifests record the workload lock and parallel review settings. A trial's `parallelReviews` counts overlapping specialist pairs, separate from the number of concurrent benchmark runners.

During live trials the runner prints elapsed time and counters once per minute. After the agent stops, grading can take additional time. A pass requires both `completed` and `correct`. Inspect these fields separately to distinguish an unfinished repair that already works from a completed answer that fails a hidden check.

## Adaptive evaluation and interrupted runs

Use `--mode auto` for adaptive routing or `--mode compare` for matched adaptive and forced team trials. The original `--mode both` pairs forced single and forced team. Adaptive mode also applies the host challenge to solo work before completion. Held-out scoring occurs only after agent termination. Run a small smoke evaluation with the following command.

~~~powershell
npm.cmd run bench -- --mode auto --cases ci-review --timeout 120
~~~

To resume, repeat the original command with `--resume .bridge-bench/<run-folder>`. The runner checks the source and scorer fingerprint, Node version, model name, context, sampling, timeout, modes, repetitions and ordered cases. It copies completed trials into a new directory and retries infrastructure errors and missing trials. A timed-out agent attempt counts as a result. A process that stops halfway through a trial loses that trial's virtual workspace. Only trust your own result files.

The report includes p95 using nearest rank, successful completions per hour of agent time, total measured tokens divided by correct results, review objections, tool failures, recovery after tool errors and observed role latency. Server queue time is included in request latency. Missing cache and usage values are unknown. Scenario seeds control browser randomness. Model sampling can still vary. The client cannot verify server-side quantization, active slot count or the backend model digest.

## Matched sampling trials

Start in a fresh PowerShell session with `BH_CODER_PROFILE`, `BH_TEMPERATURE` and `BH_SPECIALIST_TEMPERATURE` unset. Use a single idle Normal Mode Coder slot. Each repeat starts both profiles from the same fixture and seed with alternating order. Set the cache layout identically for both. In this layout the lead keeps its system prompt and eligible probe definitions stable across routine state changes and receives current goal and workspace information at the end of the prompt.

```powershell
$env:BH_CACHE_LAYOUT="stable"
npm.cmd run bench -- --model qwen3-coder --mode auto --sampling-pair --cases api,ui-overflow,stripe-events --repeat 3 --timeout 180
node benchmarks/coder-sampling/compare.mjs .bridge-bench/<completed-run-folder>
```

The comparison validates both partners and the logged request settings before scoring. It omits a pair if either trial had an infrastructure error. A failed task still counts, including a timeout. `repeatCalls` includes identical requests across edits. `route.unchangedCalls` counts repeated lead calls with matching normalized arguments and results since the most recent observed edit. Full summaries, older result trims and duplicate suppression have separate counters. Each route keeps the last 160 inference records. Use [the Coder experiment](../../benchmarks/coder-sampling/README.md) for the isolated dashboard command and interpretation.

## Application benchmark

Use `npm.cmd run bench:integration` to run the workshop, engine and Cosmoteer repair cases with adaptive routing and 540 seconds per case. The first two use Chromium and the last stays in memory. A run of `npm.cmd run test:cosmoteer` is a separate local loader test that uses only the trusted sample.

Run `npm.cmd run bench:apps` to compare both workflows on tasks, engine and duel. This preset allows six minutes of agent time per attempt. Final scoring happens after that budget. For a longer repeatability study use the following command.

```powershell
npm.cmd run bench -- --cases tasks,engine,duel --mode both --timeout 600 --repeat 3
```

Repeated trials add per-task pass and behavior counts for identical model, context, time limit and fixture configurations. A mixed result means at least one recorded pass and one failure. Infrastructure errors are excluded. The recovery table shows hints, duplicate characters removed from history, review rounds and objections. Character counts measure saved transcript space, not billed tokens.

## IT benchmark

Run `npm.cmd run bench:it` for both workflows with 180 seconds per attempt. The model sees synthetic JSON files and a log. It never contacts a real printer, reads host disks or changes a running service. Fixed JSON checks run in the harness. Generated text is parsed as data. The engine task separately exercises staged browser checks for the shared market, initial economy, next-turn income and six scoring turns. The challenge checks a skipped purchase and restart. The independent match opens with a production purchase. The offline replay deliberately breaks income and ends the match early, then scripts the repairs through Bridge to verify the checks detect both faults.

The recovery table counts individual milestone executions, including rechecks. The JSON retains their order. A failed milestone blocks subsequent checks for that attempt. All three scoring stages still run after termination.

## Workloads

| ID | Requested work | Example of what the judge checks |
|---|---|---|
| printer | Resolve an offline queue against inventory | Correct destination and preserved driver settings |
| capacity | Triage simulated disk usage | Inclusive threshold, stable ties and numeric percentages |
| service | Diagnose a bind conflict from a log | Lowest free allowed port, matching client and unchanged settings |
| recurring | Repair cumulative scoring in an existing card game | Stacking, skipped purchases, empty and independent matches, immutable input |
| pagination | Fix one-based paging | Partial pages and unchanged input |
| inventory | Repair stock reservations | Inherited properties, invalid amounts and immutability |
| csv | Implement an encoder from scratch | Embedded quotes and line breaks |
| rename | Refactor a shared function and callers | Call sites and compatibility |
| api | Repair a pure route handler | Exact paths, status codes and row lookup |
| counter | Repair a browser control | Initial state and both bounds |
| trace | Trace a feed through several files | Visibility boundaries and admin regressions |
| tasks | Build a responsive task app | Keyboard input, duplicates, literal markup and narrow viewport |
| workshop | Build an assembly queue app | Pure transitions, controls, completion, cancellation, replenishment, reset and a 390 px viewport |
| engine | Build a six-round engine builder | Economy, opponent scoring, winner and restart |
| duel | Repair a broken Galactic Engineers game | Ten rounds, AI, market, restart and 11 card effects across shuffles |

## Additional workloads

The library in `library.ts` adds 16 behavioral JavaScript cases, 12 inventory and configuration repairs, and nine exact-edit tasks across Python, PowerShell, shell, TypeScript and SQL. The exact-edit tasks check source preservation only. The host never runs generated scripts. The three MCP cases in `services.ts` use the SDK in memory with fictional data for CI review, documentation matching and IT diagnosis. A pass requires reading every required service record. Run `--list` for IDs and prompts.

## Interpreting results

Both modes give the lead the same request, example checks, 40 lead turns and wall clock limit. The team spends part of that limit on specialists. Its tester also runs a separate challenge suite and can send failures back for repair. This compares the complete workflows. It does not isolate the effect of additional model calls. A failed public assertion includes its expression in diagnostic feedback. The held-out checks stay private until termination in both modes.

After termination the runner scores examples, challenges and held-out checks again in fresh browsers. A pass requires Bridge to complete and every stage to pass. A false completion means Bridge finished with a broken result. A correct but unfinished result identifies a potential stopping or review problem. Assertions cover selected behavior. They cannot establish visual quality, maintainability or every possible input.

Each finished trial updates `.bridge-bench/<run>/results.json` and `report.md`. The process exits nonzero for a failed attempt. JSON includes tool counts, failures, repeated arguments, usage by role, file names and scoring details. Time excludes final grading. Some servers omit token counts, especially on interruption. Use the paired counts for comparisons, since mode totals can include unmatched attempts. For separate runs use matching cases, model, context, time limit and repeat numbers from the same checkout.

```powershell
npm.cmd run bench -- --report .bridge-bench/<single-run>/results.json --report .bridge-bench/<team-run>/results.json
```

## Isolation

The model can only edit allowlisted virtual files in a Map. There is no shell, real Git, host file tool, web tool, session persistence or automatic code export. Diagnostics and diff are harness tools. The browser runs with Chromium sandboxing enabled, intercepted requests, a sandboxed document and no external scripts or form destinations. Never disable Chromium sandboxing to get a run working. The trusted test runner writes metrics and diagnostic text. Chromium can create temporary profile files. Use a disposable VM for hostile code or stronger host isolation.

## Adding a case

Add a Scenario in cases.ts or extended.ts with a stable unique ID, concrete user request, initial virtual files, writable names and three sets of assertions. Use exercise for browser interactions or evaluate for a custom judge. Keep reference answers in controls.ts out of the model input. Add both a known failure and a passing reference to the offline controls. Run bench:check before measuring a new case. Change the case ID if custom scoring changes incompatibly, since the fixture hash does not capture external helpers.

## Modding

Run `npm.cmd run bench:mods` for the adaptive seven-case subset. The scenarios are `fabric-update`, `luanti-item`, `legacy-video`, `mod-order`, `pak-release`, `wad-release` and `cosmoteer-yard`. They check metadata, a literal Lua registration, preservation of unrelated settings and CRLF, dependency order, PAK and PWAD directories and exact member bytes. The Cosmoteer case repairs four ship grid bounds in a virtual copy and compares every byte with the original sample. Package content exists only in memory. No test launches a game or loads the generated mod. See [the modding guide](../../MODDING.md).


## Normal Mode lab

Use a local Docker Desktop Linux engine on Windows, or the default Unix socket on Linux. Build the trusted dependency image with only its Dockerfile as input. This provisioning step downloads packages. No project files, datasets or credentials are required.

```powershell
Get-Content -Raw tests/lab/Dockerfile | docker --context desktop-linux build -t bridge-lab:1 -
npm.cmd run bench:lab
npm.cmd run bench:stack
npm.cmd run bench:journeys
```

Replace the first command on Linux with `docker build -t bridge-lab:1 - < tests/lab/Dockerfile`. Keep the same image ID through paired trials. Base image and top-level framework dependencies are pinned. OS packages and transitive dependencies can change on rebuild. Check the image ID in the manifest before comparing builds.

- `bench:lab` needs no inference. It checks isolation, cancellation, output bounds, fresh state, positive and negative controls, each approved recipe and the two reference projects. Run `node --import tsx tests/lab/journeyControls.ts --capture` once to retain the reference PNGs under `.bridge-bench/screens`. Existing filenames are protected.
- `bench:stack` runs 18 focused tasks three times with Normal Mode Coder. These include pure functions for verified claims, fake prices and recorded events, isolated Chromium DOM exercises, PostgreSQL queries, Django RequestFactory views and NextRequest handlers. They measure specific contracts. Read `stack.ts` for the exact cases. `stackGrade.ts` grades observations on the controller.
- `bench:journeys` runs two larger projects three times. Use `--cases journey-releases` or `--cases journey-stock` for one. The controller keeps expected data out of the project. It injects synthetic records, a Django HTTP adapter, scoped session doubles and signed fixture events into a fresh offline container. It checks HTTP responses, query counts, rollback, pagination, a production Next build, real keyboard and pointer interactions, charts, exports, persistence and organization changes. A successful stock backend check interrupts the loop, serializes the same checkpoint fields used by the CLI, and resumes with fresh verification. Held-out screenshots go in the unique result folder. Before and after refer to changing the watchlist.
- These fixtures use PostgreSQL in container memory on a private Unix socket. The model sees only listed source files and approved virtual tools. No host shell, bind mounts, Docker socket, inherited application environment, published ports, Stripe calls, Clerk sessions, real money, external websites or persistent database are used. Synthetic authentication and billing doubles do not test vendor SDKs, hosted settings, key rotation or delivery infrastructure. A container limits side effects. It cannot establish correctness against a deliberately dishonest program.
- A controller timeout is a failed attempt even when later inspection finds a correct artifact. Keep timeouts, false completions, incorrect artifacts, infrastructure failures and visual review separate. A named tool check does not grant new permissions. Capture only synthetic inputs. Never supply live secrets, payment or customer data to these exercises.

