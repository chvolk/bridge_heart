import { z } from "zod";

// Literal subset used for simple Cosmoteer override mods. Do not follow
// references, evaluate expressions, or silently treat unsupported rules as valid.
type Value = string | boolean | number | Value[] | { [key: string]: Value };
function literals(source: string) {
  const token = /\s+|\/\/[^\r\n]*|"(?:[^"\\\r\n]|\\.)*"|[a-zA-Z0-9_.-]+|[{}\[\]=,]/y;
  let offset = 0,
    current = "";
  const advance = () => {
    while (offset < source.length) {
      token.lastIndex = offset;
      const m = token.exec(source);
      if (!m) throw Error("Unsupported Cosmoteer rule near offset " + offset);
      offset = token.lastIndex;
      if (!/^\s|^\/\//.test(m[0])) return (current = m[0]);
    }
    return (current = "");
  };
  function take() {
    const old = current;
    advance();
    return old;
  }
  function block(depth: number, close: string) {
    const fields: Record<string, Value> = Object.create(null);
    while (current !== close) {
      const key = take();
      if (!/^[a-zA-Z_]\w*$/.test(key) || Object.hasOwn(fields, key))
        throw Error("Expected a unique field, found " + key);
      if (current === "=") take();
      else if (!["{", "["].includes(current)) throw Error("Missing = after " + key);
      fields[key] = value(depth + 1);
      if (current === ",") take();
    }
    if (close) take();
    return fields;
  }
  function value(depth: number): Value {
    if (depth > 24) throw Error("Cosmoteer rules too deeply nested");
    const t = take();
    if (t === "{") return block(depth, "}");
    if (t === "[") {
      const result: Value[] = [];
      while (current !== "]") {
        result.push(value(depth + 1));
        if (current === ",") take();
      }
      take();
      return result;
    }
    if (t.startsWith('"')) return JSON.parse(t);
    if (t === "true" || t === "false") return t === "true";
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    if (!/^[a-zA-Z0-9_][\w.-]*$/.test(t)) throw Error("Expected literal rule value");
    return t;
  }
  advance();
  return block(0, "");
}
const border = z.number().int().min(-100000).max(100000);
const bounds = z.object({ Left: border, Right: border, Top: border, Bottom: border }).strict();
const manifest = z
  .object({
    ID: z.string().regex(/^[\w-]+(?:\.[\w-]+)+$/),
    Name: z.string().trim().min(1),
    Version: z.string().min(1),
    CompatibleGameVersions: z.array(z.string().min(1)).min(1),
    ModifiesGameplay: z.boolean().optional(),
    Author: z.string().optional(),
    Description: z.string().optional(),
    Actions: z
      .array(
        z
          .object({
            Action: z.literal("Overrides"),
            OverrideIn: z
              .string()
              .regex(/^<[a-zA-Z0-9_./-]+\.rules>(?:\/\w+)*$/)
              .refine((v) => !v.includes("..") && !v.includes("</")),
            Overrides: z.record(z.unknown()),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();
export function parseCosmoteer(text: string) {
  const m = manifest.parse(literals(text));
  const targets = m.Actions.map((a) => {
    const fields = Object.keys(a.Overrides);
    if (!fields.length) throw Error("Empty Overrides");
    if (a.OverrideIn === "<ships/base_ship.rules>" && Object.hasOwn(a.Overrides, "MaxBorders")) {
      if (m.ModifiesGameplay === false) throw Error("Ship bounds require ModifiesGameplay = true");
      const b = bounds.parse(a.Overrides.MaxBorders);
      if (b.Left >= 0 || b.Right <= 0 || b.Top >= 0 || b.Bottom <= 0)
        throw Error("Ship grid must contain the origin");
      return { target: a.OverrideIn, fields, grid: { width: b.Right - b.Left, height: b.Bottom - b.Top } };
    }
    return { target: a.OverrideIn, fields };
  });
  return {
    format: "cosmoteer" as const,
    id: m.ID,
    version: m.Version,
    name: m.Name,
    compatible: m.CompatibleGameVersions,
    targets,
    requires: {},
    optional: {},
    breaks: {},
    conflicts: {},
  };
}
