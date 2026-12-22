import { isDeepStrictEqual } from "node:util";
import { redact, sensitiveField } from "./redact.js";

function seriesShape(want: unknown, actual: unknown) {
  if (
    !Array.isArray(want) ||
    !Array.isArray(actual) ||
    !want.length ||
    !actual.length ||
    want.length > 5000 ||
    actual.length > 5000
  )
    return "";
  const point = (row: unknown) =>
    Array.isArray(row) && row.length === 2 && typeof row[0] === "string" && typeof row[1] === "number";
  if (!want.every(point) || !actual.every(point)) return "";
  const keys = new Set(want.map((row) => row[0]));
  const distinct = new Set(actual.map((row) => row[0]));
  if (keys.size !== want.length || distinct.size === actual.length) return "";
  return (
    ". Expected " +
    want.length +
    " unique keys. Observed " +
    actual.length +
    " points with " +
    distinct.size +
    " distinct keys. Check grouping before rendering."
  );
}

// Compact an observed mismatch, never infer a missing value or a pass.
// Callers supply JSON. Keep missing, null and type changes distinct.
export function difference(expected: unknown, observed: unknown) {
  if (isDeepStrictEqual(expected, observed)) return;
  const shape = seriesShape(expected, observed);
  let field = "$";
  for (let depth = 0; depth < 10; depth++) {
    if (Array.isArray(expected) && Array.isArray(observed)) {
      const actual = observed;
      const i = expected.findIndex((v, i) => !isDeepStrictEqual(v, actual[i]));
      if (i === -1) {
        field += ".length";
        expected = expected.length;
        observed = observed.length;
        break;
      }
      field += "[" + i + "]";
      expected = expected[i];
      observed = actual[i];
    } else if (
      typeof expected === "object" &&
      expected !== null &&
      !Array.isArray(expected) &&
      typeof observed === "object" &&
      observed !== null &&
      !Array.isArray(observed)
    ) {
      const a = expected as Record<string, unknown>,
        b = observed as Record<string, unknown>;
      const key = [...Object.keys(a), ...Object.keys(b)].find(
        (k) => !Object.hasOwn(a, k) || !Object.hasOwn(b, k) || !isDeepStrictEqual(a[k], b[k]),
      );
      if (!key) break;
      if (/authorization|cookie|secret|password|token|api[_-]?key/i.test(key))
        return "Sensitive field mismatch (values withheld)";
      field += /^[A-Za-z_]\w*$/.test(key) ? "." + key : "[" + JSON.stringify(key.slice(0, 60)) + "]";
      expected = Object.hasOwn(a, key) ? a[key] : undefined;
      observed = Object.hasOwn(b, key) ? b[key] : undefined;
    } else break;
  }
  const format = (v: unknown) => {
    if (
      Array.isArray(expected) !== Array.isArray(observed) &&
      expected &&
      observed &&
      typeof expected === "object" &&
      typeof observed === "object" &&
      v &&
      typeof v === "object"
    ) {
      if (Array.isArray(v)) return "array of length " + v.length;
      const keys = Object.entries(v)
        .slice(0, 6)
        .map(([key, value]) => {
          if (sensitiveField(key) || !/^[a-zA-Z_]\w{0,50}$/.test(key)) return "[withheld]";
          return key + (Array.isArray(value) ? " (array of length " + value.length + ")" : "");
        });
      return "object with fields [" + keys.join(", ") + "]";
    }
    if (v === undefined) return "<missing>";
    if (typeof v === "number" && !Number.isFinite(v)) return String(v);
    if (Object.is(v, -0)) return "-0";
    if (typeof v === "bigint") return String(v) + "n";
    return redact(JSON.stringify(v, (key, value) => (sensitiveField(key) ? "[redacted]" : value))).slice(
      0,
      170,
    );
  };
  return (
    redact(field.slice(0, 160)) + " expected " + format(expected) + " observed " + format(observed) + shape
  );
}

export function diagnosticDifference(text: string) {
  // Single-line structured test reporters only, no code or expression evaluation.
  for (const line of text.slice(0, 32000).split(/\r?\n/).slice(0, 80)) {
    if (!line.trimStart().startsWith("{")) continue;
    try {
      const row = JSON.parse(line);
      if (Object.hasOwn(row, "expected") && Object.hasOwn(row, "actual")) {
        const detail = difference(row.expected, row.actual);
        if (detail) return detail;
      }
    } catch {
      /* free-form diagnostics are passed through */
    }
  }
}
