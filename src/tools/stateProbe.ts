import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { Tool } from "./types.js";
import { disk } from "./files.js";
import { guard } from "./scope.js";
import { inBrowser } from "./browser.js";

// Expected objects may omit unrelated nested fields. Arrays stay exact.
function matches(actual: unknown, expected: unknown): boolean {
  if (expected === null || typeof expected !== "object" || Array.isArray(expected))
    return isDeepStrictEqual(actual, expected);
  if (!actual || typeof actual !== "object" || Array.isArray(actual)) return false;
  return Object.entries(expected).every(
    ([key, value]) => Object.hasOwn(actual, key) && matches((actual as Record<string, unknown>)[key], value),
  );
}

// This tool only samples a model-proposed contract. It does not count as an
// independent verifier, and no source or model expression runs in Node.
export const stateProbe: Tool = {
  name: "state_probe",
  access: "read",
  description:
    "Test a pure classic JS function next(state, action) in isolated Chromium before wiring UI. Supply a .js file with a top-level function declaration and no top-level DOM access. Each return becomes the next state. Optional expected objects check selected fields (including nested fields) after each action. Does not replace diagnostics.",
  parameters: {
    type: "object",
    properties: {
      file: { type: "string", pattern: "^[a-zA-Z0-9_./-]+\\.js$", maxLength: 240 },
      fn: { type: "string", pattern: "^[a-zA-Z_$][a-zA-Z0-9_$]{0,79}$" },
      initial: { type: "object" },
      actions: { type: "array", minItems: 1, maxItems: 24 },
      expected: { type: "array", items: { type: "object" }, maxItems: 24 },
    },
    required: ["file", "fn", "initial", "actions"],
  },
  async call(args, ctx) {
    const file = String(args.file);
    if (file.split("/").some((p) => !p || p.startsWith("."))) throw Error("Expected project-relative script");
    const full = path.resolve(ctx.session.root, file);
    if (ctx.workspace === disk) await guard(ctx.session.root, full, true);
    const actions = args.actions as unknown[],
      expected = args.expected as Record<string, unknown>[] | undefined;
    if (expected && expected.length !== actions.length) throw Error("Supply one expected object per action");
    if (JSON.stringify(args).length > 20000) throw Error("Trace inputs too large");
    const source = await ctx.workspace.read(full);
    if (!source || source.length > 500000) throw Error("Script missing or too large");
    const files = new Map([
      ["index.html", '<script src="logic.js"></script>'],
      ["logic.js", source],
    ]);
    const encoded = await inBrowser(
      files,
      (page) =>
        page.evaluate(
          ({ fn, initial, actions }) => {
            const step = Object.getOwnPropertyDescriptor(window, fn)?.value;
            if (
              typeof step !== "function" ||
              Function.prototype.toString.call(step).includes("[native code]")
            )
              throw Error("Declare a top-level function " + fn);
            let state = initial;
            const trace: string[] = [];
            for (const action of actions) {
              const original = state;
              const before = JSON.stringify(state);
              state = step(state, action);
              if (JSON.stringify(original) !== before)
                throw Error("Input mutated on step " + (trace.length + 1) + ". Return a new state.");
              if (!state || typeof state !== "object" || Array.isArray(state) || state instanceof Promise)
                throw Error("Expected synchronous object state at step " + (trace.length + 1));
              const row = JSON.stringify(state);
              if (!row || row.length > 4000) throw Error("State too large or not serializable");
              trace.push(row);
            }
            return JSON.stringify(trace);
          },
          { fn: String(args.fn), initial: args.initial, actions },
        ),
      ctx.signal,
    );
    if (typeof encoded !== "string" || encoded.length > 200000) throw Error("Invalid trace");
    const rows = JSON.parse(encoded);
    if (!Array.isArray(rows) || rows.length !== actions.length) throw Error("Invalid trace length");
    const states = rows.map((row: string) => JSON.parse(row));
    for (const [i, fields] of (expected ?? []).entries()) {
      for (const [key, want] of Object.entries(fields)) {
        const actual = states[i];
        if (!actual || !Object.hasOwn(actual, key) || !matches(actual[key], want))
          return {
            isError: true,
            content: JSON.stringify({
              step: i + 1,
              action: actions[i],
              key,
              expected: want,
              before: i ? states[i - 1] : args.initial,
              actual,
            }),
          };
      }
    }
    return { content: JSON.stringify({ states }) };
  },
};
