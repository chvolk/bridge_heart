# Bridge

Bridge runs a terminal coding agent against an OpenAI-compatible model server. The PowerShell `bridge` function launches `src/index.ts` with tsx in the caller's working directory. Use Node 22.17 or newer and run `npm ci` after checkout.

```powershell
bridge
bridge --sessions
bridge --continue
bridge --resume <session-id>
bridge --no-save -p "Explain the module boundaries"
```

In interactive chat, type in the light grey bar and press Enter to send. Your messages stay in the terminal’s scrollback alongside replies and tool results. Use Up and Down to recall earlier input. You can keep typing while Bridge works. Follow-ups sent during a reply queue in order and appear in the transcript when their turn starts. Esc interrupts the current turn and clears queued follow-ups. Set `NO_COLOR=1` for a plain prompt.

Use `/status` for the active plan, changed paths and checks. Use `/clear` to start a separate conversation and forget session approval grants. It leaves existing checkpoints intact. A restored session waits for input. Type `continue` or give further instructions. To resume without a terminal, use `bridge --continue -p "Continue the unfinished task"`.

The [roadmap](ROADMAP.md) and [evaluation record](benchmarks/roadmap.md) describe implementation status and measured limitations.

## Choosing a Karen model

| Command | Server | Context budget |
| --- | --- | --- |
| `bridge` or `bridge --model qwen3-coder` | `http://spark.home:11510/v1` | 32,768 |
| `bridge --model qwen3.6` | `http://spark.home:11434/v1` | 16,384 when the shared server omits context metadata |
| `bridge --model turing` | `http://spark.home:11500/v1` | 65,536 by default or 131,072 when reported by the server |

Use `bridge --model turing --check-model` to check the advertised ID and context without sending a prompt. Select Turing through Karen's Big Mode controls first. Bridge never changes modes. It checks for the specific `turing` ID or alias before each inference because other brains share this port. If Karen switches models during a task, reselect Turing, then run `bridge --model turing --continue` in the original directory. Type `/goal resume` for a paused goal.

The CLI selection takes precedence over `BH_MODEL`. The full `qwen3.6:35b-a3b-q8_0` ID also works. A configured `BH_BASE_URL` or `OLLAMA_BASE_URL` overrides the table for all models. For a custom endpoint without a model selection, Bridge chooses the first advertised model. Use `BH_CONTEXT` to lower the budget. Enlarging a Karen profile beyond its advertised or fallback budget requires changing the server configuration.

Turing's lead uses the server's sampling defaults unless overridden. Bridge counts streamed reasoning toward future prompt size and returns it to Turing during the live session. That field stays out of terminal output, summaries and checkpoints. Restarting restores the visible conversation and tool history. Short summary, specialist and acceptance requests ask Turing to disable thinking to fit their output limits.

For tool-heavy sessions on Turing, set `$env:BH_TURING_THINKING = 'off'` in PowerShell before starting `bridge --model turing`. This asks the server to disable thinking for the lead on each request. Restore server defaults with `Remove-Item Env:BH_TURING_THINKING` or set the value to `default`. Other models ignore this setting. BridgeBench records the override and reports the two modes separately.

### Repeating the model comparison

See the [Turing benchmark and verified Sol Invictus export](benchmarks/turing/README.md) for measured results, the exact goal, independent checks and tested settings.

From the Bridge repository in PowerShell, run each benchmark while its model is available. The printer task uses in-memory files and fixed checks. The runner writes its own reports under `.bridge-bench`. To compare runs, supply multiple `--report <results.json>` arguments to `npm.cmd run bench --`. Reports separate models and context budgets.

```powershell
npm.cmd run bench -- --model qwen3-coder --mode single --cases printer --timeout 300
npm.cmd run bench -- --model qwen3.6 --mode single --cases printer --timeout 300
npm.cmd run bench -- --model turing --mode single --cases printer --timeout 300
```

The inference-only context probe requires llama.cpp's `/tokenize` endpoint. It sizes synthetic source text to the requested token count, places three markers at different depths and scores exact retrieval in order. It reports varied and repeated input separately. Use `--pattern repeated` to run only the stress case. The server's chat template adds a small number of tokens. The last command requires Turing loaded with 131,072 tokens.

