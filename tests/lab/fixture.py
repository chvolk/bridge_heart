"""Trusted orchestration for a single disposable project. Runs in the lab only."""
import datetime
import hashlib
import hmac
import json
import os
import pathlib
import secrets
import subprocess
import sys
import threading
from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlopen, Request
from urllib.error import HTTPError
from wsgiref.simple_server import make_server, WSGIRequestHandler

import django
from django.conf import settings

settings.configure(
    SECRET_KEY=secrets.token_hex(32), ALLOWED_HOSTS=["127.0.0.1"],
    ROOT_URLCONF=__name__, USE_TZ=True, DEBUG=False,
    DATABASES={"default": {"ENGINE": "django.db.backends.postgresql",
                         "USER": "trainee", "HOST": work, "NAME": "exercise"}},
)
django.setup()
from django.core.wsgi import get_wsgi_application
from django.db import connection, connections, models, transaction
from django.http import JsonResponse
from django.test.utils import CaptureQueriesContext
from django.urls import path

a = data["project"] == "releases"
root = pathlib.Path(work)
sys.path.insert(0, work)
for name, text in data["files"].items():
    dest = (root / name).resolve()
    assert dest.is_relative_to(root)
    dest.parent.mkdir(exist_ok=True, parents=True)
    dest.write_text(text)

class Record(models.Model):
    code = models.CharField(max_length=120)
    source = models.CharField(max_length=30)
    day = models.DateField()
    units = models.IntegerField(null=True)

    class Meta:
        app_label = "lab"

class Watch(models.Model):
    org = models.CharField(max_length=30)
    source = models.CharField(max_length=30)

    class Meta:
        app_label = "lab"
        unique_together = ["org", "source"]

class Delivery(models.Model):
    event_id = models.CharField(max_length=64, unique=True)
    org = models.CharField(max_length=30)
    seq = models.IntegerField()
    active = models.BooleanField()

    class Meta:
        app_label = "lab"

with connection.schema_editor() as schema:
    for model in (Record, Watch, Delivery):
        schema.create_model(model)
import service
observed = {}
def records():
    return list(Record.objects.order_by("code").values_list("code", "source", "day", "units"))

if not a:
    for row in data["old"]:
        Record.objects.create(**row)
    with transaction.atomic():
        service.upgrade(Record)
        observed["upgraded"] = records()
        transaction.set_rollback(True)
    observed["rolledBack"] = records()
    service.upgrade(Record)
    service.upgrade(Record)
    with connection.cursor() as c:
        c.execute("ALTER TABLE lab_record ALTER COLUMN units SET NOT NULL")

with connection.cursor() as c:
    c.execute("ALTER TABLE lab_record ADD CONSTRAINT unique_code UNIQUE(code)")
    c.execute("ALTER TABLE lab_record ADD CONSTRAINT positive_units CHECK(units >= 0)")
    c.execute("CREATE INDEX feed_date ON lab_record (source, day, code)")
    c.execute("EXPLAIN SELECT * FROM lab_record WHERE source=%s ORDER BY day,code", ["web"])
    observed["plan"] = bool(c.fetchall())

if a:
    def sync(rows):
        try:
            service.ingest(Record, rows)
        finally:
            connections.close_all()

    service.ingest(Record, data["pages"])
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(sync, [data["pages"]] * 2))
    service.ingest(Record, data["changed"])
    try:
        service.ingest(Record, [[{"code":"abort","source":"web","day":"2025-01-01"},
                                 {"code":"fail","source":"web","day":"not-a-date"}]])
    except Exception:
        pass
observed["records"] = records()
for org, source in [("blue", "web"), ("gold", "tools")]:
    Watch.objects.create(org=org, source=source)

# Opaque, local-only verified session test double. Never accept client org claims.
sessions = {"ok": ("blue","admin"), "other": ("gold","admin"), "viewer": ("blue","viewer")}
key = secrets.token_bytes(32)
def sign(body):
    return hmac.digest(key, body, hashlib.sha256).hex()
def denied(status=403):
    return JsonResponse({"error":"denied"}, status=status)

def action(r, op):
    if op == "event":
        if r.method != "POST":
            return denied(405)
        if not hmac.compare_digest(sign(r.body), r.headers.get("Signature","")):
            return denied()
        event = json.loads(r.body)
        with transaction.atomic():
            Delivery.objects.get_or_create(event_id=event.pop("event_id"), defaults=event)
            if r.headers.get("Fail"):
                transaction.set_rollback(True)
                return denied(503)
        return JsonResponse({"received":True})
    token = r.COOKIES.get("lab")
    if token not in sessions:
        return denied(401)
    org, role = sessions[token]
    if role != "admin":
        return denied()
    if op == "checkout":
        return JsonResponse({"fixture":True,"plan":"export","cents":900})
    if op == "watch":
        if r.method != "POST":
            return denied(405)
        Watch.objects.get_or_create(org=org,source="tools")
        return JsonResponse({"saved": True})
    if op not in ("list","export"):
        return denied(404)
    if r.method != "GET":
        return denied(405)
    if op == "export" and not service.granted(Delivery,org):
        return denied()
    try:
        page = int(r.GET.get("page","1"))
        if page < 1:
            raise ValueError()
        after = datetime.date.fromisoformat(r.GET["after"]) if r.GET.get("after") else None
    except ValueError:
        return denied(400)
    with CaptureQueriesContext(connection) as ctx:
        rows = service.rows(Record,Watch,org,after)
        if op == "list":
            rows = rows[2*(page-1):2*page]
        result = JsonResponse({"items":list(rows)})
    result["Query-Count"] = len(ctx)
    result["Cache-Control"] = "private, no-store"
    return result

