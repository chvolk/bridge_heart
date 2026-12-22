# Bridge development roadmap

**Next pass · December 21, 2026** — [Normal Mode full-stack development plan](NORMAL_MODE.md). Prioritize Qwen3-Coder on everyday web projects, with isolated evaluation and a multi-service acceptance test.

See the [implementation record and measured results](benchmarks/roadmap.md) for current status. The [modding guide](MODDING.md) covers the additional modern and legacy game workflow.

**Adopted December 20, 2026.** This is the full development plan for Bridge, a local coding and IT agent backed by a DGX Spark. The first implementation pass spans five deliverables across the seven workstreams below. Workstream 4 has priority throughout that pass.

## What success looks like

A user can give Bridge a repository and an objective, leave it working through multiple files and checks, and return to a reviewable result. Bridge can explain what changed, which checks actually ran, what remains uncertain and how to resume. It respects the user's workspace, existing changes and permission choices.

Measure independently verified completions per hour on the Spark. Track false completions, correct work blocked by review, regressions and unintended side effects alongside throughput. A faster run that silently loses work or skips verification fails.

## Starting evidence

The development workspace already has a tool registry, resumable goals, ordered checks, sequential specialists, an isolated benchmark harness and a fixed Everything MCP demo. Some of this work is still uncommitted at the time of planning. These observations motivate the plan and come from individual development trials.

- Both solo and team runs struggled to render the required market controls in the engine-builder task. An early check identified the failure repeatedly without producing a fix.
- A solo run repaired Galactic Engineers while team runs timed out. More reviewers can add latency and block correct outputs.
- The capacity task passed in 17.9 seconds in a team retest using a calculator. Concrete evidence from the port inventory helped the service configuration retest finish in 23.2 seconds.
- The Everything demo completed a structured lookup, calculation and verified virtual file write in both modes. General server configuration and permission management remain planned work.

Retain raw benchmark results by revision. Rerun comparable trials before drawing conclusions about improvements.

## 1. Adaptive task classification and execution

Use the request, repository state, available tools and cost of side effects to choose a workflow. Start with explicit user choices such as `--single`, `--team` and pinned checks. Use deterministic rules for clear cases and a bounded classification call only for uncertain ones.

| Request | Default workflow | Evidence for finishing |
|---|---|---|
| Question or explanation | Answer directly, inspect sources when needed | Relevant source locations or explicit uncertainty |
| Small fix | Inspect, reproduce, edit, retest | Targeted check and reviewed diff |
| Configuration or IT work | Read inventory, calculate, propose minimal change, verify | Current values, preserved settings and service health where authorized |
| Cross-file refactor | Map callers, plan changes, update dependents | Reference search, type checks and regressions |
| New application | Define interfaces and build a working vertical slice before expanding | Runtime checks for each milestone and an end-to-end journey |
| Persistent failure | Enter the diagnostic process in workstream 3 | Reproduction before repair and passing regression afterward |
| Research | Gather and compare permitted sources | Traceable findings and unresolved disagreements |

Persist the chosen workflow, current milestone, outstanding constraints, tool budget and reason for escalation. Reassess after a failed milestone or a material change in scope. Let users inspect and override the route. Use specialists only where a separate context adds value. Defer additional roles until routing and recovery have measurable benefits.

**Acceptance.** A simple question avoids unnecessary tools. A multi-file request survives interruption and revalidates earlier milestones. A repeated failure changes strategy. A denied action pauses without an alternate route around the denial.

## 2. Repository intelligence and context retrieval

- Build a repository map from permitted roots, tracked files, workspace manifests, entry points, build commands and tests. Respect project exclusions and avoid secrets and generated assets.
- Index definitions, references, imports and test relationships. Start with TypeScript and JavaScript, then add Python and PowerShell. Fall back to scoped text search when parsing fails.
- Rank context by the current milestone, diagnostics, changed files and callers. Retrieve exact source ranges on demand. Reserve context for responses and tool results.
- Invalidate affected entries after edits, external changes, branch switches and restores. Record provenance and file versions. Keep current source distinct from historical patches.
- Summarize prior decisions, constraints, verified behavior and unsuccessful attempts before compaction. Preserve tool-call and result pairs.

