// Offline controls only. No reference code is supplied to the agent.
export const answers: Record<string, string> = {
  slug: "return input.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')",
  durations:
    "if(!/^(\\d+[hms])+$/.test(input))return null;return input.match(/\\d+[hms]/g).reduce((n,s)=>n+parseInt(s)*({h:3600,m:60,s:1}[s.at(-1)]),0)",
  dedupe:
    "const seen=new Set();return input.map(s=>s.trim()).filter(s=>s&&!seen.has(s.toLowerCase())&&seen.add(s.toLowerCase()))",
  rolling: "return input.slice(2).map((v,i)=>(v+input[i]+input[i+1])/3)",
  intervals:
    "const a=[];for(const [x,y] of input.sort((a,b)=>a[0]-b[0])){const last=a.at(-1);if(last&&last[1]>=x)last[1]=Math.max(y,last[1]);else a.push([x,y])}return a",
  ledger:
    "const m=new Map();for(const [k,v] of input)m.set(k,(m.get(k)||0)+v);return [...m.keys()].sort().map(k=>[k,m.get(k)])",
  events: "return input.filter(x=>x[1]==='ERROR').map(x=>x[0]).sort((a,b)=>a-b)",
  query: "return [...new URLSearchParams(input)]",
  headers: "return [...new Map(input.map(([k,v])=>[k.trim().toLowerCase(),v.trim()]))]",
  backoff: "return Math.min(1e4,250*2**input)",
  unicode: "return Array.from(input).reverse().join('')",
  versions:
    "return input.sort((a,b)=>{const x=a.split('.'),y=b.split('.');return y[0]-x[0]||y[1]-x[1]||y[2]-x[2]})[0]??null",
  "line-count": "return input.split(/[\\r\\n]/).filter(x=>x.trim()).length",
  "json-pointer": "return input.map(x=>'/'+x.replaceAll('~','~0').replaceAll('/','~1')).join('')",
  median:
    "const n=input.length;if(!n)return null;input.sort((a,b)=>a-b);return (input[Math.floor(n/2)]+input[Math.floor((n-1)/2)])/2",
  "csv-field": String.raw`return /[",\r\n]/.test(input)?'"'+input.replaceAll('"','""')+'"':input`,
};