```powershell
npm.cmd run bench:context -- --model qwen3-coder --tokens 28672
npm.cmd run bench:context -- --model turing --tokens 28672
npm.cmd run bench:context -- --model turing --tokens 61440
npm.cmd run bench:context -- --model turing --tokens 126976
```

## Checking detailed goals

For exact lists, state how items are grouped. For example, `/goal Repair layout.json with exactly 3 named buttons across screens: Home (Start, Help), Settings (Save).` Bridge can compare named array entries and their parents with the request when a goal identifies a single JSON file. These checks apply to matching top-level arrays and named child arrays in the final tracked file. Partial lists, ambiguous wording and unrelated file formats still need behavioral tests. Use `--check` for a project-specific test.

Tools that expose structured observations can compare a proposed artifact with explicit requirements before approval. For tools with a declared grouped input, Bridge can fill a fully enumerated child list directly from the goal. It validates the expanded arguments and shows the full proposal for approval. The verifier checks the resulting digest, counts and relationships. An identical retry for the current target reuses the existing output. See the [scenario benchmark](benchmarks/sol-invictus-coder/README.md) for a measured example.

## Approval shortcuts

At an interactive approval prompt with an empty draft, press **Y** to approve once, **N** to deny or **A** to remember the displayed scope for this session. Each takes effect immediately. Press **F** to type feedback instead, then press Enter. Finish an existing draft or use Ctrl+U to clear it before choosing. Use `/permissions` to see the grants and `/permissions clear` to revoke them without losing the conversation. Grants expire on `/clear` or exit.

| When you press A | What it covers |
| --- | --- |
| Basic directory listing | Supported nonrecursive listings in the project, including PowerShell `ls`, `dir`, `gci` and `Get-ChildItem` with simple relative paths and filters. The native listing also accepts one trailing `Select-Object -First N`, `Select-Object Name` or `Select-Object Name, Length`. Bridge lists up to 200 entries directly and excludes links and sensitive names. |
| Text edit | Subsequent native single-file edits to that one path, including changed patches. Existing file version checks still apply. |
| Built-in scenario inspection | Native Sins II package checks within the project. |
| HTTPS page read | Eligible `web_fetch` requests to the displayed origin on the standard port, without query strings, fragments or credentials. |
| Other requests | The exact tool, arguments, working directory and preview. This includes arbitrary shell commands, pipelines, multi-file writes, package exports and MCP calls. |

## Team mode

The CLI routes goals by objective. Application builds and refactors normally use specialists. Smaller fixes and operational tasks start with the lead. Use `bridge --single` or `bridge --team` to override the choice. Ordinary prompts stay single-agent. Programmatic callers can set `adaptive: true`. A resumed goal retains its previous team choice unless overridden. Use `/status` to inspect the workflow, recent tool results, elapsed time and reported usage. The turn budget restarts on resume.

Explorer reads a bounded snapshot of relevant project files. Planner translates findings into steps and acceptance criteria. The lead owns all edits. Reviewer examines current sources, using diff headers to locate edits in large files. Tester evaluates a fresh check alongside the earlier diagnostics without the edit history. Each specialist uses a new context on the same model and has no shell or editing tools. Use `/goal status` to see the latest reports.

On Karen's Normal Mode Coder endpoint, Bridge can run reviewer and tester concurrently after a successful independent check. It does this only when two idle slots report enough context. An occupied slot or unavailable telemetry keeps the reviews sequential. Set `BH_PARALLEL_REVIEWS=0` to disable concurrent reviews. Exploration, planning, edits, commands and follow-up checks retain their original order.

The [Normal Mode evaluation](benchmarks/normal-dual/README.md) separates simultaneous workloads from parallel review within one goal. For a small fix with a known target, ending the goal with a constraint such as `Edit only src/format.ts.` lets the lead skip a separate todo list. An explicit request for a plan or milestones takes precedence. File permissions, approvals, review and required checks still apply.

For desktops configured with the trusted `bridge-karen` SSH alias, set `$env:BH_KAREN_LOCK="1"` before launching Bridge to hold a [shared task lock](ops/karen/README.md) during Coder work. This requires the matching HomeNet guard to block mode switches. An idle prompt holds no lock. A lost lock stops new work. Resume an interrupted goal with `bridge --continue` and `/goal resume` after Normal Mode returns.