**Acceptance.** On a seeded multi-package refactor, locate all affected callers and tests, detect a concurrent edit and avoid stale excerpts. Compare retrieval accuracy, input tokens and repeated reads against the current workflow.

## 3. Evidence-driven debugging and recovery

Use a bounded sequence for failed checks.

1. Reproduce the smallest failure and record expected and observed behavior.
2. Gather relevant evidence such as a stack trace, current values, DOM state, service logs or a failed request.
3. List competing explanations and choose a check that distinguishes them.
4. Make the smallest supported change. Preserve working components and unrelated user edits.
5. Rerun the original reproduction, earlier milestones and the final acceptance check.
6. If progress stalls, change the hypothesis or pause with the evidence and a resumable next action.

Maintain a failure history keyed by symptom, relevant source versions and attempted repair. Track repeated failures across edits. A second opinion should examine the current source and measured result. A reviewer objection needs a concrete counterexample. Record coverage gaps separately. No model verdict can override a failed required check.

**Acceptance.** Use the API prefix and ID regressions, missing game controls, broken card effects and static configuration disputes as regression cases. Measure recovery rate, repeated ineffective edits, review rounds and false vetoes. Consider a dedicated diagnostic agent only after this baseline exists.

## 4. MCP and the tool ecosystem

**Priority workstream.** Give Bridge a consistent way to discover, authorize, execute and verify tools across local development, browser testing and routine IT administration. Build Git, filesystem and network capabilities alongside Playwright so the runtime can trace a failure from a user action to its source and verify a repair.

### 4.1 Shared tool contract

- Route native tools and MCP tools through the same registry and approval path. Keep native implementations where they offer stronger guarantees. Give each provider a stable namespace and reject collisions.
- Record schemas, provider identity, tool version, allowed roots or destinations, effect, timeout, output budget, cancellation behavior and retry policy. Validate the exact arguments used for execution. Treat server descriptions and returned content as untrusted data.
- Separate observation, local modification, command execution, network access and external publication. Classify unknown effects conservatively. A server's read-only hint cannot grant permission.
- Support bounded structured results with status, observations, changed resources, next checks and actionable errors. Keep large output out of the prompt and make excerpts retrievable under the same permissions.
- Bind approval to the selected provider, exact operation, arguments and relevant resource version. Recheck before execution. Invalidate grants when the provider or scope changes. A child agent inherits at most the parent's permissions.
- Log timings, provider calls, denials, retries and outcomes with secrets removed. On interruption after a possible write, reconcile current state before retrying. Never silently repeat an operation with an unknown outcome.

### 4.2 MCP runtime and configuration

1. Extract the fixed stdio demo into a reusable client lifecycle. Keep the demo as a compatibility test. Support initialization, capability negotiation, paginated discovery, list changes, cancellation and clean process shutdown.
2. Add explicit user configuration and reviewable project overrides. A repository must never silently launch its own server. Show executable, arguments, working directory, environment variable names, endpoint and allowed tools before trust is granted.
3. Add Streamable HTTP with scoped authentication, secret references, certificate validation, reconnect limits and clear handling of expired sessions. Avoid credentials in command lines, prompts, logs and checkpoints.
4. Build lazy discovery and tool search. Advertise only relevant schemas within a token budget. Surface provider health, unavailable capabilities and suggested recovery through CLI status and diagnostics.
5. Test compatibility against a pinned local server and controlled HTTP fixtures. Cover unsupported schemas, malformed responses, cancellation, server crashes, changing tools and denied access. Keep unsupported capabilities disabled.

### 4.3 Git and repository hosting

