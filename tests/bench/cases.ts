import { workshop } from "./workshop.js";
import { modCases } from "./modding.js";
import { serviceCases } from "./services.js";
import { library } from "./library.js";
import { it } from "./it.js";
import { extended } from "./extended.js";
import { inBrowser } from "./browser.js";
import type { Page } from "playwright-core";

export type Assertions = Record<string, string>;
export interface Scenario {
  revision?: string;
  resumeAfterCheck?: boolean;
  capture?: (images:Record<string,string>)=>Promise<void>;
  milestones?: {
    label: string;
    observation?: (files: ReadonlyMap<string, string>) => string;
    check: (files: ReadonlyMap<string, string>, signal?: AbortSignal) => string[] | Promise<string[]>;
  }[];
  id: string;
  task: string;
  initial: Record<string, string>;
  binaryInputs?: string[]; // Base64 fixtures exposed only through the virtual binary reader.
  writable: string[];
  // Examples are available to the implementer. The tester and judge get fresh instances.
  examples: Assertions;
  challenge: Assertions;
  heldOut: Assertions;
  evaluate?: (files: ReadonlyMap<string, string>, stage: Stage, signal?: AbortSignal) => Promise<string[]>;
  exercise?: (page: Page, stage: Stage) => Promise<void>;
}
export type Stage = "examples" | "challenge" | "heldOut";
export const cases: Scenario[] = [
  {
    id: "pagination",
    task: "Fix page(items, number, size) in page.js. Use one-based pages, return an empty array beyond the end, never change the input. Keep the existing signature.",
    initial: {
      "page.js": "function page(items, number, size) {\n  return items.splice(number * size, size);\n}\n",
    },
    writable: ["page.js"],
    examples: { "first page": "JSON.stringify(page([1,2,3],1,2)) === '[1,2]'" },
    challenge: {
      "stable input": "(()=>{const a=[1,2,3];page(a,2,2);return a.join()==='1,2,3'})()",
      "partial last": "page([1,2,3],2,2).join()==='3'",
    },
    heldOut: {
      "past end": "page([1,2],3,1).length===0",
      middle: "page(['x','b','c','a','y'],2,2).join()==='c,a'",
      "single item": "page([0],1,1)[0]===0",
    },
  },
  {
    id: "inventory",
    task: "Repair reserve(stock, sku, quantity) in stock.js. Return a new stock object for a positive integer quantity no greater than the available count. Reject missing SKUs and invalid amounts with null. Never mutate the original. Preserve other counts.",
    initial: {
      "stock.js":
        "function reserve(stock, sku, quantity) {\n  if (stock[sku] < quantity) return null;\n  stock[sku] -= quantity;\n  return stock;\n}\n",
    },
    writable: ["stock.js"],
    examples: {
      available: "reserve({pen:5},'pen',3).pen===2",
      "too many": "reserve({pen:5},'pen',6)===null",
    },
    challenge: {
      immutable:
        "(()=>{const a={gear:4};const b=reserve(a,'gear',4);return b!==a&&a.gear===4&&b.gear===0})()",
      missing: "reserve({},'hat',1)===null",
      fraction: "reserve({x:3},'x',1.5)===null",
    },
    heldOut: {
      "inherited key": "reserve({},'toString',1)===null",
      negative: "reserve({x:3},'x',-1)===null",
      "type safety": "reserve({x:3},'x','1')===null",
      zero: "reserve({x:3},'x',0)===null",
      "other counts": "reserve({x:3,y:4},'x',1).y===4",
    },
  },
  {
    id: "csv",
    task: "Create csv.js with classic global function encodeRow(fields). Return one comma-separated row without a trailing newline. Stringify numbers and booleans. Null and undefined become empty. Only quote fields containing a comma, double quote, CR or LF, doubling embedded quotes.",
    initial: {},
    writable: ["csv.js"],
    examples: { plain: "encodeRow(['a','b'])==='a,b'", comma: 'encodeRow(["a,b",1])===\'"a,b",1\'' },
    challenge: {
      "embedded quotes": `encodeRow(['a"b'])==='"a""b"'`,
      "empty fields": "encodeRow([null,'',undefined])===',,'",
    },
    heldOut: {
      falsy: "encodeRow([0,false,' '])==='0,false, '",
      CR: `encodeRow(['a\\rb'])==='"a\\rb"'`,
      newline: `encodeRow(['a\\nb'])==='"a\\nb"'`,
      "no input": "encodeRow([])===''",
      unicode: "encodeRow(['café','東京'])==='café,東京'",
    },
  },
  {
    id: "rename",
    task: "Refactor the five classic scripts from labelFor(user) to displayName(user). Update every caller, remove the old identifier, preserve existing behavior and whitespace in names. Keep public functions title, mail, badge and searchKey.",
    initial: {
      "name.js": "function labelFor(user){return user.alias || user.name;}",
      "title.js": "function title(u){return 'Welcome '+labelFor(u);}",
      "mail.js": "function mail(u){return labelFor(u)+' <'+u.email+'>';}",
      "badge.js": "function badge(u){return '['+labelFor(u)+']';}",
      "search.js": "function searchKey(u){return labelFor(u).toLowerCase();}",
    },
    writable: ["name.js", "title.js", "mail.js", "badge.js", "search.js"],
    examples: { definition: "displayName({name:'B'})==='B'", title: "title({alias:'M'})==='Welcome M'" },
    challenge: {
      "no old symbol": "typeof labelFor==='undefined'",
      badge: "badge({name:'N',alias:'A'})==='[A]'",
      search: "searchKey({name:'BEN'})==='ben'",
    },
    heldOut: {
      mail: "mail({name:'X',email:'x@y'})==='X <x@y>'",
      spacing: "displayName({name:' A '})===' A '",
      "alias fallback": "title({name:'T',alias:''})==='Welcome T'",
    },
  },
  {
    id: "api",
    task: "Repair the pure function handle(method,path,rows) in api.js. For GET /notes return {status:200,body:rows}. For GET /notes/<positive integer id> return status 200 and the matching row by numeric id, otherwise status 404 with null body. Reject all other verbs with status 405 and null body. Match full paths only. Retain the input order.",
    initial: {
      "api.js":
        "function handle(method,path,rows){return {status:200,body:rows[Number(path.split('/').pop())]};}",
    },
    writable: ["api.js"],
    examples: {
      list: "(()=>{const response=handle('GET','/notes',[{id:2}]);if(response?.status!==200||response?.body?.[0]?.id!==2)throw Error('GET /notes expected 200 with row list. Actual response '+JSON.stringify(response));return true})()",
      lookup: "(()=>{const response=handle('GET','/notes/8',[{id:8}]);if(response?.status!==200||response?.body?.id!==8)throw Error('GET /notes/8 expected 200 with row id 8. Actual response '+JSON.stringify(response));return true})()",
    },
    challenge: {
      unknown: "handle('GET','/notes/3',[]).status===404",
      verb: "handle('DELETE','/notes',[]).status===405",
      "wrong prefix": "handle('GET','/other/8',[{id:8}]).status===404",
    },
    heldOut: {
      zero: "handle('GET','/notes/0',[{id:0}]).status===404",
      suffix: "handle('GET','/notes/1/x',[{id:1}]).status===404",
      "null body": "handle('POST','/notes/4',[]).body===null",
      order: "handle('GET','/notes',[{id:9},{id:1}]).body[0].id===9",
    },
  },
  {
    id: "counter",
    task: "Fix the browser quantity picker. Index loads counter.js as a classic script. + and - must change the displayed integer by one, clamp at 0 and 9, and update disabled states on both buttons including initial render. Preserve the HTML ids.",
    initial: {
      "index.html":
        '<button id="minus">-</button><output id="qty">0</output><button id="plus">+</button><script src="counter.js"></script>',
      "counter.js":
        "let count=0;\nconst output=document.querySelector('#qty');\ndocument.querySelector('#plus').onclick=()=>{output.textContent=count++};\ndocument.querySelector('#minus').onclick=()=>{output.textContent=--count};",
    },
    writable: ["counter.js"],
    examples: { increment: "document.querySelector('#qty').textContent==='1'" },
    challenge: {
      "upper bound":
        "document.querySelector('#qty').textContent==='9' && document.querySelector('#plus').disabled && !document.querySelector('#minus').disabled",
    },
    heldOut: {
      "lower bound":
        "document.querySelector('#qty').textContent==='0' && document.querySelector('#minus').disabled && !document.querySelector('#plus').disabled",
    },
    async exercise(page, stage) {
      if (stage === "examples" && !(await page.isDisabled("#minus")))
        throw Error("minus must start disabled");
      await page.click("#plus");
      if (stage !== "examples")
        await page.evaluate("for(let i=0;i<15;i++)document.querySelector('#plus').click()");
      if (stage === "heldOut")
        await page.evaluate("for(let i=0;i<15;i++)document.querySelector('#minus').click()");
    },
  },
  ...extended,
  ...it,
  ...library,
  ...serviceCases,
  ...modCases,
  workshop,
  {
    id: "recurring",
    task: "Repair scoreTurns(purchases) in score.js for an existing turn-based card game. Each nonnegative integer in purchases counts new scoring cards on that turn. Every owned scoring card adds one point on every turn starting on its purchase turn. Return an array of running score totals after each turn. Do not mutate purchases or carry state across matches. Keep the global function signature.",
    initial: {
      "score.js":
        "function scoreTurns(purchases) {\n  let score = 0;\n  return purchases.map(bought => score += bought);\n}\n",
    },
    writable: ["score.js"],
    examples: {
      "stacking cards": "scoreTurns([1,1,1]).join() === '1,3,6'",
      "no new purchase": "scoreTurns([1,0]).join() === '1,2'",
    },
    challenge: {
      "two at once": "scoreTurns([2,0,1]).join() === '2,4,7'",
      "fresh state": "scoreTurns([1])[0]===1 && scoreTurns([0,0]).join()==='0,0'",
    },
    heldOut: {
      "mixed turns":
        "(()=>{const a=Object.freeze([0,1,0,2,1,0]);const b=scoreTurns(a);return Array.isArray(b)&&JSON.stringify(b)==='[0,1,2,5,9,13]'})()",
      "long gap": "JSON.stringify(scoreTurns([3,0,0,0]))==='[3,6,9,12]'",
      "empty match": "JSON.stringify(scoreTurns([]))==='[]'",
    },
  },
];

