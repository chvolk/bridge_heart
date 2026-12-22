// One plausible regression per focused case. Each should pass the first
// example so rejection depends on independent behavior checks.
const substitutions: Record<string, [string, string]> = {
  "rest-list": ["id>x.after", "id>=x.after"],
  "rest-detail": ["String(r.id)===x.id", "r.id===Number(x.id)"],
  "scrape-directory": ["u.origin==='https://demo.invalid'", "true"],
  "scrape-pages": ["p[k].status!==429", "true"],
  "chart-series": ["new Date(r[0]).toISOString()", "r[0]"],
  "chart-scale": ["filter(Number.isFinite)", "map(Number).filter(Number.isFinite)"],
  "clerk-session": ["exp>now", "exp>=now"],
  "clerk-tenant": ["x.session?.orgId&&", "x.session&&"],
  "stripe-events": ["!seen.has(e.id)", "true"],
  "stripe-price": ["Number.isInteger(qty)", "typeof qty==='number'"],
  "postgres-totals": ["coalesce(sum(n),0)", "sum(n)"],
  "postgres-rank": ["desc,1", "desc,1 desc"],
  "django-verb": ["status=201", "status=200"],
  "django-search": ["if q else", "if 'q' in request.GET else"],
  "next-private": ["'private, no-store'", "id?'private, no-store':'public'"],
  "next-filter": ["?.trim()", ""],
  "ui-form": ["<main>", "<style>@media(min-width:900px){button{display:none}}</style><main>"],
  "ui-overflow": ["min-width:768px", "min-width:900px"],
};
export function mutate(id: string, reference: Map<string, string>) {
  const [[file, source]] = reference;
  const [before, after] = substitutions[id];
  if (!source.includes(before)) throw Error(id + " stale regression");
  return new Map([[file, source.replace(before, after)]]);
}