In normal CLI use, the tester replays the most recent successful diagnostic through the usual approval path. Choose repeatable checks without destructive side effects. A replay can expose inconsistent behavior but shares the original test's blind spots. A host can supply a different test through `LoopOptions.verify`. Failed checks or specialist objections require repair, with up to three review rounds before pausing.

For a pinned goal, Bridge can finish as soon as tracked changes have been checked, reviewed and accepted by both specialists. Coverage suggestions are advisory for pinned goals and appear in the verification summary. Concrete defects and failed tests still block completion. Open-ended goals keep the stricter evidence review.

If the same diagnostic fails after different edits, Bridge tracks the failure across attempts and asks for a different hypothesis. Repeated edit failures are tracked per file. Team mode can ask the planner once per run for a fresh diagnosis. Five matching failures pause the goal. Successful verification resets diagnostic counts. Existing limits on repeated calls and consecutive tool errors still apply.

To reduce context use, goals retain the newest copy of identical tool output of 512 characters or more. Older copies become short references. Under context pressure, Bridge can shorten older large tool results before requesting an inference summary. Web reads return 6,000 characters per page with a continuation offset. All tool calls still execute, including diagnostics and approval checks.

## Comparing single and team runs

Run `npm.cmd run bench:check` for offline controls, then `npm.cmd run bench -- --mode both --cases inventory,counter --timeout 300` for a live comparison with in-memory files and sandboxed Chromium. See the [benchmark guide](tests/bench/README.md) for the 62 scenarios, scoring and isolation limits. The [first Spark comparison](benchmarks/spark-report.md) includes failure details and a separate counter retest. Use `npm.cmd run bench:apps` for the six-run application preset. See [application results and recovery retests](benchmarks/applications.md).

## Milestone execution

See the [full-stack dashboard benchmark](benchmarks/incremental-dashboard/README.md) for a complete run, reproducible settings, browser captures and failure analysis.

For application builds, start a step label with the relative path of the module it exercises. Use commands and paths appropriate to your project. For example, a project with API, adapter and browser test scripts could use this goal.

```text
/goal --step "npm run test:api" "src/api.ts validate requests" --step "npm run test:client" "src/client.ts consume the API" --check "npm run test:browser" Build the activity dashboard from scratch. Read docs/spec.md first.
```

Bridge uses these steps as the working plan and prompts for a check after a complete module write. File names guide scheduling and do not grant write access. An explicit request for a separate checklist takes precedence. The lead can carry a bounded copy of the named document across steps. Reviewers receive an independently scoped copy when permitted. Bridge also summarizes direct exported function signatures and simple return shapes in edited JS and TS modules. These hints are advisory. The tests decide whether the interfaces work together.

For browser failures after the named steps pass, Bridge looks for a single edited view. If its JSX or TSX source fits within 8,500 characters and matches the tracked version, Bridge can put a redacted copy alongside the failure and suggest a targeted edit. A brief that specifies exact labels also supplies a checklist of likely control names. Check these suggestions against the actual brief, especially for translated labels or multi-component views.

For static HTML projects, use `browser_probe` with `watch` selectors for the actual chart marks. Alongside the text timeline, `watchedLayout` reports the final match count and dimensions, visible box and fill of up to six elements per selector. Check screenshots for overlap, clipping and visual contrast. Geometry alone cannot establish that the chart is legible.

For multi-part goals, Bridge asks for ordered, testable deliverables. The lead gets a next action based on the current plan, diagnostic evidence, failed milestones and review status. To enforce a sequence of real checks, supply up to eight quoted command and label pairs before the final check.

```text
/goal --step "npm run typecheck" "Check types" --step "npm test" "Verify agent behavior" --check "npm run build" Fix the CLI regression
/goal status
```

Each diagnostics attempt runs the prerequisites in order at the project root and stops at the first failure. Successful steps never substitute for the final check. An edit, approved command or resume invalidates previous results. The next run rechecks earlier steps and identifies regressions. Step state and the last bounded output are saved with the goal. A conflicting reviewer finding gets a second evaluation against the current source after the milestones and independent verification pass.

The normal CLI runs each command through the existing approval policy. Choose repeatable checks. The IT benchmark uses only simulated files and fixed in-memory probes. Run `npm.cmd run bench:it` for six attempts across three IT tasks. The built-in calculate tool supports labeled arithmetic and percentage batches without running expressions. See the [execution results](benchmarks/execution.md).

## Goals

Start a goal inside Bridge. A quoted check pins the exact diagnostics command you want to pass at the project root.

