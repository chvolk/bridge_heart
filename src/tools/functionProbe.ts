import path from "node:path";
import { redact } from "./redact.js";
import { difference } from "./difference.js";
import { inBrowser } from "./browser.js";
import { disk } from "./files.js";
import { guard, inside, sensitive } from "./scope.js";
import type { Tool } from "./types.js";

type Sample = { args: unknown[]; expected: unknown };
export const functionProbe: Tool = {
  name: "function_probe",
  access: "read",
  description:
    "Exercise a pure synchronous global JS function against JSON examples in isolated Chromium. Supply file, fn and cases [{args:[...],expected:...}]. Detect input mutation and first mismatch. Use distinct boundary cases. Not independent verification.",
  parameters: {
    type: "object",
    required: ["file", "fn", "cases"],
    properties: {
      file: { type: "string", pattern: "^[a-zA-Z0-9_./-]+\\.js$", maxLength: 240 },
      fn: { type: "string", pattern: "^[a-zA-Z_$][a-zA-Z_$0-9]{0,79}$" },
      cases: {
        type: "array",
        minItems: 1,
        maxItems: 16,
        items: {
          type: "object",
          additionalProperties: false,
          required: ["args", "expected"],
          properties: { args: { type: "array", maxItems: 12 }, expected: {} },
        },
      },
    },
  },
  async call(input, ctx) {
    const name = String(input.file);
    const full = path.resolve(ctx.session.root, name);
    if (
      !inside(ctx.session.root, full) ||
      sensitive(name) ||
      name.split("/").some((p) => !p || p.startsWith("."))
    )
      throw Error("Use a relative project file");
    if (ctx.workspace === disk) await guard(ctx.session.root, full, true);
    const body = await ctx.workspace.read(full);
    const samples = input.cases as Sample[];
    if (!body || body.length > 500000 || JSON.stringify(samples).length > 32000)
      throw Error("Missing script or input too large");
    const files = new Map([
      ["index.html", '<script src="probe.js"></script>'],
      ["probe.js", body],
    ]);
    const results = await inBrowser(
      files,
      (page) =>
        page.evaluate(
          ({ fn, args }) => {
            const func = Object.getOwnPropertyDescriptor(window, fn)?.value;
            if (
              typeof func !== "function" ||
              Function.prototype.toString.call(func).includes("[native code]")
            )
              throw Error("Declare a global function " + fn);
            return args.map((args, index) => {
              const before = JSON.stringify(args);
              const result = func(...args);
              const encoded = JSON.stringify(result, (_, v) => {
                if (typeof v === "number" && !Number.isFinite(v))
                  throw Error(
                    "Case " +
                      (index + 1) +
                      " returned " +
                      String(v) +
                      ". Check types and missing values before arithmetic.",
                  );
                return v;
              });
              if (!encoded || encoded.length > 4000 || result instanceof Promise)
                throw Error("Return small synchronous JSON values");
              return { mutated: before !== JSON.stringify(args), encoded };
            });
          },
          { fn: String(input.fn), args: samples.map((s) => s.args) },
        ),
      ctx.signal,
      42,
      undefined,
      undefined,
      5000,
    );
    if (results.length !== samples.length) throw Error("Incomplete probe");
    for (const [i, { encoded, mutated }] of results.entries()) {
      const actual = JSON.parse(encoded);
      const mismatch = difference(samples[i].expected, actual);
      const route = samples[i].args.find(
        (arg): arg is string => typeof arg === "string" && /^\/[^/?#\s][^?#\s]{0,190}$/.test(arg),
      );
      const segments = route?.split("/");
      if (mutated || mismatch)
        return {
          isError: true,
          content: redact(
            JSON.stringify({
              case: i + 1,
              scope:
                "Exploratory example only. Compare input fields, types and expected value to the required check before editing. A guessed expectation can be wrong.",
              mismatch,
              mutated,
              args: samples[i].args,
              ...(segments
                ? {
                    splitOnSlash: segments,
                    segmentCount: segments.length,
                    firstSegment:
                      "A leading slash creates an empty string at index 0. Check the exact route prefix and field types.",
                  }
                : {}),
              hint: /\\\\[dwsb]/i.test(body)
                ? "Check repeated backslashes. A regex literal uses one backslash for a character class. String literals have separate escaping rules."
                : undefined,
            }),
          ).slice(0, 2500),
        };
    }
    return { content: "Passed " + samples.length + " proposed examples. Run independent diagnostics." };
  },
};