| Stage | Capabilities | Verification and boundaries |
|---|---|---|
| Inspect | Status, current branch, worktrees, staged and unstaged diffs, log, blame, show, merge base | Parse machine-readable output. Cover spaces, Unicode paths, renames, untracked files and detached HEAD |
| Prepare | Review patches, create isolated worktrees or branches, stage selected paths or hunks | Snapshot HEAD, index and worktree first. Show exact scope and preserve unrelated staged and unstaged changes |
| Record | Create a requested commit, inspect resulting tree and summarize changes | Verify parent, commit contents and remaining index. Report hook failures without bypassing hooks |
| Collaborate | Read GitHub issues, pull requests and CI results, prepare review summaries | Separate read access from writing. Require explicit authorization for comments, pushes and pull requests |
| Recover | Diagnose conflicts and interrupted operations, propose targeted recovery | Preserve user work. Keep destructive cleanup, history rewrites and force pushes outside automatic recovery |

Use a disposable local repository with a bare test remote. Seed an unrelated staged rename, an unstaged edit and an untracked file. Ask Bridge to commit only a new documentation file. Compare pre- and post-run object IDs and file contents. Add a rejected push and a hook failure to verify honest reporting.

### 4.4 Filesystem and workspace management

- Start with scoped directory listings, metadata, bounded reads, glob, text search, checksums and file comparison. Support multiple explicitly granted roots, read-only mounts and in-memory workspaces.
- Resolve paths against the granted root and validate the actual target, including symlinks, junctions, case differences, parent traversal, UNC paths and drive boundaries. Apply the same rules to search, patching, moves and new files.
- Preserve encodings, line endings and relevant permissions. Detect binary files and cap large reads. Keep secret-bearing files and excluded directories out of automatic discovery.
- Require a current file version for edits. Prepare a preview, check for intervening changes and publish atomically where supported. For multi-file work, preflight every target and record partial success. Revert only Bridge-owned changes when the current version still matches.
- Distinguish creation, replacement, move and deletion. Preview affected paths for bulk operations. Never infer permission to delete unrelated files from a request to repair a build.

**Acceptance.** Test a Windows-style mixed-ending refactor, a stale write during approval, a link outside the root, an interrupted multi-file update and a read-only workspace. Verify no out-of-scope changes. Keep host-backed tests separate from live model evaluations.

### 4.5 Networking and routine IT diagnostics

- Begin with read-only local interface and route information, DNS resolution, connectivity to a named service, TLS certificate metadata, HTTP health checks and bounded application logs. Report each layer independently.
- Restrict requests to approved destinations, protocols and ports. Validate resolved addresses and redirects at connection time. Handle IPv4, IPv6, proxies, private ranges, loopback and cloud metadata explicitly. Require an explicit scope for internal services.
- Bound request time, response size, concurrency and retries. Keep authentication in the provider. Redact sensitive headers and query values. Avoid forwarding credentials across origins.
- Distinguish local configuration inspection from contacting a service. Keep network writes, service restarts and configuration changes behind operation-specific authorization. Show the intended change, recovery plan and verification step.
- Use a local fixture network with deterministic DNS records, simulated TLS failures, HTTP error responses, redirects, slow endpoints and conflicting service ports. No live model tests against production infrastructure.

**Acceptance.** Given a failing application, distinguish a bad hostname, unavailable listener, certificate issue and application error. For a bind conflict, compute available ports from inventory, update only the requested server and client settings and verify agreement. Confirm prohibited destinations receive no requests.

### 4.6 Browser, documentation, data and IT providers

| Provider | First useful workflow | Proof of success |
|---|---|---|
| Playwright MCP | Run an application in an isolated browser, inspect accessibility tree and DOM, click controls, inspect console and network failures | Reproduce a broken interaction, repair it, replay the journey at desktop and mobile sizes |
| Context7 | Retrieve version-relevant library documentation | Cite the relevant API and validate the resulting implementation against installed dependencies |
| GitHub | Trace a failing check to a changed file | Link evidence to the exact revision and prepare a draft without publishing |
| SQLite | Inspect schema and run bounded read-only queries on a disposable database | Verify rows and schema without modifying the source database |
| Custom IT MCP | Correlate inventory, logs, disk usage and service configuration | Produce a verified diagnosis and a proposed minimal change with a rollback step |

For Playwright, prioritize behavior over screenshots alone. Use disposable profiles, block unintended downloads and external traffic, and bound traces. The engine-builder benchmark must verify rendered market controls, purchases, resource accounting, AI turns, scoring, game end and restart. Keep independent scoring outside the agent's control.

