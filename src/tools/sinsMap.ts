import { matchingFiles } from "./repository.js";
import { singleStarMap } from "../agent/routing.js";
import path from "node:path";
import { z } from "zod";
import { inside } from "./scope.js";
import { hash, modBytes, inspectZip, preparePackage } from "./modArchives.js";
import type { Tool, ToolContext } from "./types.js";

const kinds = {
  ferrous: "random_ferrous_planet",
  volcanic: "random_volcanic_planet",
  terran: "random_terran_planet",
  desert: "random_desert_planet",
  gas: "random_gas_giant_planet",
  ice: "random_ice_planet",
  barren: "random_barren_planet",
  dwarf: "random_moon_planet",
  asteroid: "random_asteroid",
  ice_asteroid: "random_ice_asteroid",
};
const label = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[^:\x00-\x1f\x7f]+$/);
const colors = ["yellow", "orange", "white", "blue", "red"] as const;
const design = z.object({
  name: label,
  star: z.object({ name: label, color: z.enum(colors) }).strict(),
  homes: z.array(label).min(1).max(10),
  solo: z.boolean().default(false),
  bodies: z
    .array(
      z
        .object({
          name: label,
          kind: z.enum(Object.keys(kinds) as [keyof typeof kinds, ...(keyof typeof kinds)[]]),
          au: z.number().finite().positive().max(100000),
          moons: z.array(label).max(6).default([]),
          count: z.number().int().min(1).max(12).default(1),
        })
        .strict(),
    )
    .min(2)
    .max(32),
});
type Point = [number, number];
function offset([x, y]: Point, r: number, angle: number): Point {
  return [x + r * Math.cos(angle), y + r * Math.sin(angle)].map((v) => Math.round(v * 1000) / 1000) as Point;
}

