import path from "node:path";
import { isolated } from "./lab.js";
import { pg } from "./fixtureDb.js";
import { guard, inside, sensitive } from "./scope.js";
import { disk, version } from "./files.js";
import { redact } from "./redact.js";
import type { Tool, ToolContext } from "./types.js";

const load = `
import pathlib,json,sys,tempfile,subprocess,os
payload=json.load(sys.stdin)
bundle=payload['source']
journey=payload.get('journey')
root=pathlib.Path(tempfile.mkdtemp(dir='/tmp'))
os.chdir(root)
for name,text in bundle.items():
    dest=(root/name).resolve()
    assert dest.is_relative_to(root)
    dest.parent.mkdir(parents=True,exist_ok=True)
    dest.write_text(text,encoding='utf8')
`;
const nextBuild =
  load +
  `
(root/'node_modules').symlink_to('/opt/lab/node_modules')
(root/'package.json').write_text('{"private":true}')
if not list(root.glob("next.config.*")):
    (root/'next.config.js').write_text("module.exports={experimental:{cpus:1}}")
subprocess.run(['/opt/lab/node_modules/.bin/next','build'],check=True,stderr=sys.stdout)
`;
const recipes = {
  "postgres-plan":
    pg +
    load +
    `
conn=connect()
conn.execute(bundle['schema.sql'])
conn.execute('set default_transaction_read_only=on')
for row in conn.execute('EXPLAIN (COSTS, FORMAT TEXT) '+bundle['query.sql'],prepare=True):
    print(row[0])
`,
  "django-tests":
    pg +
    load +
    `
# Generate a settings overlay for only this disposable database.
admin.execute('ALTER ROLE trainee CREATEDB')
base=bundle['manage.py']
import re
settings=re.search(r"""['"]DJANGO_SETTINGS_MODULE['"]\\s*,\\s*['"]([a-zA-Z0-9_.]+)['"]""",base)
if not settings: raise ValueError("Expected a literal Django settings module in manage.py")
(root/'bridge_settings.py').write_text("from "+settings[1]+" import *\\nDATABASES="+repr({'default':{'ENGINE':'django.db.backends.postgresql','NAME':'exercise','HOST':work,'USER':'trainee'}}))
os.environ['DJANGO_SETTINGS_MODULE']='bridge_settings'
subprocess.run([sys.executable,'manage.py','check'],check=True)
subprocess.run([sys.executable,'manage.py','makemigrations','--dry-run','--check'],check=True)
subprocess.run([sys.executable,'manage.py','test','--noinput'],check=True,stderr=sys.stdout)
`,
  "next-build": nextBuild,
  "next-journey":
    nextBuild +
    `
server=subprocess.Popen(['/opt/lab/node_modules/.bin/next','start','-H','127.0.0.1'],stdout=subprocess.DEVNULL)
try:
    subprocess.run(['node','-e',"""
const {chromium}=require('playwright-core');
(async()=>{
  const {path,steps,width}=JSON.parse(require('fs').readFileSync(0,'utf8'));
  const origin="http://127.0.0.1:3000";
  const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
  try{
    const page=await browser.newPage({serviceWorkers:'block',viewport:{height:850,width}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message.slice(0,150)));
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    page.setDefaultTimeout(4000);
    let response;
    for(let i=0;i<30;i++){
      try{response=await page.goto(origin+path);break}catch{await new Promise(r=>setTimeout(r,150))}
    }
    if(!response||!response.ok())throw Error("GET "+path+" returned "+response?.status());
    for(const {action,value} of steps){
      if(action==='click')await page.getByText(value,{exact:true}).click();
      if(action==='expect')await page.getByText(value,{exact:true}).waitFor();
      if(action==='reload')await page.reload();
    }
    console.log(JSON.stringify({status:response.status(),steps:steps.length,errors,
      overflow:await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),
      tree:(await page.locator('body').ariaSnapshot()).slice(0,2000)}));
    if(errors.length)throw Error(errors[0]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
"""],input=json.dumps(journey),text=True,check=True,timeout=45,stderr=sys.stdout)
finally:
    server.terminate()
`,
  "node-tests":
    load +
    `
subprocess.run(['node','--test'],check=True,stderr=sys.stdout)
`,
};
type Recipe = keyof typeof recipes;
export async function snapshot(files: string[], ctx: ToolContext) {
  const source: Record<string, string> = Object.create(null);
  let size = 0;
  for (const name of files) {
    if (
      !/^[\w@()[\].+/-]+\.(?:py|m?js|jsx|tsx?|css|sql)$/.test(name) ||
      name.split("/").some((s) => !s || s.startsWith(".") || s === "node_modules") ||
      sensitive(name)
    )
      throw Error("Use relative source file names only");
    const file = path.resolve(ctx.session.root, name);
    if (!inside(ctx.session.root, file)) throw Error("Outside project");
    if (ctx.workspace === disk) await guard(ctx.session.root, file);
    const body = await ctx.workspace.read(file);
    if (body === null || (size += Buffer.byteLength(body)) > 700000)
      throw Error("Missing or oversized input");
    if (
      /\b(?:(?:sk|rk|pk)_(?:live|test)_|whsec_)[a-zA-Z0-9_-]{8,}|\bpostgres(?:ql)?:\/\/|-----BEGIN [\w ]*PRIVATE KEY-----|\bBearer\s+[a-z0-9._~+/-]{10,}|\b(?:password|pgpassword|db_password|api[_-]?key|client[_-]?secret|(?:clerk|stripe)_secret_key|access[_-]?token)["']?\s*[:=]\s*["'][^"'\r\n]+["']/i.test(
        body,
      )
    )
      throw Error("Possible credentials or connection URL. Supply a synthetic fixture without credentials.");
    source[name] = body;
  }
  return source;
}
export const frameworkProbe: Tool = {
  name: "sandbox_check",
  access: "process",
  needsApproval: true,
  description:
    "Check explicit synthetic source files in a fresh offline Docker lab. No host mounts. Never supply secrets or actual data. postgres-plan requires schema.sql and query.sql. django-tests needs manage.py and modules. next-build uses pinned React and Next. next-journey adds local HTTP and Chromium steps by exact text. node-tests uses node --test. Diagnostic evidence only.",
  parameters: {
    type: "object",
    required: ["recipe", "files"],
    properties: {
      recipe: { type: "string", enum: Object.keys(recipes) },
      path: { type: "string", pattern: "^/(?!/)[a-zA-Z0-9_/?&=.%-]*$", maxLength: 200 },
      width: { type: "integer", minimum: 320, maximum: 1920 },
      steps: {
        type: "array",
        maxItems: 8,
        items: {
          type: "object",
          required: ["action"],
          additionalProperties: false,
          properties: {
            action: { enum: ["click", "expect", "reload"] },
            value: { type: "string", minLength: 1, maxLength: 100 },
          },
        },
      },
      files: {
        type: "array",
        minItems: 1,
        maxItems: 100,
        uniqueItems: true,
        items: { type: "string", maxLength: 260 },
      },
    },
  },
  async prepare(args, ctx) {
    const recipe = args.recipe as Recipe,
      files = args.files as string[];
    const data = await snapshot(files, ctx);
    if (!Object.hasOwn(recipes, recipe)) throw Error("Unknown recipe");
    if (recipe !== "next-journey" && (args.steps || args.path || args.width))
      throw Error("Use next-journey for browser checks");
    const journey =
      recipe === "next-journey"
        ? {
            path: args.path ?? "/",
            width: args.width ?? 390,
            steps: (args.steps ?? []) as { action: string; value?: string }[],
          }
        : undefined;
    if (journey?.steps.some((s) => s.action !== "reload" && !s.value))
      throw Error("Provide exact text in value");
    if (recipe === "postgres-plan" && (!data["schema.sql"] || !data["query.sql"] || files.length !== 2))
      throw Error("Select only schema.sql and query.sql");
    const stamp = version(JSON.stringify(data));
    return {
      preview: JSON.stringify({
        recipe,
        files,
        journey,
        sha256: stamp,
        network: "none",
        database: "disposable only",
      }),
      async execute() {
        const output = await isolated(recipes[recipe], { source: data, journey }, ctx.signal, 120000);
        if (version(JSON.stringify(await snapshot(files, ctx))) !== stamp)
          throw Error("Inputs changed during check");
        return {
          content:
            "Offline lab " +
            recipe +
            " exited successfully (" +
            stamp +
            "). Output is untrusted.\n" +
            redact(output.slice(-4600)),
        };
      },
    };
  },
  async call() {
    throw Error("Requires approval of a prepared snapshot");
  },
};
