# Making game mods with Bridge

Start Bridge in a separate mod source directory. Include the target game, exact game and loader versions, mod source paths, dependency versions, desired behavior and the checks you want to run. Keep the installation and saves separate. Only include original files or resources you have permission to distribute.

## Try the offline inspector

Run these commands from the Bridge checkout. The included [Grid Bearing example](examples/modding/grid_bearing/init.lua) defines a [Luanti chat command](https://api.luanti.org/core-namespace-reference/) that reports a player's 32-node grid square and local X/Z offsets. For a manual check in a disposable world with the example enabled, use `/grid_bearing` at X = -1 and Z = 32. Expect grid (-1, 1) and offsets (31, 0).

```powershell
npm.cmd run build
node dist/index.js --inspect-mod examples/modding/grid_bearing/mod.conf --inspect-mod examples/modding/grid_bearing/init.lua
```

With your `bridge` alias, run from your own mod source directory. Supply the actual files in load order and use one type of manifest per invocation.

```powershell
bridge --inspect-mod src/main/resources/fabric.mod.json --installed-mod minecraft=1.21.1 --installed-mod fabricloader=0.16.1
bridge --inspect-mod baseline.pak --inspect-mod overlay.pak
```

The inspector reads scoped files and prints JSON without starting model inference or MCP providers. Exit 0 means the selected static checks found no blocking issue. Review warnings and possible overrides even on success. Exit 1 means dependency or conflict issues. Exit 2 means bad arguments or unreadable, invalid or unsupported input. Lua source needs a manifest in the same invocation. The archive summary shows up to 60 entries per archive and 60 possible overrides. The agent can page through archive entries with `mod_archive`.

## Sins of a Solar Empire II scenarios

Run `bridge --inspect-mod solrand.scenario` from a map folder to check an existing scenario offline. The report includes the layout, system count and requested player count. Bridge checks generated planet ranges and fixed chart node IDs and phase lane endpoints. These checks cannot establish whether the game recognizes every filling, generates a playable map or loads it in the current build.

For a new single-star map, `sins_examples` checks up to 16 local scenarios and separates readable examples from skipped drafts. `sins_map` reads an example for format validation, then constructs a fresh fixed chart. Supply a star name and color, the orbital bodies in astronomical units, and a list of home planet names. List each moon by name in its parent planet's `moons` array. Give each belt a count of asteroids. A solo map requires one home and `solo: true`. Multiplayer maps require 2 to 10 distinct homes. Each home uses the stock player start filling, which can change its appearance and resources.

The tool compresses distances logarithmically, leaves room for satellites and connects rings and moons with phase lanes. Review the destination, starts and orbit list before approving. If the proposed name is taken, the map tool proposes a numeric suffix and preserves the old package. A second approval allows the built-in inspector to reopen the package and check the chart. Selecting **A** there covers future built-in scenario checks in the project for this session. The inspector works even when the PowerShell profile that defines `bridge` is unavailable. Check the result in the game for names, placement, lane behavior and balance.

For repeatable revisions, copy the [full Sol Invictus example](examples/modding/sol_invictus/README.md) into a working folder. Edit `design.json` and use `sins_rebuild` with `design_file`, a reference `.scenario` in `example`, and a fresh bare `output` filename. Bridge rechecks the design hash at approval and verifies that the export still matches its source before it finishes.

To exercise the interactive CLI against the configured model without giving it host tools, run `node --import tsx tests/sinsChat.ts "path-to-example-folder"`. The harness copies top-level scenario and JSON files up to 2 MB into memory, reserves existing package names, keeps originals read-only and disables subprocesses, external providers and web tools. Only choose a folder whose contents may be sent to the configured inference server. Generated files disappear on exit. With `--print-package`, exiting after a completed goal prints small packages in base64 chunks to the terminal for independent inspection. Add `--print-design` to also print the approved `sins_map` input. Remove its `example` and `output` fields when saving a design for `sins_rebuild`.

For a new map, ask Bridge to inspect a template and create a separate scenario. `file_read` recognizes ZIP headers. To read a particular entry without unpacking the archive, Bridge can call `mod_archive` with `{"archives":["solrand.scenario"],"member":"scenario_info.json"}`. A named read checks the entry size and CRC, returns up to 4,000 characters of UTF-8 text and supplies the next offset. Each selected member is limited to 1 MB uncompressed.

For a data-only editor map, `mod_package` takes a bare output filename such as `Sol.scenario`. Map each source to its root entry name. Supply `scenario_info.json`, `galaxy_chart_fillings.json` and exactly one of `galaxy_chart_generator_params.json` for generated maps or `galaxy_chart.json` for fixed maps. If an earlier attempt saved plain metadata as a .scenario file, it can serve as the source for `scenario_info.json`. Bridge checks the new ZIP before approval, rechecks the input hashes and writes a new file under `bridge-packages/`. Run `bridge --inspect-mod bridge-packages/Sol.scenario` to inspect the result.

Run the two synthetic map tasks in the in-memory benchmark with a configured model.

```powershell
npm.cmd run bench -- --mode auto --cases sins-recovery,sins-orbits --timeout 240
```

## Cosmoteer and Pocket Yard

[Pocket Yard](examples/modding/pocket_yard/mod.rules) is an original compact shipbuilding challenge for Cosmoteer 0.30.5a. It changes the build area from 120 by 120 to 80 by 80. Use a new Creative game. Existing large ships and mods that change ship borders may conflict.

```powershell
bridge --inspect-mod examples/modding/pocket_yard/mod.rules
npm.cmd run test:cosmoteer
npm.cmd run bench -- --mode auto --cases cosmoteer-yard --timeout 150
```

The first command reads the declared targets, compatibility list and ship dimensions. Bridge understands a literal subset of [Cosmoteer override actions](https://cosmoteer.wiki.gg/wiki/Modding/Actions). It rejects unsupported expressions and does not resolve game references or verify declared versions against an install.

The second command starts the existing Windows game with the included sample only. If Steam is elsewhere set `BH_COSMOTEER_DIR` to the absolute game directory containing Bin and Data. The test checks the installed base bounds, creates fresh save and cache roots, disables Steam integration and audio with [launch arguments](https://cosmoteer.wiki.gg/wiki/Launch_arguments), confirms the enabled ID and loaded-data log line, rechecks the base file and removes its temporary profile. Expect an offline notice. Allow up to three minutes on first load. GPU readings are machine-wide. This test does not open a saved game or publish to Steam Workshop.

The last command runs a separate in-memory repair exercise. Its output never enters the real game. For a manual check, use the game's [user mod directory](https://cosmoteer.wiki.gg/wiki/Modding_Basics), enable Pocket Yard alone in a disposable profile and start Creative with No Galaxy. Choose Build New Ship and zoom out until the square fits on screen. Expect 40 cells from the center to each edge.

## Example prompts

```text
Review my Fabric mod for a client update. Find fabric.mod.json and read the build metadata. Compare the installed versions in versions.json with required and incompatible mods. List uncertain constraints before changing anything.

Create a Luanti craft item in my existing glint_tools mod. Use the supplied artwork in textures. Check the namespace, mod.conf dependencies and init.lua syntax. Show an in-game check I can perform in a disposable world.

Inspect baseline.pak and my overlay.pak in that order. List matching paths, including case-only collisions. Do not extract or install either archive.

Change only Width and Height in the video section of my legacy mod's display.ini. Keep comments, menu dimensions and line endings intact. Verify the diff.

Package only my cfg/bright.cfg as cfg/bright.cfg and notes.txt as readme.txt in bright.pak. Verify the index. Leave installed games untouched.
```

For a goal, pin a repeatable test command you control. Bridge's ordinary shell runs with your permissions. An untrusted game's build scripts, plugins and mod loaders may execute code. The isolated evaluation suite runs none of them.

## What Bridge checks

| Tool | Inputs | Boundaries |
|---|---|---|
| `mod_check` | Up to 64 manifest paths for one loader, installed dependency IDs mapped to versions, and optional Lua files | Reports duplicates, missing dependencies, load cycles, recognized incompatibilities, advisory warnings and a dependency-first ordering. The actual loader determines execution order. |
| `mod_ini` | Previously read UTF-8 or ASCII INI/CFG, one section and a dictionary of string values | Existing keys only. Refuses duplicate or missing targets. Preserves surrounding whitespace, basic quoting, comments, BOM and line endings. Use mod_text for extended code pages. Game-specific dialects may need a dedicated parser. |
| `mod_text` | Known Windows-1252, CP437, Shift JIS or UTF-16LE file, up to 1 MB | Reads into a Unicode preview and verifies a byte-for-byte round trip. Create a separate UTF-8 translation source. Select the original encoding on the package entry to export it. |
| `mod_archive` | One to eight ZIP, JAR, PK3, Sins II scenario, PAK, IWAD or PWAD files up to 32 MiB each | Reads directories without extraction, shows checksums and sizes and flags possible case-insensitive overrides. Repeated WAD markers and entries across map namespaces can be intentional. A matching name alone does not establish a conflict. |
| `mod_package` | Output filename and up to 256 explicit source and entry name pairs | Creates Sins II scenario, ZIP, PK3, Quake PAK or PWAD output under `bridge-packages/`. Uses a fixed ZIP timestamp. Verifies directory entries and final file digest. No installation, executable patching, existing-file replacement or publishing. |

For old localized games, keep the original text files as references. Use `mod_text` with a known encoding to inspect them. For longer scripts, `range_edit` replaces an inclusive 1-based line range using a literal anchor on its first line. A fresh file read is required. A packaging request can convert a UTF-8 translation to the target code page without changing the source file.

~~~json
{
  "output": "translation.zip",
  "files": [{"source":"translation.txt","name":"lang/messages.txt","encoding":"windows-1252"}]
}
~~~

With an encoding selected, the exporter removes the UTF-8 source BOM and rejects text that cannot be represented exactly. Omit the encoding to keep every source byte unchanged. Rebuilding uses a new output filename. A package is flagged as stale when a tracked input changes before completion. A new filename supersedes the previous source check only for the same format, ordered source paths, entry names and encodings. Rebuild each affected format separately.

For example, Bridge can use these arguments for a Fabric check.

```json
{
  "manifests": ["src/main/resources/fabric.mod.json"],
  "installed": {"minecraft": "1.21.1", "fabricloader": "0.16.1", "river_core": "2.1.0"}
}
```

The Fabric reader checks a subset of [schema version 1](https://docs.fabricmc.net/develop/loader/fabric-mod-json), including ID, version, environment, depends, recommends, breaks and conflicts. It approximates recognized ranges using npm semantic versions. Check version warnings against the actual loader. A metadata check cannot establish that entry points link or mixins apply. Use the project's existing build to produce a Fabric JAR.

The Luanti reader expects an explicit name in [mod.conf](https://docs.luanti.org/for-creators/mod-dependency-management/) and handles comma-separated dependencies. Include [init.lua](https://api.luanti.org/) in the Lua list. The static parser targets Lua 5.1. The benchmark checks a literal [item registration](https://api.luanti.org/core-namespace-reference/) in the syntax tree. Engine callbacks, textures and gameplay still need runtime testing.

For generic projects, Bridge supports this explicit convention. Adapt it to the game's own format before use.

```ini
[mod]
id=river_lights
version=1.2.0
depends=terrain,river_core
optional_depends=moon
breaks=legacy_lights
```

The archive tools implement the [Quake PACK directory layout](https://github.com/id-Software/Quake-2/blob/master/qcommon/qfiles.h) and [Doom WAD lump directory](https://formats.kaitai.io/doom_wad/index.html). PAK output uses printable ASCII names up to 55 characters. PWAD creation uses unique uppercase names up to eight characters with digits and underscores allowed. It supports simple resource packs. Complex map sets with repeated lump names require a dedicated editor.

## Tests

```powershell
npm.cmd test
npm.cmd run bench:check
npm.cmd run bench:mods
```

The first two commands use fixed fixtures and no model. The last runs the configured local model in virtual workspaces. Package bytes stay in memory. The model cannot access a host shell, installation, real save, or remote provider. Independent scoring checks output bytes and metadata, never executing generated scripts. Passing a fixture does not imply compatibility with a specific installed game.

See the [Spark evaluation and limitations](benchmarks/roadmap.md#modern-and-legacy-game-mods).