// Model supplies the astronomical design. Bake explicit nodes and lanes so
// player allocation and reachability can be checked on the actual archive.
export function bakeSystem(input: unknown, objective = "", corrections: string[] = []) {
  const { name, star, bodies, solo, homes } = design.parse(input);
  bodies.sort((a, b) => a.au - b.au);
  if (
    /\b(?:representative|orbiting|include|with|add) moons?\b/i.test(objective) &&
    !/\b(?:no|omit|without|exclude|not include) (?:\w+ )?moons?\b/i.test(objective) &&
    !bodies.some((b) => b.moons.length)
  )
    throw Error(
      "Requested orbiting moons are missing. Set moons to a list of moon names on each parent planet, never in bodies. A dwarf planet does not count as a satellite.",
    );
  // Some designs give a moon both a parent and its own stellar orbit.
  // Prefer the explicit parent only for an unambiguous leaf with no player.
  const parent = new Map<string, string>();
  for (const b of bodies)
    for (const moon of b.moons) {
      const key = moon.toLowerCase();
      if (parent.has(key)) throw Error("Moon listed twice: " + moon);
      parent.set(key, b.name);
    }
  for (let i = bodies.length - 1; i >= 0; i--) {
    const b = bodies[i],
      primary = parent.get(b.name.toLowerCase());
    if (!primary) continue;
    if (
      b.moons.length ||
      b.count > 1 ||
      homes.some((h) => h.toLowerCase() === b.name.toLowerCase()) ||
      b.kind.includes("asteroid")
    )
      throw Error("Conflicting planet and satellite definitions for " + b.name);
    corrections.push("Kept " + b.name + " only as a moon of " + primary);
    bodies.splice(i, 1);
  }
  if (bodies.length < 2) throw Error("Provide at least two independent orbits");
  const allNames = bodies.flatMap((b) => [b.name, ...b.moons]).map((n) => n.toLowerCase());
  if (new Set(allNames).size !== allNames.length)
    throw Error(
      "Duplicate planet or moon. Specify a moon only in its parent planet's moons array. Remove its separate entry from bodies.",
    );
  const players = homes.length;
  const starts = homes.map((h) => h.toLowerCase());
  if (
    new Set(starts).size !== players ||
    starts.some((h) => !bodies.some((b) => b.name.toLowerCase() === h && !b.kind.includes("asteroid")))
  )
    throw Error(
      "homes must list distinct existing planet names. Available: " +
        bodies
          .filter((b) => !b.kind.includes("asteroid"))
          .map((b) => b.name)
          .join(", "),
    );
  if (bodies.some((b) => b.name.toLowerCase() === star.name.toLowerCase()))
    throw Error("Remove the star from bodies. Put two planets in homes instead.");
  if (solo ? players !== 1 : players < 2 || players > 10)
    throw Error(
      "Give homes two different planets for two players (2-10 supported). Use solo=true only for an explicitly requested single player map with one home.",
    );
  let next = 1,
    radius = 0,
    previousReach = 0;
  const lanes: { node_a: number; node_b: number }[] = [];
  const connect = (node_a: number, node_b: number) => lanes.push({ node_a, node_b });
  const origin: Point = [0, 0];
  let previous = [0];
  const child_nodes = bodies.flatMap(({ name, au, kind, count, moons }, i) => {
    const player = starts.indexOf(name.toLowerCase());
    const belt = kind === "asteroid" || kind === "ice_asteroid";
    if ((count > 1 && !belt) || (belt && moons.length))
      throw Error("Use count only for asteroid belts and moons only on planets");
    if (i && au === bodies[i - 1].au)
      throw Error(
        `${bodies[i - 1].name} and ${name} share ${au} AU. Give each orbit a distinct au value, including belts.`,
      );
    // Logarithmic spacing compresses long trips. Keep the radial envelopes of
    // neighbouring moon systems disjoint even when requested AU values are close.
    const reach = moons.length ? 105 : 0;
    radius = Math.max(
      (180 * count) / Math.PI,
      Math.round(1350 * Math.log1p(au / 2)),
      radius + previousReach + reach + 190,
    );
    previousReach = reach;
    const ring = Array.from({ length: count }, (_, j) => {
      const id = next++,
        angle = i * 0.29 + (j * 2 * Math.PI) / count;
      const position = offset(origin, radius, angle);
      const satellites = moons.map((moonName, m) => {
        const moon = next++;
        connect(id, moon);
        return {
          id: moon,
          primary_fixture_override_name: ":" + moonName,
          original_parent_id: 0,
          filling_name: "random_moon_planet",
          position: offset(position, reach, angle + (2 * Math.PI * m) / moons.length),
        };
      });
      return {
        id,
        original_parent_id: 0,
        filling_name: player >= 0 ? "player_home_planet" : kinds[kind],
        primary_fixture_override_name: ":" + name + (count > 1 ? " " + (j + 1) : ""),
        position,
        ownership: player >= 0 ? { player_index: player } : undefined,
        child_nodes: moons.length ? satellites : undefined,
      };
    });
    connect(previous[0], ring[0].id);
    if (previous.length > 1) connect(previous.at(-1)!, ring[0].id);
    if (ring.length > 1) connect(previous[0], ring.at(-1)!.id);
    for (let j = 1; j < ring.length; j++) connect(ring[j - 1].id, ring[j].id);
    if (ring.length > 2) connect(ring.at(-1)!.id, ring[0].id);
    previous = ring.map((n) => n.id);
    return ring;
  });
  if (next > 160) throw Error("Reduce total bodies to 159 or fewer");
  const chart = {
    version: 1,
    skybox: "skybox_cloud_14",
    root_nodes: [
      {
        id: 0,
        position: origin,
        primary_fixture_override_name: ":" + star.name,
        filling_name: "random_" + star.color + "_star",
        child_nodes,
      },
    ],
    phase_lanes: lanes.map((l) => ({ id: next++, ...l })),
  };
  const info = {
    version: 1,
    name: ":" + name,
    description: ":Single star, compressed orbits. " + players + " starting worlds.",
    desired_player_slots_configuration: { player_count: players, team_count: 0 },
  };
  return Object.entries({
    "scenario_info.json": info,
    "galaxy_chart_fillings.json": { version: 1 },
    "galaxy_chart.json": chart,
  }).map(([name, v]) => ({ name, data: Buffer.from(JSON.stringify(v)) }));
}

