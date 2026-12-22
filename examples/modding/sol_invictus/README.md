# Sol Invictus

The starting point for all revisions is the complete, fixed Sins II chart in `Sol-Invictus-Full.scenario`. The editable orbital design is `design.json`. Keep the original archive as the reference for later builds.

| Baseline | Contents |
| --- | --- |
| System | One yellow star, eight planets and five dwarf planets |
| Satellites | 30 named moons, attached to their parents |
| Belts | 12 rocky asteroids between Mars and Jupiter, 12 ice asteroids beyond Neptune |
| Starts | Earth and Mars |
| Routes | 68 reachable nodes, 73 phase lanes |

The [NASA planet and dwarf planet overview](https://science.nasa.gov/solar-system/planets/) and [moon inventory](https://science.nasa.gov/solar-system/moons/facts/) informed the map checklist. Moon and asteroid counts are representative. Bridge compresses distances logarithmically, adds clearance for satellites, and uses stock home worlds for starting planets and moon-sized bodies for dwarf planets. The game will determine names, travel times, and balance at runtime. The archive has passed static checks. In-game loading remains unverified.

## Revise this map

Start Bridge in a working copy of this folder. For example, to try a wider separation between players, use the following goal.

```text
/goal In this Sins II map, edit design.json to move only the Mars player start to Neptune. Keep every orbit, moon and belt. Use sins_rebuild with design_file design.json, example Sol-Invictus-Full.scenario and output Sol-Invictus-v2.scenario. Verify the resulting package still has all 68 nodes, 73 lanes and 30 moons and that only the requested starting assignments changed. Review the changes and report static results.
```

The new archive goes under `bridge-packages/`. For another change, use your last good package as the example and keep working from the same design. Inspect the baseline without calling the model using `bridge --inspect-mod Sol-Invictus-Full.scenario`.

