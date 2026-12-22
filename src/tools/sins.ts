import { z } from "zod";
import type { Fact } from "../agent/requirements.js";

const info = "scenario_info.json";
const generated = "galaxy_chart_generator_params.json";
const fixed = "galaxy_chart.json";
const fillings = "galaxy_chart_fillings.json";
export const scenarioMembers = [info, generated, fixed, fillings];
export const sinsRequest = /\bsins(?:\s+of\s+a\s+solar\s+empire)?\s*(?:ii|2)\b/i;
// Examples in the installed game. Custom maps can define additional fillings.
export const generatorGuide =
  "Use filling_name IDs from matching examples. Common planet IDs include player_home_planet, random_asteroid, random_debris_field_planet, random_desert_planet, random_ferrous_planet, random_gas_giant_planet, random_ice_planet, random_moon_planet and random_volcanic_planet. For a single body use count [1,1], and for a fixed orbit use solar_system_radius_range [r,r] with positive r. Check IDs, counts, radii and any custom filling references before exporting.";
export const scenarioKeys =
  /"(?:desired_player_slots_configuration|solar_systems|root_nodes|phase_lanes)"\s*:/;
export const scenarioHint =
  "Sins II .scenario files are ZIP archives. Save JSON separately as scenario_info.json, galaxy_chart_fillings.json and either galaxy_chart_generator_params.json or galaxy_chart.json. Use mod_package with a bare .scenario output and these root entries, then mod_archive on bridge-packages/<output>.";

const version = z.literal(1).optional();
const id = z.number().int().nonnegative().safe();
const scalar = z.number().finite().nonnegative();
const name = z.string().trim().min(1);
const metadata = z.object({
  version,
  name,
  desired_player_slots_configuration: z.object({ player_count: id.min(1), team_count: id }),
});
const system = z.object({
  max_player_count: id.optional(),
  radius: scalar.positive(),
  star: z.object({ filling_name: name }),
  planet_ranges: z.array(
    z.object({
      count: z.tuple([id, id]).refine(([a, b]) => a <= b, "Inverted count range"),
      planet: z.object({
        filling_name: name,
        solar_system_radius_range: z
          .tuple([scalar, scalar])
          .refine(([a, b]) => a <= b, "Inverted radius range"),
      }),
    }),
  ),
});
const node = z.object({
  id,
  filling_name: name,
  position: z.tuple([z.number().finite(), z.number().finite()]),
  primary_fixture_override_name: z.string().optional(),
  ownership: z.object({ player_index: id.optional() }).optional(),
  child_nodes: z.array(z.unknown()).optional(),
});

function parse<T extends z.ZodTypeAny>(members: Map<string, Buffer>, key: string, schema: T): z.output<T> {
  const data = members.get(key);
  if (!data) throw Error("Missing " + key + ". " + scenarioHint);
  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data));
  } catch {
    throw Error("Invalid UTF-8 JSON in " + key);
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    const issues = result.error.issues.slice(0, 6).map((i) => i.path.join(".") + ": " + i.message);
    if (key === info)
      issues.push(
        'Use numeric version 1 and "desired_player_slots_configuration":{"player_count":N,"team_count":T} with integer counts.',
      );
    throw Error(key + " " + issues.join("; "));
  }
  return result.data;
}

