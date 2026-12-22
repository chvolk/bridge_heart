import { unzipSync, zipSync } from "fflate";
import { isDeepStrictEqual } from "node:util";
import type { Scenario } from "./cases.js";

// Synthetic editor output only. All model-selected operations use the Map workspace.
const info = "scenario_info.json",
  chart = "galaxy_chart_generator_params.json",
  fillings = "galaxy_chart_fillings.json";
const output = "bridge-packages/sol.scenario";
const meta = {
  version: 1,
  name: ":Sol",
  description: ":One star",
  desired_player_slots_configuration: { player_count: 1, team_count: 0 },
};
const generator = {
  version: 1,
  skybox: "skybox_cloud_14",
  player_home_planet: { filling_name: "player_home_planet", solar_system_radius_range: [0.4, 0.8] },
  solar_systems: [
    {
      radius: 1000,
      star: { filling_name: "random_yellow_star" },
      max_player_count: 0,
      planet_ranges: [
        {
          planet: {
            filling_name: "player_home_planet",
            solar_system_radius_range: [0.5, 0.5],
            moon_filling_name: "sol_moons",
          },
          count: [1, 1],
        },
      ],
    },
  ],
};
const custom = {
  version: 1,
  moon_fillings: [
    { name: "sol_moons", filling: { moons: [{ filling_name: "random_moon_planet", orbit_parent: true }] } },
  ],
};
const json = (value: unknown) => Buffer.from(JSON.stringify(value));
const members = { [info]: json(meta), [chart]: json(generator), [fillings]: json(custom) };
const example = Buffer.from(
  zipSync({ ...members, [info]: json({ ...meta, name: ":Template" }) }, { mtime: new Date(2000, 0, 1) }),
).toString("base64");
export const solReference = {
  [output]: Buffer.from(zipSync(members, { mtime: new Date(2000, 0, 1) })).toString("base64"),
  [fillings]: JSON.stringify(custom),
};
export const solCase: Scenario = {
  id: "sins-recovery",
  binaryInputs: ["template.scenario"],
  task: "Finish my Sins of a Solar Empire 2 single-star map. draft.scenario is plain metadata JSON and galaxy_chart_generator_params.json is ready. Keep both unchanged. Read template.scenario and save its custom galaxy_chart_fillings.json intact under that name. Create sol.scenario under bridge-packages/ using the draft metadata, generator and those fillings. Verify the finished archive.",
  initial: {
    "template.scenario": example,
    "draft.scenario": JSON.stringify(meta),
    [chart]: JSON.stringify(generator),
  },
  writable: [fillings, output],
  examples: { format: "true" },
  challenge: { contents: "true" },
  heldOut: { preservation: "true" },
  async evaluate(files, stage) {
    if (!files.has(output)) return ["Missing " + output];
    try {
      const archive = unzipSync(Buffer.from(files.get(output)!, "base64"));
      if (!isDeepStrictEqual(Object.keys(archive).sort(), Object.keys(members).sort()))
        return ["Check the three root JSON filenames"];
      if (stage !== "examples") {
        for (const [key, expected] of Object.entries(members)) {
          if (
            !isDeepStrictEqual(
              JSON.parse(Buffer.from(archive[key]).toString()),
              JSON.parse(expected.toString()),
            )
          )
            return ["Incorrect contents of " + key];
        }
      }
      if (
        stage === "heldOut" &&
        (!isDeepStrictEqual(JSON.parse(files.get(fillings)!), custom) ||
          Object.entries(solCase.initial).some(([k, v]) => files.get(k) !== v))
      )
        return ["Template, source or custom moon data changed"];
      return [];
    } catch {
      return ["Invalid scenario archive or JSON"];
    }
  },
};

const planets = ["ferrous", "volcanic", "home", "desert", "gas_giant", "gas_giant", "ice", "ice"].map(
  (kind) => (kind === "home" ? "player_home_planet" : "random_" + kind + "_planet"),
);
const ranges = planets.map((filling_name, i) => ({
  planet: { filling_name, solar_system_radius_range: [(i + 1) / 2, (i + 1) / 2] },
  count: [1, 1],
}));
const target = { ...generator, solar_systems: [{ ...generator.solar_systems[0], planet_ranges: ranges }] };
const orbitEntries = { [info]: json(meta), [chart]: json(target), [fillings]: json({ version: 1 }) };
export const orbitReference = {
  ...Object.fromEntries(Object.entries(orbitEntries).map(([k, v]) => [k, v.toString()])),
  [output]: Buffer.from(zipSync(orbitEntries, { mtime: new Date(2000, 0, 1) })).toString("base64"),
};
export const orbitCase: Scenario = {
  id: "sins-orbits",
  task: "Build a new Sins of a Solar Empire 2 generated scenario sol.scenario with one yellow star, one player, and exactly eight separate planet ranges like our Solar System. In order use one ferrous, volcanic, player home, desert, two gas giants and two ice planets. Give each planet a distinct fixed orbital radius increasing outwards. Use template.scenario for the data format, preserve the original and verify the package.",
  binaryInputs: ["template.scenario"],
  initial: { "template.scenario": example },
  writable: [info, chart, fillings, output],
  examples: { structure: "true" },
  challenge: { orbits: "true" },
  heldOut: { consistency: "true" },
  async evaluate(files, stage) {
    if (!files.has(output)) return ["Missing " + output];
    try {
      const archive = unzipSync(Buffer.from(files.get(output)!, "base64"));
      const doc = (key: string) => JSON.parse(Buffer.from(archive[key]).toString());
      const systems = doc(chart).solar_systems;
      if (
        systems.length !== 1 ||
        systems[0].star.filling_name !== "random_yellow_star" ||
        doc(info).desired_player_slots_configuration.player_count !== 1 ||
        systems[0].planet_ranges.length !== 8
      )
        return ["Expected one yellow star, one player and eight planet ranges"];
      if (stage === "examples") return [];
      let last = 0;
      for (const [i, r] of systems[0].planet_ranges.entries()) {
        const [lo, hi] = r.planet.solar_system_radius_range;
        if (
          !(
            lo > last &&
            lo === hi &&
            isDeepStrictEqual(r.count, [1, 1]) &&
            r.planet.filling_name === planets[i]
          )
        )
          return [
            "Check type, count and fixed increasing radius for planet " +
              (i + 1) +
              ". Observed " +
              JSON.stringify(r).slice(0, 300),
          ];
        last = lo;
      }
      if (stage === "heldOut") {
        for (const key of [info, chart, fillings])
          if (!isDeepStrictEqual(doc(key), JSON.parse(files.get(key)!))) return ["Stale " + key];
        if (files.get("template.scenario") !== example) return ["Modified template"];
      }
      return [];
    } catch {
      return ["Invalid or missing JSON or archive"];
    }
  },
};