```text
/goal --check "npm run test:cards" Make Galactic Engineers playable through all ten rounds and fix every card effect.
/goal status
/goal resume
/goal cancel
```

For an open-ended task use `/goal <objective>`. After diagnostics, a separate request to the same model reviews the observed command output against the objective. That judgment can be wrong. Use a pinned check when you have a test suite. A successful exit is only as strong as that suite. The normal CLI runs approved commands on your machine. The dedicated Spark test below isolates all model changes in memory.

Bridge holds back final claims until the goal passes. Edits invalidate checks. After an interrupted run, restore the session with `bridge --continue` and use `/goal resume` to recheck. Once a pinned check and review pass and all tracked work is complete, repeated tool results can end the goal with a verification summary. Otherwise four identical tool calls with identical results and no intervening file edit pause the goal. Denials, repeated errors, exhausted turn budgets and unresolved checks also pause it. Cancellation ends the goal without undoing edits.

### Card game checks

Install the browser once with `npx playwright-core install chromium --only-shell`. The tests require Chromium's OS sandbox and will fail if it cannot start.

- `npm run test:cards` runs the browser checks on [the playable project](examples/galactic-engineers/play/index.html). Pass a project directory as an argument to test a different build with the same interface. The tests play a ten-round match, verify AI handoff, scoring and restart, and exercise hand costs, deck cycling, market refills and all 11 effects. The rules in `tests/duel-check.js` are specific to Galactic Engineers. Update them intentionally if the rules change.
- `npm run test:goal` starts a live Spark repair trial. It copies the playable project to memory, breaks round progression and two cards, then asks Bridge to repair it using the browser results. The model has no host file tools or shell. Sandboxed Chromium loads only the three virtual files through request interception. There is no automatic export. This checks repairs on an existing game.
- `npm run test:game` retains the freeform generation benchmark. It checks syntax and references only. A generated game with a different interface needs its own behavioral checks.

## Operation

- Set `BH_BASE_URL` to an API base ending in `/v1`. `BH_MODEL`, `BH_CONTEXT` and `BH_API_KEY` override discovery or authentication. Use a trusted server. Requests may contain source files, project instructions, command output and conversation summaries.
- Bridge asks before shell commands, diagnostics and file changes. Read the full approval preview. `--yolo`, `BH_AUTO_APPROVE=1`, and interactive `/yolo` bypass approval. **Normal CLI tools run with your account's permissions.** The shell, Git hooks and trusted MCP processes can reach outside the project. Native file tools apply narrower path rules. The virtual test runner is separate.
- Print mode refuses commands and changes unless auto-approval is enabled. It emits a completed answer to stdout and progress or errors to stderr. Check the exit code. Interrupted, exhausted, unverified and truncated runs fail.
- Bridge saves plaintext checkpoints under `~/.bridge/sessions/<directory-hash>/` by default, including print runs. These may contain sensitive prompts, paths, file excerpts, diffs, and tool arguments or output. Use `--no-save` for private work. Checkpoints are scoped to the launch directory. Avoid resuming the same ID in two processes at once.
- Checkpoints contain the current compacted conversation, original task, plan, file versions and verification state. They omit approval grants and client credentials. A crash between starting a call and saving its result leaves an unknown outcome. Inspect that operation before continuing. Resume does not automatically replay calls or roll back files.

## Coding workflow

The agent can use `todo_write` for a plan. File tools require a prior read of existing UTF-8 files and check their fingerprints again before publication. `multi_edit` applies ordered exact replacements to **one file**. `apply_patch` accepts a single unified diff for an explicit destination. New files use exclusive publication. Replacements use a temporary sibling and rename. Multiple files do not share a transaction. A concurrent writer can still race the last comparison and rename. Links and binary files are rejected.

After tracked edits, `diagnostics` runs an approved check and `git_diff` provides recorded patches and Git output when available. Later edits invalidate both. Task completion checks for unfinished plan items, failed edits and missing verification. This cannot establish that a selected test covers the requirements, detect arbitrary writes made by shell commands, or prove that the model understood a diff. Review the actual changes before committing.

The agent budgets tool batches together, retires complete call/result groups, and requests a rolling summary with a local transcript digest as fallback. Each user turn allows up to 100 model iterations (16 for simple questions), with bounded retries for incomplete replies and completion checks.

