import { isolated } from "../../src/tools/lab.js";
import { pg } from "../../src/tools/fixtureDb.js";
import { inBrowser } from "./browser.js";

const sql =
  pg +
  `
data=json.load(sys.stdin)
conn=connect()
conn.execute('create table visits(org text, n integer)')
with conn.cursor() as cursor:
    cursor.executemany('insert into visits values (%s,%s)',data['input'])
conn.execute('set default_transaction_read_only=on')
print(json.dumps(conn.execute(data['source'],prepare=True).fetchmany(100),default=float))
`;
const django = `
import json,sys,django
from django.conf import settings
settings.configure(SECRET_KEY='fixture-only',ALLOWED_HOSTS=['testserver'],ROOT_URLCONF=__name__)
django.setup()
from django.test import RequestFactory
d=json.load(sys.stdin)
scope={}
exec(d['source'],scope)
x=d['input']
request=RequestFactory().get('/',x) if isinstance(x,dict) else RequestFactory().generic(x,'/')
result=scope['solve'](request)
print(json.dumps([result.status_code,json.loads(result.content)]))
`;
const route = `
import sys,json,subprocess,pathlib
data=json.load(sys.stdin)
pathlib.Path('route.mjs').write_text(data['source'])
process=subprocess.run(['node','--input-type=module','-e',"""
import {NextRequest} from '/opt/lab/node_modules/next/server.js'
import {GET} from './route.mjs'
let response=await GET(new NextRequest('http://fixture.invalid/'+process.argv[1]))
console.log(JSON.stringify([response.status,await response.json(),response.headers.get('cache-control')||'']))
""",data['input']],capture_output=True,text=True)
if process.returncode:
    lines=process.stderr.splitlines()
    errors=[line for line in lines if line.partition(':')[0].endswith('Error')]
    raise SystemExit((errors[0] if errors else process.stderr.strip() or 'Route evaluation failed')[:400])
print(process.stdout)
`;
export async function observe(
  file: string,
  source: string,
  input: unknown,
  signal?: AbortSignal,
  task?: string,
) {
  const program = file.endsWith(".sql")
    ? sql
    : file.endsWith(".py")
      ? django
      : file.endsWith(".mjs")
        ? route
        : undefined;
  if (program) return JSON.parse(await isolated(program, { source, input }, signal, 20000));
  if (file === "index.html") {
    return inBrowser(
      new Map([[file, source]]),
      async (page) =>
        page.evaluate((task) => {
          if (document.querySelector("script")) return "Remove scripts for this static HTML task";
          const main = document.querySelector("main");
          if (!main) return "Missing main";
          if (document.documentElement.scrollWidth > innerWidth)
            return (
              "Document width " +
              document.documentElement.scrollWidth +
              " exceeds viewport " +
              innerWidth +
              ". Body margin " +
              getComputedStyle(document.body).margin +
              ", main width " +
              getComputedStyle(main).width +
              ", box sizing " +
              getComputedStyle(main).boxSizing +
              ". Fit the available parent width."
            );
          const cards = Array.from(main.querySelectorAll("article"), (n) => n.getBoundingClientRect());
          if (task === "ui-overflow") {
            if (cards.length !== 3) return "Expected 3 articles in main, found " + cards.length;
            const vertical = cards.slice(1).every((r, i) => r.top >= cards[i].bottom);
            const horizontal = cards
              .slice(1)
              .every((r, i) => r.left >= cards[i].right && r.top === cards[i].top);
            const style = getComputedStyle(main);
            return (
              (cards.every((r) => r.width > 0 && r.height > 0 && r.x >= 0 && r.right <= innerWidth + 0.5) &&
                (innerWidth < 768 ? vertical : horizontal)) || {
                viewport: innerWidth,
                expectedLayout: innerWidth < 768 ? "stack vertically" : "one row",
                actualLayout: vertical ? "stack vertically" : horizontal ? "one row" : "mixed or overlapping",
                display: style.display,
                columns: style.gridTemplateColumns.slice(0, 80),
                direction: style.flexDirection,
                articleBounds: cards.map((r) => [r.x, r.y, r.width, r.height]),
                available: main.clientWidth,
                gap: style.columnGap,
              }
            );
          }
          const field = main.querySelector<HTMLInputElement>("form input[type=search]");
          if (document.querySelectorAll("h1").length !== 1) return "Expected exactly one h1";
          const dom = {
            visible(el: HTMLElement) {
              return (
                el.offsetWidth > 0 &&
                el.offsetHeight > 0 &&
                el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
              );
            },
          };
          if (!field?.form || !dom.visible(field) || field.matches(":disabled") || !field.labels?.length)
            return "Associate a label with a visible input type=search inside the main form";
          const controls = Array.from(field.form.elements).filter(
            (el): el is HTMLInputElement | HTMLButtonElement =>
              el instanceof HTMLInputElement || el instanceof HTMLButtonElement,
          );
          const submit = controls.find(
            (el) =>
              el.type === "submit" &&
              dom.visible(el) &&
              !el.matches(":disabled") &&
              (el instanceof HTMLInputElement
                ? (el.getAttribute("value") ?? "Submit")
                : el.textContent
              )?.trim(),
          );
          if (!submit)
            return (
              "Expected a visible, enabled submit button in the form. Observed " +
              controls
                .map((el) => [el.tagName, el.type, dom.visible(el), el.matches(":disabled")])
                .slice(0, 6)
                .join(" / ")
            );
          let submitted = false;
          field.form.addEventListener(
            "submit",
            (e) => {
              e.preventDefault();
              submitted = e.submitter === submit;
            },
            { once: true },
          );
          field.value = "example";
          submit.click();
          return submitted || "Submit did not trigger a form submission for a sample query";
        }, task),
      signal,
      42,
      undefined,
      Number(input),
    );
  }
  return inBrowser(
    new Map([
      ["index.html", '<script src="solution.js"></script>'],
      [file, source],
    ]),
    async (page) =>
      page.evaluate((x) => {
        const before = JSON.stringify(x);
        const fn = Object.getOwnPropertyDescriptor(window, "solve")?.value;
        if (typeof fn !== "function") throw Error("Missing global solve function");
        const out = fn(x);
        if (JSON.stringify(x) !== before) throw Error("Input mutated");
        return out;
      }, input),
    signal,
    42,
    undefined,
    undefined,
    4000,
  );
}
