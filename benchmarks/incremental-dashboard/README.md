# Building a release dashboard from scratch

Bridge completed the full benchmark on attempt 16 in 3 minutes 36 seconds. A fresh run on the same source revision and request settings failed at save and refresh. That is one pass in two trials of this configuration. Across all 17 development trials, four workspaces passed all final stages, one of those also reached completion, and one different run reported completion incorrectly.

Bridge's goal was to implement four missing files from the project's contract. It had to supply the Django service, browser HTTP adapter, Next.js component and responsive styles. The benchmark supplies the integration harness, database models, API routes and synthetic sessions. This tests construction inside a specified application boundary. Bootstrapping an entire repository, provisioning accounts and deployment are outside its scope.

[Measurements](results.json) · [Previous three attempts](../normal-dual/README.md) · [Benchmark instructions](../../tests/bench/README.md)

## What counted

Each run started without the four target files. No generated code carried over. Model writes stayed in a virtual workspace. The grader built and ran code in isolated containers with synthetic data. The service used Django and PostgreSQL. Chromium exercised filtering and keyboard reset, chart and table values, a saved change, error recovery, export, organization isolation and layout across viewport widths. Billing and identity used fixtures.

Bridge had 40 lead turns and 840 seconds per run. Final scoring ran separately. A pass required completion plus success on all three final stages. The test inputs, assertions and grader stayed fixed throughout this series. The agent evolved between attempts. No seed was specified. Attempts 1–15 used the server's default lead sampling. Starting with attempt 16 the lead sent temperature zero. The trials retained temperature zero for specialists. No server settings changed. These are development trials, not an estimate of the current version's pass probability.

| Attempt | Agent seconds | Outcome |
| --- | ---: | --- |
| 1 | 401.3 | Failed at the service boundary. Authorization denied an expected success. |
| 2 | 552.5 | All final data checks passed. The reviewer repeatedly asked for a field outside the import contract. Bridge withheld completion. The screenshots also showed poorly visible chart marks. |
| 3 | 752.3 | Reached the browser, then regressed the data client while repairing the interface. Exhausted 40 turns. |
| 4 | 712.2 | Passed the examples. Stalled on an exact loading label after fixing the link and date label. |
| 5 | 840.0 | Passed the first browser challenge. Revisions after review regressed keyboard reset. Timed out. |
| 6 | 765.8 | **False completion.** A successful browser run and review were followed by stale results on fresh keyboard resets in final scoring. |
| 7 | 242.9 | Failed at the client boundary. A nested traceback hid the useful error when clipped. |
| 8 | 732.9 | All three final stages passed. The reviewer disputed the import keys and chart measure. Bridge exhausted its turn budget. |
| 9 | 669.7 | Two identical empty messages triggered a strict browser locator failure. Bridge paused after five attempts. |
| 10 | 619.9 | The form disabled its submit button during a draft change. Repeated reads stopped the run. |
| 11 | 744.9 | Passed the last six browser checks and all final stages. The reviewer rejected the correct omission of an extra import field. |
| 12 | 840.1 | A new view tried to use a module export on the global window. Later edits failed keyboard reset. Timed out. |
| 13 | 747.6 | A save followed by a refresh failed. Repeated browser attempts exhausted verification. |
| 14 | 662.2 | Saving and refresh worked after a repair. Export never produced the expected response. |
| 15 | 789.4 | Client result handling failed at the view boundary. Later changes reached keyboard reset but exhausted verification. |
| 16 | 215.6 | **Passed.** Bridge wrote four files, repaired one, passed the independent browser journey on the first try and completed after a second review resolved an objection. |
| 17 | 517.4 | **Failed on repeat.** The UI did not show the saved change after refresh. Bridge stopped after five failures and withheld completion. |

## Changes and limitations

Bridge now uses file-named milestones to isolate a failing boundary. It carries forward declarations from edited modules and excerpts from the explicit contract. It can focus a repair on one changed view and retain exact label and role evidence from the browser. A failed browser interaction in the adaptive virtual team workflow requires consecutive successful independent checks before review. The command approval path and original scoring criteria are unchanged.

For attempt 16, the first reviewer again disputed an excluded field and pagination. The tester passed. A second reviewer checked the objection against the source, contract and test results and passed. The lead used 11 turns, with a peak prompt of 9,808 tokens. This provides evidence for a workable configuration. Attributing the difference to temperature alone would require more paired runs.

## Visual findings

[Desktop capture](desktop.png) and [phone capture](phone.png) show the held-out data after saving in attempt 16. The chart displays the right counts, and the long unbroken code wraps. Some date labels on shorter bars are obscured. The browser grader checks counts, order and page width, so this defect can coexist with a passing score. A useful next check would compare label bounds with their clipping ancestors and verify label visibility independently of the bars.

## Reproduction

With the configured Normal Mode endpoint and offline lab images available, run from the repository root in PowerShell.

```powershell
$env:BH_KAREN_LOCK="1"
$env:BH_PARALLEL_REVIEWS="1"
$env:BH_CACHE_LAYOUT="stable"
$env:BH_TEMPERATURE="0"
npm.cmd run bench -- --model qwen3-coder --mode auto --cases journey-releases --timeout 840
```

The report retains measurements and synthetic screenshots. The benchmark discards the generated source when the virtual workspace closes.

## Next experiment

Isolate save and refresh with a fixed service and variable browser latency. Capture the action, mutation response, next list request, filter and rendered row count on one timeline. Distinguish an absent write from a request race or a stale render. Then rerun the full build across several fresh workspaces. Keep the current completion and held-out scoring requirements.
