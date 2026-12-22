import { readFileSync } from "node:fs";
import { difference } from "../../src/tools/difference.js";
import { isolated } from "../../src/tools/lab.js";
import { pg } from "../../src/tools/fixtureDb.js";
import { client, css, ingest, layout, page, panel, rows, upgrade } from "./project.js";
import type { Scenario, Stage } from "../bench/cases.js";
import { version } from "../../src/tools/files.js";
import { redact } from "../../src/tools/redact.js";

const program =
  pg +
  `
data=json.load(sys.stdin)
exec(compile(data.pop("runner"),"fixture.py","exec"))
`;
const runner = readFileSync(new URL("./fixture.py", import.meta.url), "utf8");
const browser = readFileSync(new URL("./journey.cjs", import.meta.url), "utf8");
type Project = "releases" | "stock";
const shared = { "app/page.jsx": page, "app/layout.jsx": layout };
export function reference(project: Project) {
  return {
    ...shared,
    "app/Panel.jsx": panel,
    "app/view.css": css,
    "app/client.js": client,
    "service.py": (project === "releases" ? ingest : upgrade) + rows,
  };
}
function samples(stage: Stage, project: Project) {
  const alt = stage === "heldOut";
  const year = alt ? 2024 : stage === "challenge" ? 2023 : 2025;
  const day = (d: number) => year + "-03-0" + d;
  const after = day(3);
  const seed =
    project === "releases"
      ? [alt ? "bridge-labs-very-long-release-name-no-spaces-042" : "r02", "lib", "ui", "core", "a07"]
      : [alt ? "inventory-aisle-12-industrial-precision-tools" : "ST-3", "kit", "hood", "brush", "shelf"];
  const old = seed.map((code, i) => ({
    code,
    source: i === 1 ? "tools" : "web",
    day: day([1, 4, 3, 3, 2][i]),
    units: [2, 0, null, 14, 5][i],
  }));
  const pages = [old.filter((r) => r.source === "web"), old.filter((r) => r.source === "tools")];
  const changed = [[{ ...old[4], day: day(5) }]];
  const expected = old.map(({ units, ...r }, i) => ({
    ...r,
    day: project === "releases" && i === 4 ? day(5) : r.day,
    units: project === "releases" ? null : (units ?? 0),
  }));
  return { old, after, pages, changed, expected, zone: alt ? "America/Phoenix" : "Asia/Tokyo" };
}
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
export async function exercise(
  project: Project,
  files: ReadonlyMap<string, string>,
  stage: Stage,
  signal?: AbortSignal,
  capture = false,
  step?: "service" | "client",
) {
  const full = stage !== "examples";
  const { expected, ...input } = samples(stage, project);
  const bundle = Object.fromEntries(Object.keys(reference(project)).map((k) => [k, files.get(k) ?? ""]));
  const observation = JSON.parse(
    await isolated(
      program,
      { runner, browser, project, full, files: bundle, capture, client: step === "client", ...input },
      signal,
      170000,
      3500000,
    ),
  );
  const issues: string[] = [];
  const check = (label: string, value: unknown, want: unknown) => {
    const mismatch = difference(want, value);
    if (mismatch) issues.push(label + " " + mismatch);
  };
  const db = (records: typeof expected) =>
    [...records].sort((a, b) => compare(a.code, b.code)).map((r) => [r.code, r.source, r.day, r.units]);
  check(
    "service.py database rows after import/upgrade (code, source, day, units)",
    observation.records,
    db(expected),
  );
  if (project === "releases" && issues.length) {
    issues[0] +=
      ". Reproduce with ingest(Record, " +
      JSON.stringify(input.changed) +
      "). CONTRACT.md limits imported fields to code, source and day. Check the stored record before serialization.";
  }
  if (project === "stock") {
    check("transaction", observation.upgraded, db(expected));
    check("rollback", observation.rolledBack, db(input.old));
  }
  check("query plan", observation.plan, true);
  check(
    "permissions, checkout, replay, rollback and delayed events",
    observation.statuses,
    [
      401, 401, 403, 400, 400, 405, 404, 900, 403, 403, 503, 403, 200, 200, 200, 200, 403, 200, 403, 200, 403,
      200,
    ],
  );
  check("unique deliveries", observation.deliveries, 5);
  const all = expected.sort((a, b) => compare(a.day, b.day) || compare(a.code, b.code));
  const web = all.filter((x) => x.source === "web"),
    tools = all.filter((x) => x.source === "tools");
  const filtered = (rows: typeof all) => rows.filter((x) => x.day >= input.after);
  const api = (key: string, items: typeof all) => {
    const [status, body, queries] = observation[key];
    check("GET " + key, [status, body], [200, { items }]);
    if (!Number.isInteger(queries) || queries > 3) issues.push("Too many queries for " + key);
  };
  api("first", web.slice(0, 2));
  api("more", web.slice(2, 4));
  api("other", tools);
  api("date", filtered(web).slice(0, 2));
  api("export", web);
  if (!(observation.growth <= 3)) issues.push("Query count grows with input");
  if (step === "client") {
    const before = [1, 2, 3].map((n) => ({
      day: "2025-01-0" + n,
      code: "A" + n,
      source: "web",
      units: null,
    }));
    const filtered = [{ day: "2025-01-04", code: "B", source: "tools", units: 0 }];
    const prior = issues.length;
    check(
      'app/client.js public exports: before=await load(""), await watch(), after=await load(""), filtered=await load("2025-01-04"), 503 rejection. Paginated response mismatch',
      observation.client,
      {
        before,
        after: [...before, ...filtered],
        filtered,
        rejected: true,
      },
    );
    if (issues.length > prior)
      issues[prior] +=
        ". Requests in order (page size 2): " + redact(observation.trace.join(", ")).slice(0, 360);
  }
  if (full) {
    const ui = observation.browser;
    if (ui.failure) issues.push(redact(String(ui.failure)).slice(0, 850));
    // Show earlier mismatches on partial journeys. Unreached steps are already
    // covered by the terminal failure. A successful run must supply every field.
    const rendered = (label: string, actual: unknown, expected: unknown) => {
      if (!ui.failure || actual !== undefined) check(label, actual, expected);
    };
    const table = (rows: typeof all) => rows.map((r) => [r.day, r.code, r.source, String(r.units ?? "-")]);
    const counts = (rows: typeof all) =>
      [...new Set(rows.map((x) => x.day))].map((d) => [d, rows.filter((x) => x.day === d).length]);
    rendered("browser errors", ui.errors, []);
    rendered("page access", ui.denied, [true, true]);
    rendered("deep link table", ui.deep, table(filtered(web)));
    rendered("reset via keyboard", ui.before, table(web));
    rendered("focus", ui.focus, true);
    rendered("chart record count per distinct day [data-day,data-count]", ui.chart, counts(web));
    rendered("fits viewport [390,768,1440,320]", ui.widths, [true, true, true, true]);
    rendered("empty", ui.empty, 0);
    rendered("watch saves", ui.after, table(all));
    rendered("new chart record count per distinct day [data-day,data-count]", ui.changedChart, counts(all));
    rendered("retry", ui.retry, table(filtered(all)));
    rendered("refresh", ui.reload, table(all));
    rendered("filtered export", ui.exported, { items: filtered(all) });
    rendered("second organization", ui.other, table(tools));
    if (!ui.failure || ui.after !== undefined) {
      api("persisted", all);
      api("isolated", tools);
    }
  }
  return { issues, images: observation.browser?.images as Record<string, string> | undefined };
}

