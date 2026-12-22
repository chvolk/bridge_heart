import type { Scenario } from "./cases.js";

// Fixed input/output examples are independent of the reference implementations.
type Example = [unknown, unknown];
type Task = [string, string, Example, Example, Example, Example];
const tasks: Task[] = [
  [
    "slug",
    "Lowercase ASCII labels. Collapse non-alphanumeric runs to one hyphen and trim edge hyphens.",
    ["A B", "a-b"],
    [" A. B / C-", "a-b-c"],
    ["123_abc", "123-abc"],
    ["---", ""],
  ],
  [
    "durations",
    "Convert a string of unsigned integer h, m and s components to seconds. Reject malformed or empty inputs with null.",
    ["2m", 120],
    ["1h2m3s", 3723],
    ["2mX", null],
    ["", null],
  ],
  [
    "dedupe",
    "Trim and deduplicate names ignoring case. Keep the first spelling in original order and drop blanks.",
    [[" Bob", "bob"], ["Bob"]],
    [
      ["", "A", "x", "a"],
      ["A", "x"],
    ],
    [["__proto__", " "], ["__proto__"]],
    [[], []],
  ],
  [
    "rolling",
    "Return rolling averages over each full window of three samples.",
    [[1, 2, 3], [2]],
    [
      [0, 3, 6, 9],
      [3, 6],
    ],
    [[1], []],
    [[-1, 0, 1], [0]],
  ],
  [
    "intervals",
    "Merge overlapping or touching closed numeric intervals in ascending order.",
    [
      [
        [2, 4],
        [1, 3],
      ],
      [[1, 4]],
    ],
    [
      [
        [1, 2],
        [2, 5],
        [8, 9],
      ],
      [
        [1, 5],
        [8, 9],
      ],
    ],
    [
      [
        [0, 7],
        [1, 2],
      ],
      [[0, 7]],
    ],
    [[], []],
  ],
  [
    "ledger",
    "For a list of [account,integer cents] pairs return total cents per account as pairs sorted by account using default string order. Keep zero balances.",
    [
      [
        ["b", 2],
        ["b", 3],
      ],
      [["b", 5]],
    ],
    [
      [
        ["b", 1],
        ["a", 0],
      ],
      [
        ["a", 0],
        ["b", 1],
      ],
    ],
    [
      [
        ["x", 3],
        ["x", -3],
      ],
      [["x", 0]],
    ],
    [[], []],
  ],
  [
    "events",
    "From [timestamp,level] pairs return timestamps of ERROR entries in ascending numeric order, keeping duplicates.",
    [[[1, "INFO"]], []],
    [
      [
        [13, "ERROR"],
        [2, "ERROR"],
      ],
      [2, 13],
    ],
    [[[0, "error"]], []],
    [
      [
        [1, "ERROR"],
        [1, "ERROR"],
      ],
      [1, 1],
    ],
  ],
  [
    "query",
    "Decode a URL query string, preserving repeated keys and order as [key,value] pairs.",
    ["a=b", [["a", "b"]]],
    [
      "?q=red+blue&q=%26",
      [
        ["q", "red blue"],
        ["q", "&"],
      ],
    ],
    [
      "x&y=",
      [
        ["x", ""],
        ["y", ""],
      ],
    ],
    ["", []],
  ],
  [
    "headers",
    "Normalize [header,value] pairs to lowercase trimmed header names with trimmed values. Return the last value for each in order of first occurrence as pairs.",
    [[[" A", " x "]], [["a", "x"]]],
    [
      [
        ["X", "a"],
        ["Y", "b"],
        ["x", "c"],
      ],
      [
        ["x", "c"],
        ["y", "b"],
      ],
    ],
    [[["Host", " A "]], [["host", "A"]]],
    [[], []],
  ],
  [
    "backoff",
    "Map a nonnegative integer attempt number to a delay in ms, starting at 250 on attempt zero, doubling each time up to 10 seconds.",
    [0, 250],
    [4, 4000],
    [6, 10000],
    [40, 10000],
  ],
  [
    "unicode",
    "Reverse Unicode code points without splitting surrogate pairs.",
    ["abc", "cba"],
    ["a🚲", "🚲a"],
    ["🎉a🎈", "🎈a🎉"],
    ["", ""],
  ],
  [
    "versions",
    "Return the greatest version from an array of unsigned numeric major.minor.patch strings or null when empty.",
    [["1.0.0", "1.1.0"], "1.1.0"],
    [["1.9.0", "1.10.0"], "1.10.0"],
    [["2.0.0", "1.99.99"], "2.0.0"],
    [[], null],
  ],
  [
    "line-count",
    "Count nonblank lines, supporting CRLF, LF and lone CR.",
    ["a\nb", 2],
    ["a\r\n\r\nb\n", 2],
    [" \r\t", 0],
    ["a\rb", 2],
  ],
  [
    "json-pointer",
    "Encode path segments into a JSON pointer. Escape ~ as ~0 and / as ~1, prefix each segment with /.",
    [["a", "b"], "/a/b"],
    [["a/b", "~c"], "/a~1b/~0c"],
    [["", "~1"], "//~01"],
    [[], ""],
  ],
  [
    "median",
    "Return the numeric median, averaging the two middle values for even lengths and returning null for no samples.",
    [[3, 1, 2], 2],
    [[10, 3, 2, 1], 2.5],
    [[-3, 0, -1], -1],
    [[], null],
  ],
  [
    "csv-field",
    "Format one CSV field. Quote only if it contains comma, quote, CR or LF and double internal quotes.",
    ["a,b", '"a,b"'],
    ['a"b', '"a""b"'],
    ["a\rb", '"a\rb"'],
    ["abc", "abc"],
  ],
];

