# Private offline frontend trials

Use this harness to evaluate Bridge's normal agent loop against a local Vite application with direct npm workspaces. The test asks the model to discover the serving workspace and URL, save a launch recipe in memory, run diagnostics and review it. The controller supplies a dependency image and synthetic API fixtures. It launches the Vite binary directly after checking that the selected package declares `"dev": "vite"`. It never executes model commands, arbitrary package scripts or an interactive CLI shell.

## Prepare once per lockfile

Use a trusted local checkout, Node 22.17+, Docker Desktop with Linux containers, Python 3.12 and the existing [Bridge lab image](../bench/README.md). Review the source, lockfile, workspace names and fixtures first. This mode supports npm lockfile v3, direct folders and SHA512-pinned public npm dependencies. The build needs access to the public package registry and Node image. It sends the lock and dependency manifests to the local builder, disables package scripts and includes no application code in the image. Docker retains the image and build cache. Use only projects approved for this local model and engine.

```powershell
$repo = 'C:\path\to\app'
$fixture = '.bridge-bench/private-preview/setup.json'
python -I tests/preview/deps.py $repo
node --import tsx tests/preview/controls.ts $repo $fixture
$env:BH_CACHE_LAYOUT = 'stable'
npm.cmd run bench:preview -- $repo $fixture 101
```

The controls require one Vite workspace. They check the mobile view and deliberately require absent content and an unused fixture on desktop. The last command requires Karen in Normal Mode. Use another integer seed for a new independent session.

## Fixture format

Keep profiles and screenshots in the ignored `.bridge-bench` folder. The fixture is the trusted operator's definition of success. Use synthetic, nonprivileged data. Do not supply secrets, copied customer records, application environment files or real session tokens.

```json
{
  "roots": ["web", "components"],
  "assets": ["shared/theme.css"],
  "target": "the Inbox landing page",
  "route": "/messages/",
  "heading": "Inbox",
  "required": ["/api/messages"],
  "mocks": { "/api/messages": { "items": [] } },
  "readable": ["web/src/main.tsx", "web/src/**/routes.tsx"],
  "emptyText": "No messages",
  "disclosure": "Show options"
}
```

`roots` selects workspace folders. Each contributes supported files under src and public, plus selected entry points and build config. `assets` names additional shared styles or PNGs. Optional `staticRoot` maps local /static/ PNG requests into that subset. `readable` expands the source files readable by the model beyond startup configuration. All included filenames are visible. This is a filtered snapshot. Source data embedded in code may remain, so review the allowlist. The host keeps the source tree read-only. Only a small virtual preview.json can be written.

The browser intercepts matching GET paths without distinguishing query strings. It blocks external requests and returns local errors for writes. Every run starts with an empty browser profile. The test checks the URL, HTTP status, visible heading, required fixture requests, CSS, horizontal overflow and uncaught page errors. Optional `emptyText` checks an exact empty state. Optional `disclosure` opens and closes a details/aria-expanded control. Both a desktop pass and a separate mobile verification are required. Chromium runs inside a disposable networkless Docker container as uid 999, with no host mounts, no exposed ports and a read-only root. Its inner OS sandbox is disabled. Treat this as a local development test for trusted applications, not a barrier against malicious projects.

Each run produces a private report and screenshots under the printed directory. No running preview, server or database remains. Results establish a browser smoke test only. They cannot verify a live API, authentication, data accuracy, production build or deployment.

## Compare cache layouts

Run the same profile and seed twice, setting `$env:BH_CACHE_LAYOUT` to `"default"` and `"stable"`. Reverse order on the next seed. Supply the resulting folders to `node tests/preview/compare.mjs <first> <second>`. It checks that the paired reports describe the same snapshot and dependency tag, verifies sampling, and prints counters without source paths, fixture details or screenshots. Keep the harness, runtime and Docker image fixed across a pair. This comparison does not establish whether caching or different model decisions caused a change in run time.