## Tests

```powershell
npm run typecheck
npm test
npm run build
npm run test:spark
```

Install the browser for local integration tests with `npx.cmd playwright-core install chromium --only-shell`. The first three commands need no model server. Deterministic tests use mocked responses, temporary fixtures and fixed shell commands. The CLI integration test connects to a local mock HTTP server.

The `test:spark` command sends prompts to the configured model. It supplies synthetic files in a JavaScript Map and an explicit tool allowlist. Model-selected paths remain Map keys. It exposes no host shell, real Git, web fetch, persistence or disk-backed workspace. Diagnostics compare exact expected strings. Generated code is never executed. These checks cover a two-file repair followed by a five-file rename in the same session. They do not measure live compilation or arbitrary project correctness.

## MCP evaluation

The opt-in demo uses the official Everything reference server 1.0.0 over stdio with the TypeScript SDK 1.32.3. Both packages are pinned. The reference server is a development dependency. Run `npm ci` with development dependencies installed. This demo starts a local Node process and uses simulated city records. It does not query a live weather service.

~~~powershell
bridge --mcp-demo -p "Fetch the simulated Chicago and Los Angeles records and use the sum tool to add their temperatures."
npm.cmd run test:mcp
~~~

The standalone print demo discovers tools and exposes only echo, get-sum and get-structured-content. It disables session saving, resume and goal mode. The model has no shell, file or environment tools. The trusted server runs as a normal subprocess, without an OS container. This demo is separate from the configurable providers below.

The offline integration test in `npm test` starts the reference server and tests tool discovery, restricted access, invalid arguments, text and structured results, and cancellation. The live `test:mcp` evaluation separately combines those MCP tools with a virtual report file and synthetic verification tools in single and team goal modes. It requires both records and their sum through MCP and checks the exact JSON in memory.

## Extending tools

Register a tool with its JSON Schema, approval requirement and handler. The registry validates the same schemas it advertises. A prepared operation can supply a preview and a bound execution callback. The agent accepts an explicit tool list, workspace and client for isolated runs. The MCP demo uses this boundary. Specialists use a separate structured response channel.

## Testing connected behavior

For classic JavaScript browser projects, Bridge can test a pure state transition in `state_probe` before wiring up the controls. The tool feeds each returned object into the next action in isolated Chromium, checks optional partial expectations, and reports the first mismatch. It does not satisfy an independent test requirement. Use `browser_probe` to compare the same journey through the real buttons and finish with the project checks.

```json
{"file":"app.js","fn":"next","initial":{"stock":4,"queued":0,"ready":0},"actions":["queue","tick","ship"],"expected":[{"stock":2,"queued":1},{"ready":1},{"ready":0}]}
```

`npm.cmd run test:hosted` exercises the public Microsoft Learn MCP server and public GitHub Actions with fixed inputs and no private credentials. The approved `github_ci` tool can list completed runs for a public repository or return jobs and failed steps for a specified run and commit. It never posts, downloads logs, or reads a GitHub token.

`npm.cmd run bench:inference` compares two prompt layouts on the configured server with synthetic source lookups and no tools. Set `$env:BH_CACHE_LAYOUT="stable"` for an experimental layout that moves workspace status to a transient final message. Leave it unset for the original layout. `npm.cmd run bench:gpu -- 10` samples NVIDIA devices on the machine running the command. To monitor a remote inference GPU, run the sampler there. See [measurement details and current limitations](benchmarks/integration.md).

## Game modding

Use `bridge --inspect-mod mod.conf --inspect-mod init.lua` from a Luanti project for an offline check. See the [modding guide](MODDING.md) for loader checks, Lua syntax, INI changes, archive comparison and release packaging. `npm.cmd run bench:mods` runs nine isolated tasks on the configured model, including recovery and creation of Sins II maps. Use `bridge --inspect-mod mymap.scenario` for offline map checks.

## Working with repositories