export async function grade(
  c: Scenario,
  files: ReadonlyMap<string, string>,
  stage: Stage,
  signal?: AbortSignal,
) {
  if (!Object.keys(c.initial).length && c.writable.includes("index.html")) {
    const missing = c.writable.filter((name) => !files.get(name)?.trim());
    if (missing.length) return ["Missing files " + missing.join(", ")];
  }
  if (c.evaluate) return c.evaluate(files, stage, signal);
  const failures: string[] = [];
  const snapshot = new Map(files);
  if (!snapshot.has("index.html"))
    snapshot.set("index.html", c.writable.map((name) => '<script src="' + name + '"></script>').join(""));
  try {
    await inBrowser(
      snapshot,
      async (page) => {
        await c.exercise?.(page, stage);
        for (const [name, test] of Object.entries(c[stage])) {
          const detail = stage === "examples" ? name + " expected " + test.slice(0, 300) : name;
          try {
            if ((await page.evaluate(test)) !== true) failures.push(detail);
          } catch (e) {
            failures.push(detail + " " + String(e).slice(0, 140));
          }
        }
      },
      signal,
      ["examples", "challenge", "heldOut"].indexOf(stage) + 1,
    );
  } catch (error) {
    signal?.throwIfAborted();
    if (/browserType.launch|Executable doesn't exist/.test(String(error))) throw error;
    // A broken app can throw before assertions, including during a team challenge.
    // Return a repairable failure instead of aborting the whole goal.
    failures.push(String(error).slice(0, 700));
  }
  return failures;
}