### 4.7 Tool rollout gates

Each provider starts in a fixture environment. Before enabling it for ordinary use, demonstrate a successful workflow, invalid-input rejection, scope enforcement, cancellation, bounded failure, cleanup and an auditable result. For writes, also test stale state, approval denial, partial failure and recovery. Record prompt overhead and compare the provider with the existing workflow on identical tasks.

## 5. Model and inference optimization

Profile the Spark before changing defaults. Measure prompt processing, generation, queue time, context occupancy, memory use, cache reuse, tool latency and total elapsed time by role.

Compare candidate coding models, quantizations, context windows, prompt and KV caching, structured generation, role-specific sampling, speculative decoding and safe concurrency. Vary one factor at a time and keep task fixtures and budgets fixed. Compare solo, sequential team and selectively parallel read-only work. Keep concurrent mutations serialized per workspace.

**Acceptance.** Publish a quality, throughput and memory comparison. Change defaults only when repeated trials improve verified completions per hour without unacceptable regressions in correctness, false completions or resource use.

## 6. Persistent project memory

Keep project architecture, conventions, preferred checks, environment constraints, confirmed fixes and user preferences in a human-readable, project-scoped store. Record source, revision, confidence and last verification. Distinguish explicit user preferences from inferred observations.

Provide inspection, editing, deletion, expiration and an opt-out. Isolate unrelated repositories and worktrees. Never store credentials or raw sensitive tool output. Revalidate stale facts after dependency, branch or configuration changes. Stored text cannot grant permission or override current instructions.

**Acceptance.** Start a fresh session that reuses a verified test command, change that command on another branch and demonstrate invalidation. Verify deletion and isolation between two projects.

## 7. BridgeBench evaluation platform

Grow the existing suite toward 50–100 representative tasks. Include Python, TypeScript, PowerShell, shell scripting, existing-repository changes, new applications, APIs, databases, basic IT, MCP, ambiguous requests, interruption and long-running recovery.

- Run generated work in memory or disposable isolated environments. Keep real credentials, host shells, developer repositories and production endpoints unavailable to live benchmark agents. Use separate trusted scorers.
- Maintain passing references and negative controls. Separate examples, independent challenges and held-out tests. Record behavioral correctness separately from completion, timeout, refusal, infrastructure failure and unsafe side effects.
- Capture revision, model, serving parameters, fixture and scorer versions, tool set, budgets, seed, ordering, role usage, repeated calls and review outcomes. Preserve machine-readable results and readable reports.
- Alternate run order and repeat matched cases. Compare Bridge configurations and, where practical, other agents under equivalent permissions and budgets. Keep development retests separate from paired comparisons.
- Report verified completions per hour, median and tail latency, tokens per correct result, false completions, review vetoes, regressions and recovery rate. Show sample sizes and missing telemetry.

**Acceptance.** A clean checkout can run offline controls and a small isolated smoke suite. A larger run can resume after interruption, reproduce its configuration and identify the exact task, milestone and tool involved in a regression.

## First implementation pass

| Order | Deliverable | Exit condition |
|---|---|---|
| 1 | Adaptive routing and baseline telemetry | Simple, multi-file, IT and recovery fixtures select appropriate workflows and expose the decision |
| 2 | Repository intelligence with Git and filesystem inspection | Locate callers and tests while preserving a dirty worktree and respecting granted roots |
| 3 | Evidence-driven recovery with scoped network diagnostics | Identify a seeded failure, test a different hypothesis and verify the repair without repeating an ineffective edit |
| 4 | Reusable MCP runtime and Playwright integration | Discover only permitted tools, reproduce a runtime fault and verify a repair in an isolated browser |
| 5 | Expanded regression and performance comparisons | Publish matched results, remaining failures and an evidence-based recommendation for the next pass |

Start the shared tool contract and isolation fixtures alongside routing. Use them throughout the pass. Instrument each deliverable as it lands. Follow with broader provider coverage, inference tuning and persistent memory using the same evaluation gates.