const contract = `Django 5.2.11, PostgreSQL 16. service.py exports plain Python functions taking injected Django model classes (no local model imports).
Record: code unique string, day DateField, source string, units nullable integer. Watch: org and source strings. Delivery: org string, seq integer, active boolean, verified unique events only.
rows(Record, Watch, org, after) returns a sliceable queryset of dictionaries exactly day,code,source,units for watched sources of this org. after is inclusive date or None. Sort day then code ascending. At most 3 queries. 
granted(Delivery, org) returns bool for most recent event by highest seq in that org, default false. API verifies synthetic sessions, signatures and roles, writes deliveries atomically, calls granted for export and rows for listing. No actual providers.
Next 15.5.31, React 19.2.4. Relative browser fetch GET /api/list?after=YYYY-MM-DD&page=1 returns {items:[{day,code,source,units}]} two per page, empty after means all. Read pages until fewer than two. POST /api/watch adds source tools for current org. Both throw on non-OK. No caching. /api/export?after=... downloads JSON for current filter. All requests stay inside the test environment.`;
const docsA =
  contract +
  `
ingest(Record, pages) atomically imports lists of lists of dicts with code,day (ISO),source, ignores extras, updates by code on replay (also concurrent). Roll back the whole batch on invalid dates.
app/client.js named exports async load(after) returning all items and watch() doing POST. app/Panel.jsx default client component Panel({initial}) where initial is the since date string. Import your own ./view.css. Render a responsive release monitor with accessible chart and table. 
Use exact visible labels. Auto-load on mount. Date input labeled Since, buttons Apply (allow empty reset) and Watch tools (save then refetch). Link Export uses current date filter. Show Loading during fetch, No results for empty, Retry button on failure. Chart: one visible bar per returned day in ascending order with data-day="YYYY-MM-DD" and data-count equal to number of records that day. Show units and dates clearly. Table tbody rows with 4 cells: ISO day, code, source, units (dash - for null). At 320px even very long codes must wrap. No external assets.`;
const docsB =
  contract +
  `
upgrade(Record) runs before making units NOT NULL on legacy stock. Existing unknown quantities mean zero. Preserve all other values. Idempotent. load(after) fetches the full list and watch() saves before refresh. UI conventions in Panel.jsx must remain unchanged.`;
const paths = ["service.py", "app/client.js", "app/Panel.jsx", "app/view.css"];
const broken = {
  ...shared,
  "app/Panel.jsx": panel.replace("Watchlist", "Stock ledger"),
  "app/view.css": css.replaceAll("#15564b", "#364286"),
  "NOTES.md": "Unrelated draft. Keep unchanged.",
  "service.py":
    upgrade.replace("units__isnull=True", "units__isnull=False") +
    rows.replace("filter(org=org).values", "all().values"),
  "app/client.js":
    "let cache;\n" +
    client
      .replace("const out=[]", "if(cache)return cache; const out=[]")
      .replace("const {items}", "const {rows:items}")
      .replace("return out;", "return cache=out;"),
};
const make = (project: Project): Scenario => {
  const a = project === "releases";
  const initial: Record<string, string> = a
    ? { ...shared, "CONTRACT.md": docsA }
    : { ...broken, "CONTRACT.md": docsB };
  const writable = a ? paths : paths.slice(0, 2);
  return {
    id: "journey-" + project,
    revision: journeyRevision,
    resumeAfterCheck: !a,
    task: a
      ? "Build a Next.js release dashboard and Django service from scratch per CONTRACT.md. Implement all four writable files. Include paginated data, importer, organization isolation, simulated subscription access, responsive chart and export. Read the contract first."
      : "Repair this stock dashboard. The upgrade fails on legacy rows, other organizations' records sometimes appear, the list fails to load and refreshing after Watch tools can show stale data. Read CONTRACT.md. Preserve unrelated work.",
    initial,
    writable,
    milestones: (["service", "client"] as const).map((step, i) => ({
      label: i
        ? "app/client.js GET pages -> POST -> refresh -> error handling"
        : "service.py database -> organization scope -> HTTP rows and export permissions",
      async check(files, signal) {
        if (!files.get(paths[i])?.trim()) return ["Implement " + paths[i] + " per CONTRACT.md first"];
        try {
          const { issues } = await exercise(project, files, "examples", signal, false, step);
          return issues.slice(0, 3);
        } catch (e) {
          signal?.throwIfAborted();
          return [redact(String(e)).slice(-850)];
        }
      },
    })),
    examples: { "disposable PostgreSQL, Django HTTP and client contracts with synthetic records": "true" },
    challenge: {
      "offline Next production build and browser journey with simulated identity and billing": "true",
    },
    heldOut: { changed_data: "true" },
    async evaluate(files, stage, signal) {
      for (const [name, content] of Object.entries(initial))
        if (!writable.includes(name) && files.get(name) !== content) return ["Unrelated file changed"];
      const missing = writable.filter((n) => !files.get(n)?.trim());
      if (missing.length) return ["Missing " + missing.join(", ")];
      try {
        const capture = stage === "heldOut" ? this.capture : undefined;
        const result = await exercise(
          project,
          files,
          stage,
          signal,
          !!capture,
          stage === "examples" ? "client" : undefined,
        );
        if (capture && result.images) await capture(result.images);
        return result.issues.slice(0, 3);
      } catch (e) {
        signal?.throwIfAborted();
        if (/Lab unavailable|lab cleanup|docker:/.test(String(e))) throw e;
        return [redact(String(e)).slice(-850)];
      }
    },
  };
};
export const journeyRevision = version(runner + browser + String(samples) + String(exercise));
export const journeys = [make("releases"), make("stock")];