const outputName = { type: "string", pattern: "^[a-zA-Z0-9_-][a-zA-Z0-9_. -]{0,90}\\.scenario$" };
const referenceName = { type: "string", maxLength: 512, pattern: "\\.scenario$" };
export const sinsMap: Tool = {
  name: "sins_map",
  groupedInput: { applies: singleStarMap, collection: "bodies", name: "name", members: "moons" },
  access: "write",
  effect: "edit",
  needsApproval: true,
  description:
    "Build and package a new Sins II single-star fixed .scenario directly from orbital design. Supply a valid local .scenario example for structural comparison only. Give each orbit a name, kind, and distance au. Exclude the star from bodies. homes lists TWO different planet names (one per player). Home planets receive the stock player_home_planet filling instead of their default type. moons adds orbiting satellites. For belts set asteroid or ice_asteroid and count. Creates connected phase lanes and compressed spacing. If the output exists a numeric suffix is proposed. Always use the returned path. No source edits or shell needed.",
  parameters: {
    type: "object",
    properties: {
      output: outputName,
      example: referenceName,
      name: { type: "string" },
      star: {
        type: "object",
        properties: { name: { type: "string" }, color: { type: "string", enum: colors } },
        additionalProperties: false,
        required: ["name", "color"],
      },
      solo: { type: "boolean", description: "Only for explicit single player requests." },
      homes: {
        type: "array",
        description: "Names of two or more starting planets from bodies, one per player",
        items: { type: "string" },
        minItems: 1,
        maxItems: 10,
        uniqueItems: true,
      },
      bodies: {
        type: "array",
        minItems: 2,
        maxItems: 32,
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            name: { type: "string" },
            kind: { type: "string", enum: Object.keys(kinds) },
            au: {
              type: "number",
              exclusiveMinimum: 0,
              maximum: 100000,
              description: "Distinct orbital distance in AU, including belts.",
            },
            moons: {
              type: "array",
              description: "Names of this planet's orbiting moons. Never put a moon in bodies.",
              items: { type: "string" },
              maxItems: 6,
              uniqueItems: true,
            },
            count: { type: "integer", minimum: 1, maximum: 12 },
          },
          required: ["name", "kind", "au"],
        },
      },
    },
    required: ["name", "star", "homes", "bodies", "example", "output"],
  },
  async prepare(a, ctx) {
    return prepareMap(a, ctx);
  },
  async call() {
    throw Error("Prepared approval required");
  },
};

export const sinsRebuild: Tool = {
  ...sinsMap,
  groupedInput: undefined,
  name: "sins_rebuild",
  description:
    "Build a fresh Sins II .scenario from an existing orbital design JSON and check against an example scenario. For revisions, file_read and edit only the requested fields in the design before using this tool. Reuse every other body, moon and belt. Give a new bare output filename.",
  parameters: {
    type: "object",
    properties: {
      design_file: { type: "string", minLength: 1, maxLength: 512, pattern: "\\.json$" },
      example: referenceName,
      output: outputName,
    },
    required: ["design_file", "example", "output"],
  },
  async prepare(a, ctx) {
    const file = path.resolve(ctx.session.cwd, String(a.design_file));
    if (!inside(ctx.session.root, file)) throw Error("Design must be inside project");
    const raw = await modBytes(ctx, file);
    if (raw.length > 128000) throw Error("Expected design below 128 KB");
    const data = design.strict().parse(JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw)));
    return prepareMap({ ...data, example: a.example, output: a.output }, ctx, { file, sha256: hash(raw) });
  },
};

async function prepareMap(
  a: Record<string, unknown>,
  ctx: ToolContext,
  source?: { file: string; sha256: string },
) {
  const example = String(a.example);
  const file = path.resolve(ctx.session.cwd, example);
  const referenceBytes = await modBytes(ctx, file);
  const reference = await inspectZip(referenceBytes, true, ctx.signal);
  const corrections: string[] = [];
  const items = bakeSystem(a, ctx.session.goal?.objective ?? ctx.session.task, corrections);
  return preparePackage({ ...a, output: String(a.output).replaceAll(" ", "_") }, ctx, {
    items,
    source,
    corrections,
    example:
      example +
      " (" +
      reference.scenario?.layout +
      " chart, " +
      reference.scenario?.players +
      " players, SHA-256 " +
      hash(referenceBytes) +
      ")",
  });
}

export const sinsExamples: Tool = {
  name: "sins_examples",
  access: "read",
  description:
    "Discover usable Sins II examples in the current folder. Read and check up to 16 .scenario archives. Reports valid fixed and generated examples separately from invalid drafts. Start here for a new map.",
  parameters: { type: "object", properties: {} },
  async call(_, ctx) {
    const examples = [],
      skipped = [];
    const names = await matchingFiles(ctx, ctx.session.cwd, "*.scenario");
    for (const file of names.slice(0, 16)) {
      const name = path.basename(file);
      try {
        const result = await inspectZip(await modBytes(ctx, file), true, ctx.signal);
        const s = result.scenario!;
        examples.push({
          name,
          layout: s.layout,
          players: s.players,
          systems: s.systems,
          entries: result.entries.slice(0, 6).map((e) => e.name),
        });
      } catch {
        ctx.signal?.throwIfAborted();
        skipped.push(name);
      }
    }
    return { content: JSON.stringify({ examples, skipped, remaining: Math.max(0, names.length - 16) }) };
  },
};