- `repository_map` lists manifests, package script names, definitions, imports, tests and literal references. It reads current files on each call. The first 300 ranked sources are scanned. For large workspaces narrow the path and use `grep` and `file_read` for exact locations. This is lexical search and can miss aliases and indirect calls.
- `glob`, `grep`, and project discovery honor ignore files during traversal. Use `.bridgeignore` for project exclusions. An ignore rule only affects discovery. Explicit reads still work for ordinary ignored files. Common sensitive names, links and parent traversal outside permitted roots are rejected. `BH_READ_ROOTS` adds absolute read-only roots separated by the platform path delimiter. Keep the working directory at the project root.
- `file_info` compares text fingerprints and line endings. `batch_edit` applies a shared replacement to previously read files. It preflights every path, checks versions again on publication and reports partial changes. Review those changes before continuing. It never rolls back another writer's work.
- `git_inspect` covers status, log, staged and unstaged changes, unmerged index stages (`conflicts`), worktrees, blame, revision summary and merge base. `git_branch` creates a local branch without switching. `git_record` can stage or commit named files in an existing repository with HEAD. Stage new files first. Unresolved index conflicts block both operations. Mixed staging, deletions, arbitrary hunks, conflict resolution, pushes and history rewrites are outside this tool. Review the preview and use a trusted repository. Hooks and Git filters execute with your account's permissions.
- `sqlite_inspect` lists tables or samples a named table from a temporary read-only copy of a closed database. It refuses databases with active sidecars and caps input at 8 MB. Use disposable, nonsensitive databases. Column-name filtering cannot guarantee confidential data is absent.
- `browser_probe` runs static HTML, JS and CSS snapshots through a local Playwright MCP adapter in a fresh sandboxed Chromium profile. Supply index.html, external scripts and CSS, viewport width and optional CSS selectors or exact button labels. It reports visible state, button labels, console errors and failed requests. Set `watch` to CSS selectors to record text before and after each click. The corresponding `changes` array gives integer differences in selector order, with null for missing or non-integer values. External traffic, inline scripts, persistent storage and downloads are blocked. This tests static apps, not development servers.

## Service diagnostics

Approve a specific operation after reviewing its destination. `network_info` can inspect interfaces, resolve one named HTTP(S) endpoint or validate a named HTTPS certificate. `service_health` uses HEAD. Some applications reject HEAD even when GET works. `web_fetch` reads bounded text responses. The client pins a validated DNS result, does not follow redirects and uses a direct connection. Internal destinations and nonstandard ports require exact origins, for example `$env:BH_NETWORK_ORIGINS = "http://127.0.0.1:8080"`. Link-local metadata remains blocked. This setting adds exceptions and public web destinations on standard ports remain available with approval. Never put credentials in URLs.

## Configurable MCP providers

Save a user-managed JSON object in `~/.bridge/providers.json`. Replace example paths and endpoints with trusted values. Store secrets in environment variables. Arguments and provider URLs are visible to the user and must be free of secrets.

```json
{
  "docs": {
    "transport": "http",
    "url": "https://docs.example.invalid/mcp",
    "tokenEnv": "DOCS_ACCESS_TOKEN",
    "allow": ["lookup"]
  },
  "inventory": {
    "transport": "stdio",
    "command": "C:/Tools/node.exe",
    "cwd": "C:/Tools/inventory",
    "args": ["C:/Tools/inventory/server.js"],
    "env": [],
    "allow": ["read_inventory"]
  }
}
```

1. Inspect with `bridge --mcp-list`. This does not start servers.
2. Use `bridge --mcp-check inventory` to start that trusted provider, inspect its catalog and disconnect. The command prints the first search page. Use only trusted servers. A stdio provider is a local program with normal OS permissions.
3. Start `bridge --mcp inventory,docs` to allow lazy discovery for the current run. Search and call tools are namespaced by provider. Invocation validates the arguments, requests approval, and checks the schema again. Unknown outcomes pause for reconciliation. Auto-approval also covers provider calls. Review exact requests carefully, especially when the server can publish data.
4. Optionally create `bridge.providers.json` in the project with a subset such as `{"inventory":["read_inventory"]}`. Pass `--mcp-policy` with the commands above. Unlisted providers are removed. Project files cannot add permissions, executables or endpoints.

Only tool discovery and invocation are supported. Prompts, remote resources, elicitation and server-driven execution are outside the integration. Start with a short read-only allowlist and inspect provider results before relying on them.

## Project notes and inference settings

```powershell
bridge --remember check "Run npm test after npm run typecheck"
bridge --memories
bridge --memory
bridge --forget check
```