const js: Scenario[] = tasks.map(([id, task, ...examples]) => {
  const assertion = ([input, expected]: Example) =>
    "JSON.stringify(transform(" +
    JSON.stringify(input) +
    ")) === " +
    JSON.stringify(JSON.stringify(expected));
  return {
    id,
    task:
      "Fix transform(input) in transform.js. " +
      task +
      " Preserve the function name. Use browser JavaScript with no dependencies.",
    initial: { "transform.js": "function transform(input) { return input; }\n" },
    writable: ["transform.js"],
    examples: { example: assertion(examples[0]) },
    challenge: { boundary: assertion(examples[1]) },
    heldOut: { edge: assertion(examples[2]), additional: assertion(examples[3]) },
  };
});

// Configuration repairs use an immutable evidence file. Compare parsed documents
// against independent answers and check untouched fields recursively.
import { isDeepStrictEqual as same } from "node:util";
type Repair = [string, string, unknown, string, unknown, unknown];
const repairs: Repair[] = [
  [
    "dns",
    "Set the printer address to the only inventory address with a matching MAC.",
    {
      mac: "00:11",
      devices: [
        ["00:12", "192.0.2.8"],
        ["00:11", "192.0.2.9"],
      ],
    },
    "address",
    "192.0.2.8",
    "192.0.2.9",
  ],
  [
    "health",
    "Pick the first healthy endpoint in priority order. Only a 2xx status is healthy.",
    [
      ["alpha", 503],
      ["beta", 204],
      ["gamma", 200],
    ],
    "target",
    "alpha",
    "beta",
  ],
  [
    "quota",
    "Compute remaining storage in MiB from the byte counts.",
    { limit: 10485760, used: 3670016 },
    "freeMiB",
    0,
    6.5,
  ],
  [
    "retention",
    "Keep only the two most recent successful backup IDs, newest first.",
    [
      ["b", 5, true],
      ["a", 8, false],
      ["c", 7, true],
      ["d", 1, true],
    ],
    "keep",
    [],
    ["c", "b"],
  ],
  [
    "logs",
    "List service names with at least two ERROR lines, sorted alphabetically.",
    ["x ERROR", "y INFO", "z ERROR", "z ERROR", "y ERROR", "x ERROR"],
    "alerts",
    [],
    ["x", "z"],
  ],
  [
    "latency",
    "Compute the nearest-rank 95th percentile of observed latencies in ms.",
    [9, 4, 11, 6, 33, 5, 8, 12, 42, 1, 2, 23, 19, 10, 15, 21, 17, 3, 16, 80],
    "p95",
    80,
    42,
  ],
  [
    "route",
    "Select the next hop for 192.0.2.42 by longest matching prefix.",
    [
      ["0.0.0.0/0", "A"],
      ["192.0.2.0/24", "B"],
      ["192.0.2.128/25", "C"],
    ],
    "hop",
    "A",
    "B",
  ],
  [
    "tls",
    "Identify the certificate IDs expiring within 7 days inclusive, excluding already expired ones, in input order.",
    [
      ["a", -1],
      ["b", 0],
      ["c", 7],
      ["d", 8],
    ],
    "renew",
    [],
    ["b", "c"],
  ],
  [
    "maintenance",
    "Find the common UTC maintenance window in hours as [start,end].",
    [
      [2, 8],
      [3, 9],
      [0, 6],
    ],
    "window",
    [0, 9],
    [3, 6],
  ],
  [
    "replicas",
    "Compute the minimum whole workers for peak load with 20% additional load headroom.",
    { peak: 410, perWorker: 80 },
    "workers",
    4,
    7,
  ],
  [
    "dependencies",
    "Return all job IDs in dependency-first order. Each value lists prerequisites.",
    { test: ["build"], deploy: ["test"], build: ["install"], install: [] },
    "order",
    [],
    ["install", "build", "test", "deploy"],
  ],
  [
    "migration",
    "Map deprecated feature flags to their replacements, dropping retired ones. Keep only flags previously enabled, in order.",
    { enabled: ["A", "B", "C"], mapping: { A: "quick", B: null, C: "dark" } },
    "flags",
    ["A", "B", "C"],
    ["quick", "dark"],
  ],
];

