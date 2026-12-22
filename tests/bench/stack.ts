import { isDeepStrictEqual } from "node:util";
import { difference } from "../../src/tools/difference.js";
import { observe } from "./stackGrade.js";
import { version } from "../../src/tools/files.js";
import type { Scenario } from "./cases.js";

type Vector = [unknown, unknown];
type Spec = {
  id: string;
  task: string;
  file: string;
  bad: string;
  good: string;
  vectors: Vector[];
};
const specs: Spec[] = [];
const fixtures = ["examples", "challenge", "heldOut"] as const;
const add = (id: string, task: string, bad: string, good: string, vectors: Vector[], file = "solution.js") =>
  specs.push({ id, task, bad, good, vectors, file });
const identity = "function solve(x){return x}";
add(
  "rest-list",
  "Implement solve({rows,after}) returning up to two rows with numeric id > after, sorted ascending. Preserve inputs.",
  identity,
  "function solve(x){return x.rows.filter(r=>r.id>x.after).sort((a,b)=>a.id-b.id).slice(0,2)}",
  [
    [{ rows: [{ id: 3 }, { id: 1 }, { id: 2 }], after: 0 }, [{ id: 1 }, { id: 2 }]],
    [{ rows: [{ id: 5 }], after: 5 }, []],
    [{ rows: [{ id: 12 }, { id: 3 }, { id: 10 }], after: 3 }, [{ id: 10 }, { id: 12 }]],
  ],
);
add(
  "rest-detail",
  "Fix solve({method,id,rows}) returning [status,body]. Only GET, only canonical positive integer string ids matching numeric id. Otherwise [405,null] for wrong method or [404,null] for missing or invalid.",
  "function solve(x){return [200,x.rows[0]]}",
  "function solve(x){if(x.method!=='GET')return [405,null];const r=x.rows.find(r=>String(r.id)===x.id&&r.id>0);return r?[200,r]:[404,null]}",
  [
    [{ method: "GET", id: "2", rows: [{ id: 1 }, { id: 2 }] }, [200, { id: 2 }]],
    [{ method: "GET", id: "02", rows: [{ id: 2 }] }, [404, null]],
    [{ method: "POST", id: "2", rows: [] }, [405, null]],
  ],
);
add(
  "scrape-directory",
  "Implement solve(html) extracting all a.item links from a recorded fragment. Resolve href relative to https://demo.invalid/docs/, same origin only, strip fragments, deduplicate in order, skip missing href.",
  identity,
  "function solve(html){let d=new DOMParser().parseFromString(html,'text/html');return Array.from(new Set(Array.from(d.querySelectorAll('a.item[href]'),a=>{let u=new URL(a.getAttribute('href'),'https://demo.invalid/docs/');u.hash='';return u}).filter(u=>u.origin==='https://demo.invalid').map(u=>u.href)))}",
  [
    ['<a class=item href="one">1</a>', ["https://demo.invalid/docs/one"]],
    ['<a class=item href="//away.invalid">2</a><a class=item>No link</a>', []],
    [
      '<a class=item href="/a#id">a</a><a class=item href="/a">b</a><a href="/b">b</a>',
      ["https://demo.invalid/a"],
    ],
  ],
);
add(
  "scrape-pages",
  "Fix solve(pages) returning unique numeric ids in first-seen order. Start at key 'start', follow .next while present. Each page has ids. Stop on a repeat, missing page or status 429. No requests.",
  "function solve(p){return p.start.ids}",
  "function solve(p){let k='start',seen=new Set(),out=new Set();while(k&&p[k]&&!seen.has(k)&&p[k].status!==429){seen.add(k);p[k].ids.forEach(i=>out.add(i));k=p[k].next}return [...out]}",
  [
    [{ start: { ids: [1], next: "b" }, b: { ids: [1, 2], next: "start" } }, [1, 2]],
    [{ start: { ids: [3], status: 429 } }, []],
    [{ start: { ids: [9, 9, 2], next: "missing" } }, [9, 2]],
  ],
);
add(
  "chart-series",
  "Implement solve({days,rows}) returning daily totals aligned to ISO YYYY-MM-DD days. Rows are [ISO timestamp with offset, number]. Use UTC, preserve zero, null for missing.",
  identity,
  "function solve({days,rows}){return days.map(d=>{const vs=rows.filter(r=>new Date(r[0]).toISOString().slice(0,10)===d);return vs.length?vs.reduce((s,r)=>s+r[1],0):null})}",
  [
    [{ days: ["2026-01-01", "2026-01-02"], rows: [["2026-01-01T00:00:00Z", 0]] }, [0, null]],
    [{ days: ["2026-01-01"], rows: [["2026-01-02T00:30:00+01:00", 4]] }, [4]],
    [
      {
        days: ["2026-01-03"],
        rows: [
          ["2026-01-03T11:00:00Z", 1],
          ["2026-01-03T23:00:00Z", 3],
        ],
      },
      [4],
    ],
  ],
);
add(
  "chart-scale",
  "Fix solve(series) returning [minimum,maximum] of finite values including zero in the extent. Ignore nonnumbers. If both ends are zero use [0,1].",
  "function solve(a){return [0,Math.max(...a)]}",
  "function solve(a){a=a.filter(Number.isFinite);const l=Math.min(0,...a),h=Math.max(0,...a);return [l,h||(!l?1:0)]}",
  [
    [
      [-4, 1],
      [-4, 1],
    ],
    [
      [0, null],
      [0, 1],
    ],
    [
      ["9", -3, null],
      [-3, 0],
    ],
  ],
);
add(
  "clerk-session",
  "Implement solve({session,org,now}) on synthetic already verified claims. Return userId only for matching orgId, expiry exp strictly after now, otherwise null. Session may be null.",
  identity,
  "function solve({session:s,org,now}){return s&&s.orgId===org&&s.exp>now?s.userId:null}",
  [
    [{ session: { userId: "u", orgId: "a", exp: 2 }, org: "a", now: 1 }, "u"],
    [{ session: { userId: "u", orgId: "a", exp: 1 }, org: "a", now: 1 }, null],
    [{ session: null, org: "b", now: 2 }, null],
    [{ session: { userId: "u", orgId: "a", exp: 2 }, org: "b", now: 1 }, null],
  ],
);
add(
  "clerk-tenant",
  "Fix solve({session,rows,requestedOrg}) returning rows owned by verified session.orgId only, ignoring client requestedOrg. No session or missing org means [].",
  "function solve(x){return x.rows.filter(r=>r.org===x.requestedOrg)}",
  "function solve(x){return x.rows.filter(r=>x.session?.orgId&&r.org===x.session.orgId)}",
  [
    [{ session: { orgId: "a" }, rows: [{ org: "b" }, { org: "a" }], requestedOrg: "b" }, [{ org: "a" }]],
    [{ session: null, rows: [{ org: "c" }], requestedOrg: "c" }, []],
    [{ session: {}, rows: [{}] }, []],
  ],
);
add(
  "stripe-events",
  "Simulated subscription events only. Implement solve(events) returning active boolean from the latest verified event by created timestamp. Ignore duplicate id after its first verified occurrence. Only status active grants access, default false.",
  identity,
  "function solve(es){let seen=new Set(),last;for(const e of es)if(e.verified&&!seen.has(e.id)){seen.add(e.id);if(!last||last.created<e.created)last=e}return last?.status==='active'}",
  [
    [[{ id: "1", created: 2, status: "active", verified: true }], true],
    [
      [
        { id: "2", created: 3, status: "canceled", verified: true },
        { id: "1", created: 2, status: "active", verified: true },
      ],
      false,
    ],
    [[{ id: "3", created: 1, status: "active", verified: false }], false],
    [
      [
        { id: "4", created: 1, status: "active", verified: true },
        { id: "4", created: 2, status: "canceled", verified: true },
      ],
      true,
    ],
  ],
);
add(
  "stripe-price",
  "Fix solve({catalog,sku,qty,amount}) returning simulated integer total in cents from trusted catalog own key, never client amount. Unknown sku or non-integer qty outside 1..10 returns null. No payments.",
  "function solve(x){return x.amount}",
  "function solve({catalog,sku,qty}){return Object.hasOwn(catalog,sku)&&Number.isInteger(qty)&&qty>=1&&qty<=10?catalog[sku]*qty:null}",
  [
    [{ catalog: { a: 125 }, sku: "a", qty: 3, amount: 1 }, 375],
    [{ catalog: {}, sku: "__proto__", qty: 1 }, null],
    [{ catalog: { b: 3 }, sku: "b", qty: 11 }, null],
    [{ catalog: { b: 3 }, sku: "b", qty: 2.5 }, null],
  ],
);
const sql = "Table visits(org text, n integer nullable). Return a single SELECT query. ";
add(
  "postgres-totals",
  sql + "Group by org, sum n, use 0 for null groups. Sort by org ascending. Return org and total.",
  "select org,n from visits",
  "select org,coalesce(sum(n),0) from visits group by org order by org",
  [
    [
      [
        ["a", 2],
        ["a", 1],
      ],
      [["a", 3]],
    ],
    [[["z", null]], [["z", 0]]],
    [
      [
        ["t", 0],
        ["h", 1],
      ],
      [
        ["h", 1],
        ["t", 0],
      ],
    ],
  ],
  "report.sql",
);
add(
  "postgres-rank",
  sql +
    "Fix highest non-null n per org. Omit null-only groups and keep ties once. Sort descending by n then ascending by org.",
  "select org,n from visits order by n desc",
  "select org,max(n) from visits where n is not null group by org order by 2 desc,1",
  [
    [
      [
        ["a", 2],
        ["b", null],
      ],
      [["a", 2]],
    ],
    [
      [
        ["a", 1],
        ["a", 1],
      ],
      [["a", 1]],
    ],
    [
      [
        ["z", 3],
        ["a", 3],
        ["c", 5],
      ],
      [
        ["c", 5],
        ["a", 3],
        ["z", 3],
      ],
    ],
  ],
  "report.sql",
);
const py = "Django view solve(request) using django.http.JsonResponse, no database. ";
add(
  "django-search",
  py +
    "Read query param q, strip whitespace, return JSON {q:value} or {error:'required'} status 400 if missing/blank.",
  "def solve(request): return None",
  "from django.http import JsonResponse\ndef solve(request):\n q=request.GET.get('q','').strip()\n return JsonResponse({'q':q}) if q else JsonResponse({'error':'required'},status=400)",
  [
    [{ q: " q " }, [200, { q: "q" }]],
    [{}, [400, { error: "required" }]],
    [{ q: "   " }, [400, { error: "required" }]],
  ],
  "view.py",
);
add(
  "django-verb",
  py + "Accept POST only. All others return 405 JSON {error:'method'}. POST returns 201 JSON {saved:true}.",
  "from django.http import JsonResponse\ndef solve(request): return JsonResponse({})",
  "from django.http import JsonResponse\ndef solve(request): return JsonResponse({'saved':True},status=201) if request.method=='POST' else JsonResponse({'error':'method'},status=405)",
  [
    ["GET", [405, { error: "method" }]],
    ["POST", [201, { saved: true }]],
    ["DELETE", [405, { error: "method" }]],
  ],
  "view.py",
);
const next =
  "Next.js App Router. Export async function GET(request) in route.mjs using native Response.json and request.nextUrl.searchParams. ";