These notes are explicit user confirmations. Reusing a key replaces the note. `--memory` includes up to ten current notes when a turn starts. The default is off. Notes live separately from sessions under `~/.bridge/memory` and expire after 30 days. Changing revision, branch or common root manifests invalidates them. Confirm again after reviewing the new environment. Use `--forget` to remove stale or expired notes. The notes never authorize tools. Sensitive text filters are best effort. Keep secrets out of notes and prompts.

Optional `BH_TEMPERATURE` and `BH_SPECIALIST_TEMPERATURE` accept 0 through 2. Defaults use the server setting for the lead and 0 for specialists. Change one setting at a time and compare matched workloads with [BridgeBench](tests/bench/README.md). See the [implementation and evaluation record](benchmarks/roadmap.md) for observed results and remaining limits.

For `qwen3-coder` only, set `$env:BH_CODER_PROFILE="baseline"` or `$env:BH_CODER_PROFILE="qwen"` before starting Bridge to pin all five sampling fields through lead retries and repairs. Leave `BH_TEMPERATURE` unset when using a profile. Use `Remove-Item Env:BH_CODER_PROFILE` to return to the server defaults. The profile applies to requests from this process. See the [paired Coder experiment](benchmarks/coder-sampling/README.md) for the values and results.


## Normal Mode development support

Use [the offline frontend harness](tests/preview/README.md) to evaluate Bridge on a local npm workspace with a trusted fixture profile. The agent chooses a Vite workspace and page from the real project, then two fresh containers check desktop and mobile rendering with synthetic data. Only the controller launches programs. The model cannot edit the checkout. See the [Coder capacity trials](benchmarks/coder-capacity/README.md) for the single-session, concurrent and long-context results.

Bridge chooses up to three small guidance modules from the request. `repository_map` can refine that selection from declared dependencies. The modules cover `frontend`, `charts`, `scraping`, `postgres`, `django`, `next`, `rest`, `clerk` and `stripe`. Use `/goal --skills none ...` to disable this layer, or put `--skills` first to override it. Skills only change guidance. Approvals, tools and filesystem rules are independent.

```text
/goal --skills next,rest,charts --step "npm run test:api" "filter -> API -> dated rows" --check "npm run test:ui" Fix the chart so it agrees with the table after reset. Use synthetic fixtures only.
```

The commands above are examples of user-specified project scripts. Only choose trusted, offline scripts for your own workspace. Ordinary `diagnostics` and shell commands follow the existing host execution policy. Each milestone is checked in order before the final command. Goal evidence records digests for read files, edited files and scanned dependencies. Resume invalidates verification and repeats checks. File reads and approval are still required before editing existing files.

- `repository_map` accepts a scoped `path` and literal `symbol`. It reports fresh line references with roles, entry points, scripts and dependency evidence. A bounded TypeScript parser checks direct local JavaScript and TypeScript imports against observed exports. Goals also show advisory mismatches after edits. These checks skip unresolved imports, wildcard re-exports and ambiguous paths. Use the project's compiler and tests for verification. Structured MCP manifest and documentation observations can yield a version-compatible method and citation together.
- `html_extract` takes a recorded HTML file, CSS selector, optional base URL and a selector for the next link. It returns bounded text and same-origin links without following them. `web_fetch` accepts the same selectors for permitted public pages and retains its usual approval and network restrictions.
- `browser_probe` reports boxes, clipping, sampled solid-color contrast ratios, focus candidates and a rendered accessibility tree. `function_probe` accepts a classic JS file, global function name and JSON cases with argument arrays and expected values. It detects mutation and mismatched outputs in sandboxed Chromium. These are diagnostic aids.
- `sandbox_check` requires approval for a specific list of relative synthetic source paths, an operation and a snapshot hash. It uses a fresh, local, offline Docker container for each invocation. Prepare the [lab image](tests/bench/README.md#normal-mode-lab) first. Use `postgres-plan` with `schema.sql` and `query.sql`, `django-tests` with a minimal project and manage.py, `node-tests` with Node test sources, or `next-build` with App Router sources. `next-journey` adds a relative path, viewport width and up to eight `click`, `expect` or `reload` steps. For click and expect set `value` to the exact visible text. The image provides a fixed dependency set. It never runs package installation during a check. Use only fake data without keys, URLs to databases or real credentials. No lab result automatically completes a goal.

See [the plan](NORMAL_MODE.md), [review log](benchmarks/normal-mode-worklog.md) and [benchmarks](benchmarks/normal-mode/README.md) for coverage and limitations.