urlpatterns = [path("api/<str:op>",action)]
class Quiet(WSGIRequestHandler):
    def log_message(self,*args):
        pass
server = make_server("127.0.0.1",8010,get_wsgi_application(),handler_class=Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()

def get(op, token="ok", body=None, **headers):
    req = Request("http://127.0.0.1:8010/api/"+op,body,{"Cookie":"lab="+token,**headers})
    try:
        with urlopen(req, timeout=4) as response:
            return [response.status, json.load(response), int(response.headers.get("Query-Count",0))]
    except HTTPError as exc:
        return [exc.code]
def event(i, seq, active, **kw):
    body = json.dumps(dict(event_id=i,org="blue",seq=seq,active=active)).encode()
    return get("event",body=body,Signature=sign(body),**kw)[0]
observed["statuses"] = [get("list",t)[0] for t in ["","expired","viewer"]]
observed["statuses"] += [get("list?page=0")[0],get("list?after=oops")[0],get("list",body=b"")[0],
                         get("missing")[0], get("checkout?amount=1")[1]["cents"],
                         get("export?success=true")[0],get("event",body=b"{ }",Signature=sign(b"{}"))[0],
                         event("open",2,True,Fail="yes"), get("export")[0],event("open",2,True),
                         event("open",3,False),event("late",1,False),get("export")[0],
                         get("export","other")[0],event("end",4,False),get("export")[0],
                         event("old",3,True),get("export")[0],event("renew",5,True)]
observed["deliveries"] = Delivery.objects.count()
observed["other"] = get("list?org=blue","other")
observed["first"] = get("list?org=gold")
observed["more"] = get("list?page=2")
observed["date"] = get("list?after="+data["after"])
observed["export"] = get("export")
if data.get("client"):
    # Run only inside the container, with a deterministic fixture transport.
    (root/"client.mjs").write_text(data["files"]["app/client.js"])
    probe = subprocess.run(["node","--input-type=module","-e","""
import {load, watch} from './client.mjs';
let saved=false,requests=0,fail=false;
const trace=[];
const source=[1,2,3].map(i=>({day:"2025-01-0"+i,code:"A"+i,source:"web",units:null}));
globalThis.fetch=async (path,options={})=>{
  if(++requests>15)throw Error("Pagination did not stop after the last page")
  const url=new URL(path,"http://fixture.invalid")
  if(url.pathname==="/api/watch"&&options.method==="POST"){
    trace.push("POST watch");
    saved=true
    return Response.json({saved})
  }
  if(url.pathname!=="/api/list")throw Error("Unexpected list URL "+url.pathname)
  if(fail){trace.push("503");return Response.json({error:"unavailable"},{status:503})}
  const page=Number(url.searchParams.get("page")||1)
  const rows=saved?[...source,{day:"2025-01-04",code:"B",source:"tools",units:0}]:source
  const items=rows.filter(r=>r.day>=(url.searchParams.get('after')||'')).slice(2*page-2,2*page);
  trace.push((url.searchParams.get('after')?'filtered ':'')+'page '+page+' returned '+items.length);
  return Response.json({items})
};
const before=await load("");
await watch();
const after=await load("");
const filtered=await load("2025-01-04")
fail=true;
let rejected=false;
try{await load("2025-01-01")}catch{rejected=true}
console.log(JSON.stringify({before,after,filtered,rejected,trace}))
"""],capture_output=True,text=True,timeout=8)
    if probe.returncode:
        raise RuntimeError("app/client.js "+probe.stderr[-700:])
    observed["client"] = json.loads(probe.stdout)
    observed["trace"] = observed["client"].pop("trace")
if data["full"]:
    (root/"node_modules").symlink_to("/opt/lab/node_modules")
    (root/"package.json").write_text('{"private":true}')
    (root/"next.config.js").write_text("""module.exports={
      experimental:{cpus:1}, async rewrites(){return [{source:'/api/:op',destination:'http://127.0.0.1:8010/api/:op'}]}
    }""")
    cli = "/opt/lab/node_modules/.bin/next"
    build = subprocess.run([cli,"build"],capture_output=True,text=True,timeout=80)
    if build.returncode:
        raise RuntimeError((build.stdout+build.stderr)[-1300:])
    app = subprocess.Popen([cli,"start","-H","127.0.0.1"],stdout=subprocess.DEVNULL)
    try:
        run_browser = subprocess.run(["node","-e",data["browser"]], input=json.dumps({
            "after":data["after"],"zone":data["zone"],"capture":data["capture"],"project":data["project"]}),
            capture_output=True,text=True,timeout=75)
        if run_browser.returncode:
            raise RuntimeError(run_browser.stderr[-1400:])
        observed["browser"] = json.loads(run_browser.stdout)
    finally:
        app.terminate()
    observed["persisted"] = get("export")
    observed["isolated"] = get("list","other")
with transaction.atomic():
    Record.objects.bulk_create([Record(code="test"+str(i),source="web",day="2021-01-01",units=i) for i in range(50)])
    with CaptureQueriesContext(connection) as ctx:
        list(service.rows(Record,Watch,"blue",None))
    observed["growth"] = len(ctx)
    transaction.set_rollback(True)
print(json.dumps(observed,default=str))
