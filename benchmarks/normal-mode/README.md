# Bridge in Normal Mode · December 21, 2026

**Release decision — hold.** The latest full suite reached 48/54, above the overall target of 46. It fell short of the 4/6 floor in two areas and produced one false completion. Targeted repairs improved those two areas and passed 21/24 in a separate retest. Stock repair passed 3/3 with restart. Building a new dashboard still failed the 2/3 requirement, with 0/3 complete in the last build series. Use human review and independent tests. No live database, payment or account was involved.

[Plan](../../NORMAL_MODE.md) · [Fault log and corrective changes](../normal-mode-worklog.md) · [Tool usage](../../README.md#normal-mode-development-support) · [Lab instructions](../../tests/bench/README.md#normal-mode-lab)

## What changed

- Bridge selects up to three [guidance modules](../../src/agent/skills.ts) from the task and observed dependencies. Explicit selections win. No new game-specific module was added. The CLI keeps approvals and project boundaries separate from guidance.
- [Project discovery](../../src/tools/project.ts) and [repository_map](../../src/tools/repository.ts) connect literal references with project roles and dependency pins. [MCP compatibility](../../src/agent/compatibility.ts) keeps a compatible symbol with its citation and reports unresolved versions. A scan is bounded and does not prove a call graph.
- [Goal state](../../src/agent/goal.ts) separates requested steps from inferred technologies. Input digests, ordered checks, checkpoints and [dispatch](../../src/agent/dispatch.ts) keep edits and verification tied together. Failed checks expose the first differing field. Reproducible failures go back to the lead before specialist review.
- [Recorded HTML extraction](../../src/tools/extract.ts), [browser measurements](../../src/tools/browserProbe.ts) and [function examples](../../src/tools/functionProbe.ts) give the model specific observations. An example written by the model is advisory. [sandbox_check](../../src/tools/framework.ts) runs fixed recipes with an approved snapshot of explicitly listed synthetic source files.

## Method and limits

Karen stayed in Normal Mode. Coder used the same 32,768-token context, server sampling for the lead and zero temperature for specialists. One live trial ran at a time. The first comparison ran original then candidate, candidate then original, original then candidate. Each used 18 tasks three times under a 180-second budget. Both saw the same frozen fixtures. Later diagnostic and scorer changes are separate development measurements. No best-of pooling.

A pass requires completion within budget plus a correct artifact on public, independent and held-out checks. A completed answer failing independent scoring is a false completion. A timeout stays a timeout even if the output is correct. Rates use agent execution time including tools and exclude post-run grading. Repeats count identical calls and can include required retests. Median times to the first public pass and from the last independent success to termination use successful trials only. A short final interval often reflects the deterministic completion receipt. Source fingerprints cover code and fixture files at launch. They are not Git commits.

**Data boundary.** All customer, identity, payment, feed and database records were invented. The runner used in-memory projects, network-restricted Chromium for small JS tests and fresh offline containers for framework runs. The model had no host shell. The lab uses a private PostgreSQL socket, temporary in-memory storage, no published ports, no host mounts and no external network. Local inference is separate. Ordinary CLI shell commands outside the benchmark still follow the host approval policy.

The focused cases test limited contracts. They do not establish vendor integration or full framework proficiency. The integration fixture supplies the HTTP adapter, synthetic role and session checks, fake checkout and signed event delivery. Coder writes or repairs selected application files, including the organization query and entitlement decision. No real account, API key, hosted service, payment, customer record or persistent database is required. No claim about hosted identity or payment behavior follows from these results.

## Frozen comparison and first corrective pass

| Series | Passed | Correct artifacts | False completions | Timeouts | Verified per agent hour | First public pass | After verification | Peak prompt | Repeats | Tool errors | Recovery hints |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 43/54 | 43 | 5 | 3 | 70.95 | 12.54 s | 3 ms | 11,899 | 92 | 42 | 9 |
| First candidate | 40/54 | 41 | 5 | 6 | 53.47 | 12.53 s | 3.5 ms | 13,398 | 125 | 57 | 14 |
| Diagnostic repairs | 43/54 | 45 | 3 | 5 | 43.57 | 22.17 s | <1 ms | 13,844 | 144 | 77 | 7 |

| Task pair | Original | First candidate | Diagnostic repairs |
| --- | ---: | ---: | ---: |
| REST | 6 | 6 | 4 |
| Recorded scraping | 6 | 4 | 6 |
| Chart transformations | 3 | 3 | 6 |
| Simulated Clerk | 6 | 6 | 6 |
| Simulated Stripe | 4 | 3 | 2 |
| PostgreSQL | 6 | 6 | 6 |
| Django | 6 | 6 | 6 |
| Next.js | 6 | 6 | 5 |
| Responsive UI | 0 | 0 | 2 |

No infrastructure failures or compactions occurred in these series. Reported cached input totals were 465,381, 653,534 and 1,069,599 respectively. More prompt context would not explain these misses. The first candidate was slower and passed fewer trials. The next pass improved the chart and layout results but extra probes were expensive. This motivated reducing the default tool list and separating guessed examples from required diagnostics.

## Integration projects

The release monitor starts with a pinned skeleton, a page wrapper and a contract. The model builds a Django service, a paginated client, a React component and CSS. The existing stock project has a broken upgrade, a tenant filter error, a mismatched field and stale data. It protects existing UI and unrelated notes. After a successful backend milestone, the runner checkpoints and restarts the stock task. It verifies the saved result against a changed dataset and another organization.

The independent controller checks data preservation, rollback, queries, HTTP, production builds, keyboard and pointer use, date filters, error recovery, chart values, export, persistence and organization isolation. The withheld data includes another time zone and a long unbroken code. Each project gets up to 1,800 seconds per trial. Screenshots marked before and after show the watchlist mutation. Failed renders can have partial evidence. A reference implementation passing the controls never earns model credit.

| Series | Release build | Stock repair | What happened |
| --- | ---: | ---: | --- |
| First journeys | 0/3 | 0/3 | A working layer did not establish a working user journey. |
| Client milestone | 0/3 | 3/3 | The interrupted stock task recovered and passed on all three runs. The release importer still stored an unowned field. |
| Import feedback | 0/3 | — | One release build reached an exact-label mismatch. Two missed the next page. Reviewer objections distracted from reproducible browser failures. |

## Reproduction

See the [lab guide](../../tests/bench/README.md#normal-mode-lab) for prerequisites. Run the controls before using inference. The image ID, exact context, sampling and source revision are in each manifest. The 16-character fixture IDs, observations, bounded failures, tool metrics, result flags and available final answers are in each results file. Historical source fingerprints identify the prior versions. A current checkout runs the current code.

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
npm.cmd run bench:check
npm.cmd run bench:lab
npm.cmd run bench:stack
npm.cmd run bench:journeys
node benchmarks/normal-mode/metrics.mjs benchmarks/normal-mode/original1/results.json benchmarks/normal-mode/original23/results.json
```

## Full suite after routing and recovery changes

[54-trial report](finalStack/report.md) · [Trace data](finalStack/results.json) · [Manifest](finalStack/manifest.json)

**48/54 passed.** REST, scraping, charts, simulated Clerk, PostgreSQL, Django and Next.js each reached 6/6. Responsive UI and simulated Stripe reached 3/6 each. No infrastructure failures. One false completion on simulated event ordering, three timeouts, two other incomplete trials. All 48 correct outputs finished. The aggregate reached the 46/54 target. The per-skill and false-completion gates failed.

The suite used 2,248.7 agent seconds for 76.84 verified completions per agent hour. The median first public pass was 13.44 seconds. The median interval after independent verification rounded to zero. Peak prompt was 11,389 tokens with 562,001 cached tokens reported across requests. There were 94 repeated calls, 54 tool errors, seven recovery hints, no specialist vetoes and no compactions. All 49 recorded final receipts named changed files and checks. None stated the simulation boundary. The independent grade caught the one incorrect receipt. Short focused prompts alone cannot establish readiness for unsupervised changes.

The final UI and exploratory probe corrections came after this run launched. In particular the old form scorer could miss a native submit input. The revised controller accepts either native control and checks that clicking the visible enabled control actually submits the search form. The original 54 scores stand.

## Corrective checks

- [Version matching](docs/report.md) passed 12/12 on the original library and three other packages. The [initial smoke](initialSmoke/report.md), [expanded smoke](postSmoke/report.md) and [repair smoke](smokeRepair/report.md) preserve unsuccessful attempts. The alternate and unknown-version tests use fixture MCP records.
- [Three more builds](finalBuild/report.md) produced 0/3 complete journeys. The first client requested only one page and the UI called an absent export. The other two reached a simulated failed request but replaced the form with a loading state. No trial compacted. The next changes added local import checks, made the public call sequence explicit and kept the first broken interaction and earlier data mismatches together.
- [Targeted patch retest](patchCheck/report.md) passed **21/24** under the same 180-second limit. It recorded zero false completions, three timeouts, zero infrastructure errors and 45.58 verified completions per agent hour. Simulated Stripe passed 5/6 and responsive UI 4/6. Two responsive layouts still failed at 768px and one simulated subscription reducer failed event ordering. API, browser counter, versioned MCP and unsupported prerelease each passed 3/3. All 21 automatic receipts named changes, checks and the synthetic boundary. The host supplies this label. It demonstrates scope reporting, not model reasoning. These 24 trials include smaller regressions outside the main suite and do not replace any of its 54 results.

### Validation without a live model

Type checking and compilation passed. The CLI suite passed 153 tests and the original benchmark suite passed 77 controls. The [offline lab](../../tests/lab/controls.ts) exercised fresh state, disabled egress, resource limits, interrupted runs and all 18 positive, initial-state and plausible-wrong controls. The [migration suite](../../tests/lab/migrations.ts) exercised upgrade, preservation, competing writers, constraints, rollback and clean install on disposable data. All five [recipes](../../tests/lab/recipes.ts) and both [reference journeys](../../tests/lab/journeyControls.ts) passed. Negative controls include stale refreshes, a wrong tenant filter, a first-page-only client, invisible submit controls and a partial dashboard with a mismatched accessible name.

### Review cost

In [two matched pairs](compare/report.md), adaptive mode ran solo and passed both. The simulated event repair finished in 53.6 seconds solo and timed out at 180 seconds with a team. The Next.js filter passed in 14.0 seconds solo and 24.8 seconds with two favorable reviews. Two pairs are weak evidence, but they do not justify requiring specialists for focused changes. Keep the single-lead default for those tasks and reserve review for broader changes or explicit requests.

## Fresh integration repeats and blind design review

[Paired project runs](lastJourney/report.md) · [Raw observations](lastJourney/results.json) · [Vision scores and reasons](vision.json)

Stock repair passed **3/3** after a checkpoint and restart, including a hidden second organization each time. All three release builds failed and withheld completion. One reached the end of the browser actions but rendered each record as its own chart point with a zero. Two had client pagination or return-shape failures. The combined six trials had no timeouts, no false completions and no compactions. Peak prompt reached 24,443 tokens. There were 133 repeated calls, 70 failed tools and ten recovery hints. The median time to a passing public check on successful trials was 236.19 seconds. A long-running agent still needs help isolating repeated failures.

The Normal Mode vision model reviewed six pre-mutation screenshots, three widths per project, in randomized project order. It saw images and a rubric, without paths, source, results or trial names. The [script](vision.mjs) selects the first passing run or the first partial candidate to reach the watchlist mutation. The two screens serve different purposes. The stock UI was supplied by the fixture and protected from editing. The release UI came from Coder. Their scores cannot establish that one model designs better than another.

| Screen | Hierarchy | Readability | Consistency | State clarity | Small screen | Total | Evidence |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Generated release monitor | 1 | 2 | 1 | 1 | 2 | 7/10 | [390](lastJourney/journey-releases-auto-1-before-390.png) · [768](lastJourney/journey-releases-auto-1-before-768.png) · [1440](lastJourney/journey-releases-auto-1-before-1440.png) · [After watch](lastJourney/journey-releases-auto-1-after-390.png) |
| Preserved stock ledger | 2 | 2 | 2 | 2 | 1 | 9/10 | [390](lastJourney/journey-stock-auto-1-before-390.png) · [768](lastJourney/journey-stock-auto-1-before-768.png) · [1440](lastJourney/journey-stock-auto-1-before-1440.png) · [After watch](lastJourney/journey-stock-auto-1-after-390.png) |

The stock screen met the 8/10 visual threshold and passed the keyboard and browser checks. The release screen failed both the visual threshold and the functional grade. In the 390px screenshot two records share March 3. The chart repeats March 3 and shows zero twice. Static images cannot verify hover behavior, actual keyboard focus order or server persistence. Treat the vision reasons as suggestions. Use the browser and database evidence for behavior.

## Final release dashboard retest

[Last three builds](chartCheck/report.md) · [Raw results](chartCheck/results.json) · [Manifest](chartCheck/manifest.json) · [390px before](chartCheck/journey-releases-auto-3-before-390.png) · [390px after](chartCheck/journey-releases-auto-3-after-390.png) · [1440px after](chartCheck/journey-releases-auto-3-after-1440.png)

All three artifacts passed the service and client examples. The first missed the loading indicator while a request was pending. The second removed the date control in the empty state. The third passed the public browser journey but failed at 320px on changed data. Its 390px screenshot shows the corrected daily counts. The counts are displayed in badges, and the chart check does not establish proportional bar lengths. This candidate was not part of the earlier blind comparison.

The series reached 0/3 verified completions. One run exhausted the verification budget and two reached the turn limit. No false completions, elapsed-time timeouts, compactions or infrastructure failures occurred. The maximum prompt was 24,992 tokens. The series recorded 127 repeated calls, 33 tool failures, three recovery hints and two reviewer vetoes. The last patch improved the missing-control, pending-state and narrow-width diagnostics. It was tested with deterministic controls. No live-model success is attributed to those changes.

## Evidence index

Each run folder contains the recorded configuration, per-trial results and a summary. Compare trials only within the same settings and source revision. The captured images contain synthetic inputs. The stock and release screenshots show browser states, not hosted applications.

| Run | Trials | Source prefix | Evidence |
| --- | ---: | --- | --- |
| initialSmoke | 2 | 2dae770e00b7 | [Report](initialSmoke/report.md) · [Results](initialSmoke/results.json) · [Manifest](initialSmoke/manifest.json) |
| docs | 12 | 41b97767cb02 | [Report](docs/report.md) · [Results](docs/results.json) · [Manifest](docs/manifest.json) |
| original1 | 18 | fbd25c93eaf8 | [Report](original1/report.md) · [Results](original1/results.json) · [Manifest](original1/manifest.json) |
| candidate12 | 36 | 682d6be6a774 | [Report](candidate12/report.md) · [Results](candidate12/results.json) · [Manifest](candidate12/manifest.json) |
| original23 | 36 | fbd25c93eaf8 | [Report](original23/report.md) · [Results](original23/results.json) · [Manifest](original23/manifest.json) |
| candidate3 | 18 | 682d6be6a774 | [Report](candidate3/report.md) · [Results](candidate3/results.json) · [Manifest](candidate3/manifest.json) |
| journeys | 6 | 058f94f2bb53 | [Report](journeys/report.md) · [Results](journeys/results.json) · [Manifest](journeys/manifest.json) |
| postSmoke | 7 | afabc7b405f3 | [Report](postSmoke/report.md) · [Results](postSmoke/results.json) · [Manifest](postSmoke/manifest.json) |
| repair1 | 6 | afabc7b405f3 | [Report](repair1/report.md) · [Results](repair1/results.json) · [Manifest](repair1/manifest.json) |
| smokeRepair | 12 | b70e0a37dac2 | [Report](smokeRepair/report.md) · [Results](smokeRepair/results.json) · [Manifest](smokeRepair/manifest.json) |
| focusedRepair | 54 | 28117849dd1d | [Report](focusedRepair/report.md) · [Results](focusedRepair/results.json) · [Manifest](focusedRepair/manifest.json) |
| repair2 | 3 | 0146a5fa288b | [Report](repair2/report.md) · [Results](repair2/results.json) · [Manifest](repair2/manifest.json) |
| finalStack | 54 | 6052362cfb08 | [Report](finalStack/report.md) · [Results](finalStack/results.json) · [Manifest](finalStack/manifest.json) |
| finalBuild | 3 | f003ab7746b1 | [Report](finalBuild/report.md) · [Results](finalBuild/results.json) · [Manifest](finalBuild/manifest.json) |
| patchCheck | 24 | 63760ad15888 | [Report](patchCheck/report.md) · [Results](patchCheck/results.json) · [Manifest](patchCheck/manifest.json) |
| compare | 4 | 8f3fd5274b7b | [Report](compare/report.md) · [Results](compare/results.json) · [Manifest](compare/manifest.json) |
| lastJourney | 6 | 8f3fd5274b7b | [Report](lastJourney/report.md) · [Results](lastJourney/results.json) · [Manifest](lastJourney/manifest.json) |
| chartCheck | 3 | 140d19829a18 | [Report](chartCheck/report.md) · [Results](chartCheck/results.json) · [Manifest](chartCheck/manifest.json) |