// Check the common structure of the user's editor maps. Some stock maps
// omit version or fillings. Only create standalone, data-only editor maps.
export function inspectScenario(members: Map<string, Buffer>, creating = false) {
  if (members.has(generated) === members.has(fixed))
    throw Error("Expected exactly one chart. " + scenarioHint);
  const meta = parse(members, info, metadata);
  if (creating || members.has(fillings)) {
    const definitions = parse(members, fillings, z.object({ version, fillings: z.unknown().optional() }));
    if (definitions.fillings !== undefined)
      throw Error(
        'Unsupported galaxy_chart_fillings.json fillings table. It cannot establish planet IDs. Use stock filling_name IDs in planet_ranges, with {"version":1} for a map without custom fillings. Check a working template for moon_fillings.',
      );
  }
  const summary = { name: meta.name, players: meta.desired_player_slots_configuration.player_count };
  if (members.has(generated)) {
    const { solar_systems } = parse(
      members,
      generated,
      z.object({ version, solar_systems: z.array(system).min(1) }),
    );
    const capacity = solar_systems.every((s) => s.max_player_count !== undefined)
      ? solar_systems.reduce((n, s) => n + s.max_player_count!, 0)
      : undefined;
    // Some editor charts specify guaranteed home ranges instead of assigning
    // players through the generator. Don't count the same starts twice.
    const explicitHomes = solar_systems.reduce(
      (total, s) =>
        total +
        s.planet_ranges.reduce(
          (n, r) => n + (r.planet.filling_name === "player_home_planet" ? r.count[0] : 0),
          0,
        ),
      0,
    );
    if (creating && capacity !== undefined && Math.max(capacity, explicitHomes) < summary.players)
      throw Error(
        "Combined solar_systems max_player_count " +
          capacity +
          " and " +
          explicitHomes +
          " guaranteed homes fall short of player_count " +
          summary.players +
          ". Allocate enough starts or use a fixed chart with explicit ownership.",
      );
    return {
      ...summary,
      capacity,
      explicitHomes,
      connectivity: "procedural; requires in-game generation",
      layout: "generated",
      systems: solar_systems.length,
      stars: solar_systems.slice(0, 16).map((s) => s.star.filling_name),
      firstSystemRanges: solar_systems[0].planet_ranges.slice(0, 24).map(({ planet, count }) => ({
        filling: planet.filling_name,
        count,
        radius: planet.solar_system_radius_range,
      })),
    };
  }
  const { root_nodes, phase_lanes } = parse(
    members,
    fixed,
    z.object({
      version,
      root_nodes: z.array(z.unknown()).min(1),
      phase_lanes: z.array(z.object({ node_a: id, node_b: id })),
    }),
  );
  const nodes = new Map<number, z.output<typeof node>>();
  const edges = new Map<number, number[]>();
  const pending = [...root_nodes];
  while (pending.length) {
    const n = node.parse(pending.pop());
    if (nodes.has(n.id)) throw Error("Duplicate chart node " + n.id);
    nodes.set(n.id, n);
    edges.set(n.id, []);
    for (const child of n.child_nodes ?? []) pending.push(child);
  }
  for (const lane of phase_lanes) {
    if (!nodes.has(lane.node_a) || !nodes.has(lane.node_b) || lane.node_a === lane.node_b)
      throw Error("Invalid phase lane endpoints " + lane.node_a + ", " + lane.node_b);
    edges.get(lane.node_a)!.push(lane.node_b);
    edges.get(lane.node_b)!.push(lane.node_a);
  }
  const roots = root_nodes.map((r) => nodes.get((r as { id: number }).id)!);
  const seen = new Set([roots[0].id]);
  for (const current of seen) for (const next of edges.get(current)!) seen.add(next);
  const connected = seen.size === nodes.size;
  const starts = [...nodes.values()].filter(
    (n) => n.ownership?.player_index !== undefined && /^(player_home_planet|home_)/.test(n.filling_name),
  );
  const owners = new Set(starts.map((n) => n.ownership!.player_index!));
  const validStarts =
    owners.size === summary.players && starts.length === owners.size && Math.max(...owners) < summary.players;
  if (creating && (!connected || !validStarts))
    throw Error(
      "Fixed chart requires connected phase lanes and one home per player with ownership.player_index from zero. Reachable " +
        seen.size +
        "/" +
        nodes.size +
        ", starts " +
        starts.length +
        "/" +
        summary.players,
    );
  const orbits = (roots[0].child_nodes ?? [])
    .map((c) => nodes.get((c as { id: number }).id)!)
    .map((n) => ({
      name: n.primary_fixture_override_name,
      kind: n.filling_name,
      radius: Math.round(
        Math.hypot(n.position[0] - roots[0].position[0], n.position[1] - roots[0].position[1]),
      ),
      player: n.ownership?.player_index,
      satellites: n.child_nodes?.length || undefined,
      moonNames: n.child_nodes
        ?.map((c) => nodes.get((c as { id: number }).id)!)
        .filter((c) => /moon/.test(c.filling_name) && c.primary_fixture_override_name)
        .slice(0, 24)
        .map((c) => c.primary_fixture_override_name!),
      moons:
        n.child_nodes?.filter((c) => /moon/.test(nodes.get((c as { id: number }).id)!.filling_name)).length ||
        undefined,
    }))
    .sort((a, b) => a.radius - b.radius);
  const groups: ((typeof orbits)[number] & { count?: number })[] = [];
  for (const orbit of orbits) {
    const last = groups.at(-1);
    if (
      last &&
      last.radius === orbit.radius &&
      last.kind === orbit.kind &&
      /asteroid/.test(orbit.kind) &&
      orbit.name &&
      last.name &&
      last.name.replace(/ \d+$/, "") === orbit.name.replace(/ \d+$/, "") &&
      orbit.player === undefined &&
      last.player === undefined &&
      !orbit.satellites &&
      !last.satellites
    ) {
      last.count = (last.count ?? 1) + 1;
      last.name = last.name.replace(/ \d+$/, "");
    } else groups.push(orbit);
  }
  return {
    ...summary,
    stars: roots.slice(0, 16).map((n) => n.filling_name),
    starNames: roots.slice(0, 16).map((n) => n.primary_fixture_override_name ?? n.filling_name),
    connected,
    validStarts,
    orbitingMoons: orbits.reduce((sum, orbit) => sum + (orbit.moons ?? 0), 0),
    starts: starts.length,
    firstSystemOrbits: groups.slice(0, 40),
    layout: "fixed",
    systems: root_nodes.length,
    nodes: nodes.size,
    lanes: phase_lanes.length,
  };
}

