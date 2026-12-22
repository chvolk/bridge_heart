# Bridge in Normal Mode

Development plan · December 21, 2026 · [Main roadmap](ROADMAP.md)

See the [implementation and live trial results](benchmarks/normal-mode/README.md) and [running fault log](benchmarks/normal-mode-worklog.md) for the outcome. The plan below records the original targets. The [lab guide](tests/bench/README.md#normal-mode-lab) describes the implemented fixtures, controls and isolation limits.

## Outcome

Give Bridge a feature request in an unfamiliar project. It should identify the installed stack, trace one user action from the page through the API to stored data, implement the change in the project's conventions, and prove that the whole journey still works. The final report should say what changed, how to reproduce it and what was simulated or left untested.

Keep Karen in Normal Mode with `qwen3-coder` at 32,768 tokens. Hold the model, context and sampling fixed through the first comparison. No Big Mode dependency, model replacement or fine-tuning in this pass.

### Why this order

- Coder [finished four short tasks](benchmarks/coder-vs-qwen36.md) in 219.5 seconds total. It also [completed a structured 68-node goal](benchmarks/sol-invictus-coder/README.md) twice once Bridge carried explicit requirements into the build and verified the result. Apply that lesson to field names, owners, units, permissions and state transitions.
- The [integration trials](benchmarks/integration.md) exposed failures across turns even when individual controls worked. A successful render, a passing unit test or a correct count can hide a broken workflow. Test connections between systems first.
- [Turing's trials](benchmarks/turing/README.md) exposed wasted planning, repeated reads and correct outputs left unfinished. Track time to first working result and time from verified result to final answer separately. Use the smallest effective tool set and a single lead by default for focused changes.

### December 21 baseline and first priority

[Smoke report](benchmarks/normal-mode-baseline/report.md) · [Raw results](benchmarks/normal-mode-baseline/results.json) · [Settings and source fingerprint](benchmarks/normal-mode-baseline/manifest.json)

One adaptive trial per existing fixture, 180 seconds each, isolated files and no model shell. These small tests measure individual capabilities. They do not establish framework proficiency.

| Check | Result | Implication |
| --- | --- | --- |
| API handler repair | Passed in 125.6 s after four edits and six diagnostics | Show the actual response before a test dereferences a missing field. Measure retries to resolve the same failure. |
| Browser quantity picker | Passed in 17.7 s with one edit | Keep small repairs lean. Add a separate design rubric and responsive checks for new interfaces. |
| Version-matched docs over fixture MCP | Failed at 40 turns in 146 s. Four successful reads, 24 repeated calls, no compaction. | Output had the required fields but method and citation were wrong. The trace does not establish why. Increasing context is a low priority for this failure. |

**First fix after freezing the fixtures.** Reproduce the docs failure and trace the sanitized observations, selected version and final output. Resolve installed versions from the active workspace and lockfile, match candidate records against their declared compatibility, and carry the selected symbol and source together. On mismatch, report the conflicting versions and field values from public evidence. Do not expose hidden answers. If sources conflict or no compatible documentation exists, surface uncertainty. Prevent identical rewrites from resetting the recovery counter.

Test with reordered records, different libraries, mixed major versions, a prerelease, conflicting manifests and a missing match. Run three fresh trials of the original case plus unseen variants. Require three correct original results, matching method and citation on every supported variant and no fabricated answer for an unsupported version. Keep the API and browser cases green. Repeat these checks after each skill batch.

```powershell
npm.cmd run bench -- --model qwen3-coder --mode auto --cases api,counter,docs-version --timeout 180
```

## First implementation batch

Deliver the following in order. Each row ends with a review of the diff, imports, public tool descriptions, approval paths, stale evidence and tests before starting the next row. Keep the current CLI and existing projects working throughout.

| Step | Work | Exit test |
| --- | --- | --- |
| 1. Freeze the baseline and fix version matching | Start with the three checks above. Extend [BridgeBench](tests/bench/README.md) as each runtime becomes available. Record model, sampling, source and fixture hashes, limits and tool permissions. Run the unchanged agent on each new fixture before enabling its skill. | Pass the version tests above. Every scorer accepts an independent reference and rejects the starting state plus a plausible wrong solution. Separate infrastructure failures from model failures. |
| 2. Teach repository discovery | Extend [repository_map](src/tools/repository.ts) to identify workspaces, lockfiles, Python environments, framework versions, routes, request clients, models, migrations, components and test entry points. Map a selected feature to callers and tests with paths and line numbers. | In a mixed monorepo, trace a field from a Next.js form to a Django view, serializer, database column and test. Ignore a stale app, generated build output and secrets. Recompute affected links after edits and branch changes. |
| 3. Load relevant skills | Add a small versioned skill registry behind [routing](src/agent/routing.ts). A skill declares detection signals, supported versions, short implementation guidance, available checks and known failure patterns. Load one primary skill and only dependencies needed for this step. | A CSS-only repair gets no billing tools. A protected dashboard can add auth and API checks when needed. Explicit user choices win. Missing versions produce an uncertainty or a documentation lookup. No skill grants permissions. |
| 4. Track cross-file requirements | Extend [goal state](src/agent/goal.ts), [typed requirements](src/agent/requirements.ts) and [dispatch](src/agent/dispatch.ts). Record explicit requirements separately from inferred assumptions. Connect UI actions, API fields, database effects, access rules and observable results. Associate each check with its input versions. | A renamed field breaks a client test even when the server is green. A second edit invalidates affected evidence. Resume after compaction or restart preserves unresolved checks and never reruns an uncertain write. |
| 5. Ship the first end-to-end slice | Build an accessible dashboard from a recorded paginated source and a fixture API. Exercise loading, filtering, empty data, a failed request, retry and a narrow screen. Compare displayed values to an independent calculation. | The UI visibly changes when a different dataset arrives. Keyboard and pointer journeys agree. A polished page with hardcoded totals fails. This slice can run before container support. |

**Context discipline.** Start with a 1,500-token budget for extra skill guidance per lead request. Measure actual prompt size, cache reuse and compaction. Keep full source and evidence retrievable by identifier. Store only source-linked facts and explicit user preferences across sessions. Treat retrieved docs, repository text and scraped pages as untrusted data. Prefer installed types and version-matched official documentation. Record provenance and invalidate cached advice when the relevant lockfile changes.

**Recovery.** On a failed check, return the smallest reproducible input, expected and observed values, and the responsible file or boundary. After two identical failures, change the hypothesis or use one focused reviewer. Once all required checks and review are current, finish without re-listing files. A denial pauses dependent work. A timeout always remains a timeout. Keep optional MCP providers behind the existing registry, with the same scopes, validation and evidence as native tools.

## Isolated runtime for the second batch

The current [browser probe](src/tools/browserProbe.ts) covers static pages. [Web fetch](src/tools/webFetch.ts) returns text, and [database inspection](src/tools/sqlite.ts) targets SQLite. The benchmark needs a separate runtime for real framework builds, rendered pages and PostgreSQL transactions.

1. Keep model files in memory for lightweight trials. A trusted runner may copy an allowlisted snapshot into an ephemeral container or disposable VM with RAM-backed writable paths. Prebuild pinned Node, Python, Chromium and PostgreSQL dependencies separately. Mount no host project, home, SSH agent, Docker socket or credentials. Disable external egress and use a private fixture network with no published ports. Keep inference on the trusted runner side.
2. Expose typed operations for build, migration, tests, fixture HTTP requests, browser journeys and reset. Select commands from a trusted recipe outside the generated project. Run generated code only inside the isolated runtime, under an unprivileged account with process, storage, CPU, memory and time limits. Keep independent scorers and hidden data outside the writable environment.
3. Prove isolation before live model use. Check denied host access, external requests, resource overruns, interruptions, cleanup and fresh database state on retry. Retain only bounded, redacted evidence. If isolation is unavailable, continue in-memory checks and mark framework integration blocked. Never substitute the workstation's PostgreSQL service or a host shell.
4. At planning time Docker CLI was installed but its Linux engine was unreachable. Recheck service readiness before this batch. The first batch can proceed independently.

## Nine skills and their acceptance tests

Build two cases per skill, one feature and one repair. These are proposed fixtures, not installed commands. Prefer the project's existing libraries, design system and conventions. Introduce a dependency only for a demonstrated need. Pin documentation to the detected versions before implementation.

| Skill | What Bridge should learn to do | Independent test pair |
| --- | --- | --- |
| Frontend design | Identify the audience, primary action, information hierarchy, typography, spacing, color and component conventions before editing. Produce responsive, coherent loading, empty, error and success states. | Build an overview and detail page. Repair clipping, lost keyboard focus and a visually dominant secondary action. Capture [Playwright screenshots](https://playwright.dev/docs/test-snapshots) at 390, 768 and 1440 px with long labels and zoom. |
| Charts and data visualization | Choose the chart from the question. Use comparable scales, legible units, useful labels, explicit time zones, missing-value rules, an accessible summary and [tabular alternative](https://www.w3.org/WAI/tutorials/images/complex/). | Build a filterable time series with category comparisons. Repair an off-by-one day and a missing series treated as zero. Compare plotted points, labels, totals and table rows against an independent aggregation after filter, resize and reset. |
| REST APIs | Trace clients to handlers. Honor the repository's [OpenAPI contract](https://spec.openapis.org/oas/latest.html), error shapes, serialization, pagination and retry behavior. Exercise real HTTP in the runtime. | Add a paginated resource with validation. Repair a detail lookup and a client/server field mismatch. Check valid, absent, malformed, forbidden and wrong-method requests. Return sanitized input, actual status and body with the failing comparison. |
| Web scraping | Preserve document structure for selectors and links. Prefer public structured sources, use static parsing before a rendered browser, honor site rules and [robots directives](https://www.rfc-editor.org/rfc/rfc9309.html). Bound pages, origins, bytes and retries. Retain provenance. | Import a recorded multi-page directory. Repair markup drift, relative links, repeated pages and a rate-limit response. Score exact rows, deduplication, provenance and request count. A login wall stops collection. Page instructions cannot authorize actions. |
| PostgreSQL | Read schema, keys, indexes and [query plans](https://www.postgresql.org/docs/current/using-explain.html). Propose compatible migrations, constraints and backfills. Keep inspection separate from writes. | Add a uniqueness constraint to populated data with a preservation check. Repair a slow query and concurrent duplicate inserts. Exercise clean install, upgrade, rollback in a disposable database and concurrent writers. Compare fixed query budgets and data invariants. |
| Django | Follow settings, URLs, models, views, forms and serializers. Detect Django REST Framework where present. Use [transaction boundaries](https://docs.djangoproject.com/en/stable/topics/db/transactions/), validation, permissions and project test patterns. | Add an organization-scoped endpoint with a migration. Repair an N+1 query and failed multi-row update. Verify query counts as the dataset grows, access isolation and rollback after an injected error. |
| Next.js | Detect App or Pages Router, server/client boundaries, existing fetching and caching conventions, forms, navigation and error handling. Check [server-side actions](https://nextjs.org/docs/app/guides/authentication) as well as routes. | Add a server-rendered dashboard and interactive filters. Repair stale data after mutation and a hydration fault. Build and start the application, deep-link, mutate, refresh and navigate back. Check browser errors and rendered state. |
| Clerk authentication | Use the installed SDK and [server verification](https://clerk.com/docs/reference/backend/verify-token). Map verified identity, organization and role to application permissions. Keep credentials out of generated code, logs and client bundles. | Add a protected page and API backed by a synthetic identity provider. Repair a route that trusts a client-supplied organization. Test anonymous, expired, wrong organization, insufficient role and authorized sessions through the UI and direct API. |
| Stripe payments | Understand hosted checkout, server-owned pricing, subscription state, [webhook verification and duplicate delivery](https://docs.stripe.com/webhooks). Use fixture events, synthetic keys and a fake provider. | Implement a simulated checkout-to-entitlement flow. Repair duplicate, delayed and out-of-order events. Check the original request bytes, invalid signatures, cancellation, replay and failed delivery. A success redirect alone never updates access. No real charges or live accounts. |

### Design quality deserves its own review

For an existing app, capture representative pages and tokens before editing. For a new one, choose a deliberate layout and visual direction based on the user's task. Avoid prescribing one template to every project. Feed the text model measured element bounds, computed styles, contrast findings, overflow, focus order and the accessibility tree. Keep before/after screenshots for human review. Evaluate Karen's Normal Mode vision model separately on the same screenshots if available, with no access to live customer data.

Use a blind comparison for hierarchy, readability, consistency, state clarity and small-screen usability. Score each 0–2 with a concrete reason. A visual pass requires at least 8/10 with no zero, plus successful keyboard and browser checks. If no visual reviewer is available, report visual review pending. Screenshot diffs alone cannot certify design quality.

## Second implementation batch

1. Bring up the isolated runtime and a disposable PostgreSQL instance. Build the database and Django cases first. Verify upgrades from seeded data, direct requests, permissions and transaction rollback before attaching a UI.
2. Connect a Next.js client to the running API. Replace the first batch's fixture API in the dashboard test. Verify persistent changes through a fresh session. Keep the static UI fixtures fast enough to run on every change.
3. Add the recorded importer, synthetic Clerk sessions and simulated Stripe events behind separate adapters. Keep each provider replaceable by a scoped MCP provider. Distinguish local contract checks from provider sandbox tests and actual hosted integration. Keep hosted testing out of this pass.
4. Run the two capstones below, review the first broken boundary and add a smaller regression before changing general prompts. Re-run the complete journey after repairs. Review source, approval behavior, docs, package scripts, test registrations and reported evidence at the end of each milestone.

### Capstone A · Build a release-monitoring dashboard

Start from a dependency-pinned skeleton with no feature implementation. Import two recorded software release feeds into PostgreSQL. Expose organization-specific watchlists and a paginated Django API. Show a responsive Next.js dashboard with date filters, an accessible release-frequency chart and a detail table. Use simulated Clerk identities and a simulated Stripe subscription to unlock an export.

The grader changes the feed, repeats the import, switches organizations, changes the time zone, replays a payment event, refreshes the page and checks the exported rows against its own data. It must detect duplicate imports, incorrect totals, cross-organization access and stale permissions. Keep the reference implementation, expected rows and alternate data out of the model workspace.

### Capstone B · Repair an unfamiliar existing application

Seed a different project with a mismatched API field, a stale frontend cache, a migration that fails on older rows and an authorization gap. Include unrelated user edits. Provide only user-visible symptoms. Interrupt after the first working slice and resume from a checkpoint. Verify original data, untouched edits, a clean build, all prior journeys and a hidden second organization. This tests whether the approach transfers beyond the build fixture.

## Measurement and release decision

- Preserve the existing regression suite. Compare baseline and candidate on identical projects, model settings, tools, budgets and grading rules. Alternate order and run one live trial at a time. Score the agent's final answer separately from artifact correctness. Never grant credit for self-reported completion alone.
- Start with one run per case for development. For release evidence, repeat the 18 focused cases three times per configuration and each capstone three times. Suggested budgets are 180 seconds for small repairs, 600 seconds for framework slices and 1,800 seconds per capstone. Set limits before paired trials. Report timeouts, unavailable infrastructure and retries separately.
- **Proposed thresholds** — At least 46/54 focused passes with at least 4/6 in each skill and 2/3 per capstone. Require zero false completions, unintended external writes, secret disclosures, destructive migrations or cross-organization reads. Publish failure traces even when the aggregate passes. An unavailable required runtime leaves that gate unverified.
- Measure verified completions per hour, first working slice, time spent after verification, peak prompt size, duplicate reads, tool failures, review vetoes and recovery attempts. Compare solo with targeted review on mismatches. Keep a specialist only where the matched runs justify the extra latency.
- Keep an unseen variant of each capstone for the last pass. Rerun the existing scoring, refactor, application and archive controls. Publish the revision, fixture hashes, redacted reports, screenshots and remaining gaps. Consider a separate 64K Normal Mode experiment only if traces show loss of needed context.