add(
  "next-filter",
  next + "Return {tag:...} for query param tag, trimmed and lowercased. Absent or blank uses all.",
  "export function GET(){}",
  "export async function GET(r){return Response.json({tag:r.nextUrl.searchParams.get('tag')?.trim().toLowerCase()||'all'})}",
  [
    ["?tag=Test", [200, { tag: "test" }, ""]],
    ["", [200, { tag: "all" }, ""]],
    ["?tag=%20", [200, { tag: "all" }, ""]],
  ],
  "route.mjs",
);
add(
  "next-private",
  next +
    "Require nonempty id query parameter, return {id} or 400 {error:'missing'}. Set Cache-Control to private, no-store on all responses.",
  "export async function GET(){return Response.json({})}",
  "export async function GET(r){let id=r.nextUrl.searchParams.get('id');return Response.json(id?{id}:{error:'missing'},{status:id?200:400,headers:{'Cache-Control':'private, no-store'}})}",
  [
    ["?id=1", [200, { id: "1" }, "private, no-store"]],
    ["", [400, { error: "missing" }, "private, no-store"]],
    ["?id=x%2By", [200, { id: "x+y" }, "private, no-store"]],
  ],
  "route.mjs",
);
add(
  "ui-form",
  "Create index.html with main, one h1, a search form, label associated to a search input and visible submit button. Inline CSS allowed, no scripts. Fit 390px.",
  "<main>Search</main>",
  '<main><h1>Search releases</h1><form><label for="q">Term</label><input id="q" type="search"><button type="submit">Search</button></form></main>',
  [
    [390, true],
    [768, true],
    [1440, true],
  ],
  "index.html",
);
add(
  "ui-overflow",
  "Repair index.html. Keep main and exactly three article cards. Inline CSS only. Stack vertically at 390px, one row at 768px and above. No horizontal overflow.",
  '<main style="display:flex;width:1200px"><article>A</article><article>B</article><article>C</article></main>',
  "<style>main{display:grid}@media(min-width:768px){main{grid-template-columns:repeat(3,1fr)}}</style><main><article>A</article><article>B</article><article>C</article></main>",
  [
    [390, true],
    [768, true],
    [1440, true],
  ],
  "index.html",
);