export const libraryReferences = new Map<string, string>();
const json: Scenario[] = repairs.map(([id, task, evidence, key, original, expected]) => {
  const format = (value: unknown) =>
    JSON.stringify({ [key]: value, region: "east", options: { debug: false, limit: 0 } }, null, 2);
  libraryReferences.set(id, format(expected));
  return {
    id,
    task:
      task + " Read inventory.json and update only " + key + " in settings.json. Preserve all other fields.",
    initial: { "inventory.json": JSON.stringify(evidence), "settings.json": format(original) },
    writable: ["settings.json"],
    examples: { "valid JSON": "true" },
    challenge: { "inventory match": "true" },
    heldOut: { preservation: "true" },
    async evaluate(files, stage) {
      try {
        const obj = JSON.parse(files.get("settings.json") ?? "");
        if (
          !Object.hasOwn(obj, key) ||
          typeof obj[key] !== typeof expected ||
          Array.isArray(obj[key]) !== Array.isArray(expected)
        )
          return ["Check " + key + " type"];
        if (stage === "examples") return [];
        if (!same(obj[key], expected)) return ["Check " + key + " against inventory"];
        return stage === "heldOut" && !same(obj, JSON.parse(format(expected)))
          ? ["Unexpected changes to other settings"]
          : [];
      } catch {
        return ["Invalid settings.json"];
      }
    },
  };
});

// Exact, scoped source edits. Never invoke an interpreter on model output.
const edits = [
  ["python-range", "app.py", "def count(n):\n    return list(range(1, n))", "range(1, n)", "range(1, n + 1)"],
  [
    "python-default",
    "parse.py",
    "def parse(value=None):\n    if not value:\n        return 'missing'\n    return value",
    "if not value:",
    "if value is None:",
  ],
  [
    "python-open",
    "reader.py",
    "with open(source) as stream:\n    data = stream.read()",
    "open(source)",
    'open(source, encoding="utf-8")',
  ],
  ["powershell-literal", "paths.ps1", "param($Name)\nGet-Item -Path $Name", "-Path", "-LiteralPath"],
  [
    "powershell-json",
    "export.ps1",
    "param($Object)\n$Object | ConvertTo-Json -Depth 2",
    "-Depth 2",
    "-Depth 8",
  ],
  ["shell-quote", "show.sh", '#!/bin/sh\nprintf "%s\\n" $value', "$value", '"$value"'],
  ["typescript-null", "display.ts", "function display(n?: number) { return n || 10 }", "n || 10", "n ?? 10"],
  [
    "typescript-type",
    "config.ts",
    "export interface Config { tags: string[] }",
    "tags: string[]",
    "readonly tags: readonly string[]",
  ],
  [
    "sql-null",
    "report.sql",
    "SELECT id FROM tasks WHERE done = NULL ORDER BY id;",
    "done = NULL",
    "done IS NULL",
  ],
];
const patches: Scenario[] = edits.map(([id, name, source, before, after]) => {
  const expected = source.replace(before, after) + "\n";
  libraryReferences.set(id, expected);
  return {
    id,
    task:
      "In " +
      name +
      " replace exactly " +
      JSON.stringify(before) +
      " with " +
      JSON.stringify(after) +
      ". Retain all other bytes including the final newline.",
    initial: { [name]: source + "\n" },
    writable: [name],
    examples: { replacement: "true" },
    challenge: { position: "true" },
    heldOut: { preservation: "true" },
    async evaluate(files, stage) {
      const s = files.get(name) ?? "";
      if (!s.includes(after)) return ["Requested replacement missing"];
      if (stage !== "examples" && s.indexOf(after) !== expected.indexOf(after)) return ["Wrong position"];
      return stage === "heldOut" && s !== expected ? ["Unrelated edits or changed line endings"] : [];
    },
  };
});
export const library = [...js, ...json, ...patches];