type FixedChart = Extract<ReturnType<typeof inspectScenario>, { connected: boolean }>;

// Adapter for fixed, single-root authoring. Read relationships from the
// chart itself, independently of the arguments used to construct it.
export function chartFacts(chart: FixedChart): Fact[] {
  const rows = chart.firstSystemOrbits;
  const names = (kind: string) => rows.filter((r) => r.kind === kind);
  const label = (text: string) => text.replace(/^:/, "");
  const dwarfs = names("random_moon_planet");
  const count = (kind: string) => names(kind).reduce((n, row) => n + (row.count ?? 1), 0);
  return [
    { label: "nodes", count: chart.nodes },
    { label: "phase lanes", count: chart.lanes },
    {
      label: "moons",
      count: chart.orbitingMoons,
      groups: rows
        .filter((r) => r.moons)
        .map((r) => ({
          parent: label(r.name ?? ""),
          members: (r.moonNames ?? []).map(label),
        })),
    },
    { label: "dwarf planets", count: dwarfs.length, members: dwarfs.map((r) => label(r.name ?? "")) },
    { label: "rocky asteroids", count: count("random_asteroid") },
    { label: "ice asteroids", count: count("random_ice_asteroid") },
  ];
}

export function inspectionPath(command: string) {
  const match =
    /^bridge --inspect-mod (?:\.[\\/])?((?:bridge-packages[\\/])?[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,90}\.scenario)$/.exec(
      command,
    );
  return match?.[1].replaceAll("\\", "/");
}

// Produce a concise, human-readable description from the re-opened package.
// Preserve the actual filling IDs, distinguishing satellites from dwarf worlds.
export function summarizeFixedChart(s: Extract<ReturnType<typeof inspectScenario>, { connected: boolean }>) {
  const label = (v: string) => v.replace(/^:/, "");
  const worlds = s.firstSystemOrbits.map((o) =>
    [
      o.name ? label(o.name) : o.kind,
      "radius " + o.radius,
      o.kind,
      o.player !== undefined ? "player " + o.player + " start" : "",
      o.count ? "x" + o.count : "",
      o.moons ? o.moons + " orbiting moons" : "",
      o.moonNames?.map(label).join(", ") ?? "",
    ]
      .filter(Boolean)
      .join(" "),
  );
  return [
    "Scenario name: " + label(s.name),
    "Fixed systems: " +
      s.systems +
      ". Stars: " +
      s.stars.join(", ") +
      " (" +
      s.starNames.map(label).join(", ") +
      ")",
    "Player slots: " +
      s.players +
      ". Assigned starts: " +
      s.starts +
      ". One unique home per player: " +
      s.validStarts,
    "All " + s.nodes + " nodes connected by " + s.lanes + " phase lanes: " + s.connected,
    "Moons attached to planets: " + s.orbitingMoons,
    "First system, inner to outer (game distances):",
    ...worlds,
  ].join("\n");
}