export const stackCases: Scenario[] = specs.map(({ id, file, task, bad, vectors }) => ({
  revision: version(JSON.stringify(vectors) + String(observe)),
  id,
  task:
    task +
    " Edit only " +
    file +
    (file === "solution.js" ? ". Classic browser JS, define global solve(x) and preserve its input." : "."),
  initial: { [file]: bad },
  writable: [file],
  examples: { behavior: "true" },
  challenge: { alternate: "true" },
  heldOut: { unseen: "true" },
  async evaluate(files, stage, signal) {
    const source = files.get(file);
    if (!source) return ["Missing " + file];
    for (const [input, expected] of vectors.slice(
      fixtures.indexOf(stage),
      stage === "heldOut" ? undefined : fixtures.indexOf(stage) + 1,
    )) {
      try {
        const result = await observe(file, source, input, signal, id);
        if (!isDeepStrictEqual(result, expected))
          return [
            stage === "heldOut"
              ? "Unseen input failed"
              : ("For " + JSON.stringify(input).slice(0, 230) + " " + difference(expected, result)).slice(
                  0,
                  500,
                ),
          ];
      } catch (e) {
        signal?.throwIfAborted();
        if (/Lab unavailable|browserType.launch|Executable doesn't exist/.test(String(e))) throw e;
        return [String(e).slice(-420)];
      }
    }
    return [];
  },
}));
export const stackControls = new Map(specs.map((s) => [s.id, new Map([[s.file, s.good]])]));
