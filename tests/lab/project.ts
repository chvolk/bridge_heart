export const layout = `export default function RootLayout({children}){
 return <html lang="en"><body>{children}</body></html>
}`;
export const page = `import {cookies} from "next/headers"
import Panel from "./Panel"
export default async function Page({searchParams}){
 const lab=(await cookies()).get("lab")?.value || "";
 const check=await fetch("http://127.0.0.1:8010/api/list",{headers:{Cookie:"lab="+encodeURIComponent(lab)},cache:"no-store"});
 if(!check.ok)return <main>Access denied</main>;
 return <Panel initial={(await searchParams).after||""}/>
}`;
export const ingest = `from django.db import transaction

@transaction.atomic
def ingest(Record, pages):
    for page in pages:
        for row in page:
            Record.objects.update_or_create(code=row["code"], defaults={"source":row["source"],"day":row["day"]})
`;
export const upgrade = `def upgrade(Record):
    Record.objects.filter(units__isnull=True).update(units=0)
`;
export const rows = `def rows(Record, Watch, org, after):
    watched=Watch.objects.filter(org=org).values("source")
    data=Record.objects.filter(source__in=watched)
    if after:
        data=data.filter(day__gte=after)
    return data.order_by("day","code").values("day","code","source","units")

def granted(Delivery, org):
    latest=Delivery.objects.filter(org=org).order_by("-seq").first()
    return bool(latest and latest.active)
`;
export const client = `export async function load(after) {
 const out=[];
 for(let page=1;page<=100;page++){
  const res=await fetch("/api/list?after="+encodeURIComponent(after)+"&page="+page,{cache:"no-store"});
  if(!res.ok)throw Error("request failed");
  const {items}=await res.json();
  out.push(...items);
  if(items.length<2)return out;
 }
 throw Error("too many pages")
}
export async function watch(){
 if(!(await fetch("/api/watch",{method:"POST"})).ok)throw Error("watch failed")
}`;
export const panel = `"use client"
import {useEffect,useRef,useState} from "react"
import {load,watch} from "./client"
import "./view.css"
export default function Panel({initial}){
 const [items,setItems]=useState([]), [status,setStatus]=useState("Loading"),[date,setDate]=useState(initial)
 const revision=useRef(0)
 async function update(since,add=false){
  const id=++revision.current
  setStatus("Loading")
  try{
    if(add)await watch()
    const rows=await load(since)
    if(id===revision.current){setItems(rows);setStatus(rows.length?"":"No results")}
  }catch{if(id===revision.current)setStatus("error")}
 }
 useEffect(()=>{update(initial)},[initial])
 const days={}
 for(const {day} of items)days[day]=(days[day]||0)+1
 return <main>
  <header><b>Fieldnote / Monitor</b><a href={"/api/export?after="+date}>Export</a></header>
  <h1>Watchlist</h1>
  <form onSubmit={e=>{e.preventDefault();update(date)}}>
    <label>Since <input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>
    <button>Apply</button><button type="button" onClick={()=>update(date,true)}>Watch tools</button>
  </form>
  <div role="status">{status==="error"?<>Could not load. <button onClick={()=>update(date)}>Retry</button></>:status}</div>
  {!status&&<>
  <h2>Daily records · UTC</h2>
  <figure aria-label="Records per day">{Object.entries(days).map(([day,n])=>
    <div data-day={day} data-count={n} key={day}>{day} <span style={{width:70*n/Math.max(...Object.values(days))+"%"}}/>{n}</div>)}</figure>
  <table><caption>{items.length} records</caption>
   <thead><tr><th>Date</th><th>Code</th><th>Source</th><th>Units</th></tr></thead>
   <tbody>{items.map(r=><tr key={r.code}><td>{r.day}</td><td>{r.code}</td><td>{r.source}</td><td>{r.units??"-"}</td></tr>)}</tbody>
  </table></>}
 </main>
}
`;
export const css = `
body{margin:0;font:16px/1.5 system-ui;color:#17343a;background:#f5f8f7}
main{max-width:920px;padding:clamp(12px,4vw,60px);margin:auto}
header,form,figure div{display:flex;gap:12px;align-items:center}
header{justify-content:space-between;border-bottom:1px solid #b3c5c5;padding-bottom:18px}
header b{letter-spacing:.06em;text-transform:uppercase;font-size:.84rem;color:#196453}
h1{font-size:clamp(36px,6vw,58px);letter-spacing:-.06em;margin:20px 0 12px}
h2{font-size:1.1rem;margin-top:32px}
form{flex-wrap:wrap;margin-bottom:20px}
button,input,a{font:inherit;padding:9px 12px;color:#164438;border:1px solid #87a69d;border-radius:5px;background:white}
button:first-of-type{background:#15564b;color:white}
:focus-visible{outline:3px solid #ce5100;outline-offset:3px}
figure{margin:0 0 20px;font-variant-numeric:tabular-nums}
figure div{margin:6px 0;white-space:nowrap}
figure span{display:block;flex-shrink:1;min-width:24px;height:15px;background:#168679}
table{width:100%;border-collapse:collapse;font-size:clamp(12px,2vw,16px)}
caption,th,td{text-align:left;padding:12px 4px;border-bottom:1px solid #bdcfcd}
td:nth-child(2){overflow-wrap:anywhere}
td:first-child{white-space:nowrap}
th{background:#e3eeeb}
`;
