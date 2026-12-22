import { modReferences } from "./modding.js";
import { serviceAnswers } from "./services.js";
import { answers } from "./answers.js";
import { libraryReferences } from "./library.js";
// Reference implementations used by the harness self-test only, never in model context.
import { readFileSync } from "node:fs";
import type { Scenario } from "./cases.js";

export function reference(c: Scenario) {
  const output = new Map(Object.entries(c.initial));
  switch (c.id) {
    case "printer":
      output.set("queue.json", c.initial["queue.json"].replace("192.0.2.14", "192.0.2.41"));
      break;
    case "capacity":
      output.set(
        "capacity.json",
        JSON.stringify({
          alerts: [
            { drive: "D", freePercent: 5 },
            { drive: "C", freePercent: 10 },
            { drive: "E", freePercent: 10 },
          ],
        }),
      );
      break;
    case "service":
      for (const name of c.writable) output.set(name, c.initial[name].replace("8000", "8002"));
      break;
    case "recurring":
      output.set(
        "score.js",
        "function scoreTurns(p){return p.map((_,i)=>p.slice(0,i+1).reduce((sum,n,j)=>sum+n*(i-j+1),0))}",
      );
      break;
    case "pagination":
      output.set("page.js", "function page(a,n,k){return a.slice((n-1)*k,n*k)}");
      break;
    case "inventory":
      output.set(
        "stock.js",
        "function reserve(s,k,n){return Object.hasOwn(s,k)&&Number.isInteger(n)&&n>0&&s[k]>=n?{...s,[k]:s[k]-n}:null}",
      );
      break;
    case "csv":
      output.set(
        "csv.js",
        String.raw`function encodeRow(row){return row.map(v=>String(v??"")).map(s=>/[,"\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s).join(',')}`,
      );
      break;
    case "api":
      output.set(
        "api.js",
        String.raw`function handle(method,path,rows){
  if(method!=='GET')return {status:405,body:null};
  const id=/^\/notes\/([1-9]\d*)$/.exec(path);
  const body=path==='/notes'?rows:id?rows.find(r=>r.id===Number(id[1])):null;
  return {status:body?200:404,body:body??null}
 }`,
      );
      break;
    case "rename":
      for (const [key, value] of output) output.set(key, value.replaceAll("labelFor", "displayName"));
      break;
    case "trace":
      output.set("policy.js", "function visible(a,t){return !a.archived&&a.publish<=t}");
      break;
    case "counter":
      output.set(
        "counter.js",
        `let n=0;
 function step(d){n=Math.max(0,Math.min(n+d,9));qty.textContent=n;minus.disabled=n===0;plus.disabled=n===9}
 plus.onclick=()=>step(1);minus.onclick=()=>step(-1);step(0);`,
      );
      break;
    case "tasks":
      output.set(
        "index.html",
        '<form><input id="title"><button id="add">Add</button></form><ol id="tasks"></ol><output id="remaining">0</output><link rel="stylesheet" href="style.css"><script src="app.js"></script>',
      );
      output.set("style.css", "body {margin:0}");
      output.set(
        "app.js",
        `function count(){remaining.textContent=document.querySelectorAll("li input:not(:checked)").length}
 document.querySelector('form').onsubmit=e=>{
 e.preventDefault();const input=document.getElementById("title"),s=input.value.trim();if(!s)return;
 const li=document.createElement("li");li.innerHTML='<input type="checkbox"><button type="button" class="remove">Remove</button>';
 li.append(s);li.firstChild.onchange=count;li.querySelector("button").onclick=()=>{li.remove();count()};
 tasks.append(li);input.value="";count()}`,
      );
      break;
    case "engine":
      output.set(
        "index.html",
        '<link rel="stylesheet" href="style.css"><div id="market"><button id="gen">Generator</button><button id="bea">Beacon</button></div><div id="round"></div><div id="score"></div><div id="rivalScore"></div><div id="credits"></div><div id="outcome"></div><button id="end">End</button><button id="restart">Restart</button><script src="game.js"></script>',
      );
      output.set("style.css", "body {margin:0}");
      output.set(
        "game.js",
        `let r,g,b,s,ai,m;
 function draw(){round.textContent=r;credits.textContent=m;score.textContent=s;rivalScore.textContent=ai}
 restart.onclick=()=>{r=1;g=b=s=ai=0;m=3;end.disabled=false;outcome.textContent="";draw()};
 gen.onclick=()=>{if(m>=2){g++;m-=2;draw()}};
 bea.onclick=()=>{if(m>=3){b++;m-=3;draw()}};
 end.onclick=()=>{s+=b;ai+=r;if(r===6){end.disabled=true;outcome.textContent=s===ai?"Draw":s<ai?"Loss":"Win"}else{r++;m=g+3}draw()};
 restart.click()`,
      );
      break;
    case "workshop":
      output.set("style.css", "button{display:block}");
      output.set(
        "index.html",
        ["stock", "queued", "ready"].map((k) => '<span id="' + k + '"></span>').join("") +
          ["queue", "cancel", "tick", "ship", "reset"]
            .map((k) => '<button id="' + k + '">' + k + "</button>")
            .join("") +
          '<script src="app.js"></script>',
      );
      output.set(
        "app.js",
        `function next(s,a){
      if(a==="queue"&&s.stock>=2)return {...s,stock:s.stock-2,queued:s.queued+1};
      if(a==="cancel"&&s.queued)return {...s,stock:s.stock+2,queued:s.queued-1};
      if(a==="tick")return {stock:s.stock+1,queued:0,ready:s.ready+s.queued};
      if(a==="ship"&&s.ready)return {...s,ready:s.ready-1};
      return a==="reset"?{stock:4,queued:0,ready:0}:s;
      }
      if(document.getElementById("stock")){
      let state;
      function render(event){state=next(state,event);for(const k of Object.keys(state))document.getElementById(k).textContent=state[k];for(const b of document.querySelectorAll("button"))b.disabled=next(state,b.id)===state;}
      for(const b of document.querySelectorAll("button"))b.onclick=()=>render(b.id);
      render("reset");
      }`,
      );
      break;
    case "duel":
      output.set(
        "game.js",
        readFileSync(new URL("../../examples/galactic-engineers/play/game.js", import.meta.url), "utf8"),
      );
      break;
    default:
      if (modReferences.has(c.id)) {
        for (const [k, v] of Object.entries(modReferences.get(c.id)!)) output.set(k, v);
      } else if (serviceAnswers.has(c.id)) output.set("report.json", serviceAnswers.get(c.id)!);
      else if (answers[c.id]) output.set("transform.js", "function transform(input){" + answers[c.id] + "}");
      else if (libraryReferences.has(c.id)) output.set(c.writable[0], libraryReferences.get(c.id)!);
      else throw Error("Missing control " + c.id);
  }
  return output;
}
