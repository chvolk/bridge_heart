// Only compare explicit requirements to typed observations from a tool.
// A matching total alone can't establish membership or ownership.
export interface Group {
  parent: string;
  members: string[];
}
export interface Fact {
  label: string;
  count: number;
  members?: string[];
  groups?: Group[];
}

const key = (s: string) => s.trim().toLowerCase();
const numerals = "zero one two three four five six seven eight nine ten eleven twelve".split(" ");
const number = "(\\d{1,5}|" + numerals.join("|") + ")";
const identifier = /^[\p{L}\p{N}][\p{L}\p{N} _'’+-]{0,63}$/u;

function list(text: string) {
  const values = text.split(/,\s*(?:and\s+)?/i).map((s) => s.trim());
  if (values.every((v) => identifier.test(v)) && new Set(values.map(key)).size === values.length)
    return values;
}

function roster(text: string, count: number): Group[] | undefined {
  const groups: Group[] = [];
  const parents = new Set<string>();
  for (const item of text.split(/(?<=\))\s*[,;]\s*(?:and\s+)?/i)) {
    const match = /^([^()]+?)\s*\(([^()]+)\)$/.exec(item.trim());
    if (!match) return;
    const parent = match[1].trim();
    const members = list(match[2]);
    if (!identifier.test(parent) || !members || parents.has(key(parent))) return;
    parents.add(key(parent));
    groups.push({ parent, members });
  }
  if (groups.reduce((n, g) => n + g.members.length, 0) === count) return groups;
}

// Limit inference to affirmative, unambiguous quantities for known labels.
// Ranges, examples, conflicting totals and partial lists are left to review.
export function requirement(objective: string, label: string): (Fact & { enumeration?: string }) | undefined {
  if (!/^[a-z][a-z0-9 _-]{0,63}$/i.test(label)) return;
  const pattern = new RegExp("\\b" + number + "\\s+(?:named\\s+)?" + label + "\\b", "gi");
  const matches = [...objective.matchAll(pattern)];
  if (matches.length !== 1) return;
  const match = matches[0];
  const before = objective.slice(0, match.index).trimEnd();
  const after = objective.slice(match.index! + match[0].length);
  const exact = /\bexactly$/i.test(before);
  if (!exact && !/(?:^|\b(?:include|with|of|and|create|contain|contains|has|have))$/i.test(before)) return;
  if (
    /\b(?:not|without|exclude|for example|at least|at most|up to|instead of|minimum of|maximum of|example)\b[^.!?;]{0,100}$/i.test(
      before,
    )
  )
    return;
  if (/^\s+(?:or more|or fewer|or less|per\b|each\b)/i.test(after)) return;
  const count = /^\d/.test(match[1]) ? Number(match[1]) : numerals.indexOf(key(match[1]));
  const fact: Fact = { label, count };
  const inline = /^\s*\(([^()]+)\)/.exec(after);
  if (inline) {
    const members = list(inline[1]);
    if (members?.length === count) fact.members = members;
  }
  const enumeration = /^[^.:!?()]{0,100}:\s*([^.!?]+)(?:[.!?]|$)/.exec(after);
  if (exact && enumeration) {
    const groups = roster(enumeration[1], count);
    if (groups && !/\b(?:example|such as|including|e\.g)\b/i.test(enumeration[0].split(":")[0]))
      return { ...fact, groups, enumeration: enumeration[1] };
  }
  return fact;
}

function difference(wanted: string[], actual: string[]) {
  const remaining = actual.map(key);
  const missing = wanted.filter((name) => {
    const i = remaining.indexOf(key(name));
    if (i < 0) return true;
    remaining.splice(i, 1);
    return false;
  });
  return [
    missing.length && "missing " + missing.join(", "),
    remaining.length && "unexpected " + remaining.slice(0, 12).join(", "),
  ]
    .filter(Boolean)
    .join(", ");
}

export function compareFacts(objective: string, facts: Fact[]) {
  const errors: string[] = [];
  const checked: string[] = [];
  for (const fact of facts) {
    const expected = requirement(objective, fact.label);
    if (!expected) continue;
    checked.push(fact.label);
    if (expected.count !== fact.count)
      errors.push(fact.label + ": expected " + expected.count + ", found " + fact.count);
    if (expected.members) {
      const diff = difference(expected.members, fact.members ?? []);
      if (diff) errors.push(fact.label + ": " + diff);
    }
    if (expected.groups) {
      const observed = fact.groups ?? [];
      for (const group of expected.groups) {
        const actual = observed.filter((g) => key(g.parent) === key(group.parent));
        if (actual.length > 1) errors.push("Duplicate parent " + group.parent);
        const diff = difference(
          group.members,
          actual.flatMap((g) => g.members),
        );
        if (diff) errors.push(group.parent + " " + fact.label + ": " + diff);
      }
      for (const group of observed)
        if (group.members.length && !expected.groups.some((g) => key(g.parent) === key(group.parent)))
          errors.push(fact.label + ": unexpected group " + group.parent);
    }
  }
  return { checked, errors };
}

// Cross-check a single explicitly named JSON output against matching arrays.
// Read only the final bytes. Intermediate edits can be intentionally partial.
export function jsonIssues(objective: string, filename: string, current: string): string[] {
  if (!/\.json$/i.test(filename) || !/\bexactly\b/i.test(objective)) return [];
  const files = new Set(objective.match(/[\w.-]+\.json\b/gi));
  if (files.size !== 1 || !files.has(filename)) return [];
  let data: unknown;
  try {
    data = JSON.parse(current);
  } catch {
    return [filename + " is not valid JSON"];
  }
  if (!data || typeof data !== "object") return [];
  const facts: Fact[] = [];
  const name = (item: unknown) => {
    if (typeof item === "string") return item;
    if (item && typeof item === "object" && "name" in item && typeof item.name === "string") return item.name;
  };
  const groupSpecs = [...objective.matchAll(/\bexactly\s+\w+\s+(?:named\s+)?([a-z][\w-]*)/gi)]
    .map((match) => requirement(objective, match[1]))
    .filter((spec) => spec?.groups !== undefined);
  const fields = Array.isArray(data) ? [["", data] as const] : Object.entries(data);
  for (const [label, rows] of fields) {
    if (!Array.isArray(rows)) continue;
    const expected = requirement(objective, label);
    if (expected && !expected.groups) {
      const names = rows.map(name);
      if (!expected.members || names.every((v) => v !== undefined))
        facts.push({ label, count: rows.length, members: names.filter((v) => v !== undefined) });
    }
    // For example, teams[].members or screens[].buttons. Avoid guessing
    // which collection owns a list if none of the named parents are present.
    for (const spec of groupSpecs) {
      if (!spec?.groups) continue;
      const field = spec.label;
      const parents = new Set(spec.groups.map((g) => key(g.parent)));
      if (!rows.some((row) => parents.has(key(name(row) ?? "")) && Object.hasOwn(row, field))) continue;
      const groups: Group[] = [];
      for (const row of rows) {
        const parent = name(row);
        if (!parent || typeof row !== "object" || !Array.isArray(row[field])) continue;
        groups.push({ parent, members: row[field].map((item: unknown) => name(item) ?? "(unnamed)") });
      }
      facts.push({ label: field, groups, count: groups.reduce((n, g) => n + g.members.length, 0) });
    }
  }
  return compareFacts(objective, facts).errors.map((issue) => filename + " " + issue);
}

// Opt-in for nested data fields only. The tool still validates the expanded
// arguments and the operator sees the full proposal before any mutation.
export interface GroupedInput {
  applies?: (objective: string) => boolean;
  collection: string;
  name: string;
  members: string;
}

// Only project for the lead's construction step. The durable objective, the
// approval payload and the reviewer always keep the complete specification.
export function projectGoal(objective: string, field: GroupedInput, tool: string) {
  if (field.applies && !field.applies(objective)) return objective;
  const spec = requirement(objective, field.members);
  if (!spec?.groups || !spec.enumeration) return objective;
  const parents = spec.groups.map((g) => g.parent).join(", ");
  return objective.replace(
    spec.enumeration,
    () =>
      parents +
      ". Bridge automatically attaches all " +
      spec.count +
      " named " +
      field.members +
      " from the original request in " +
      tool +
      ". Only supply parent rows in " +
      field.collection +
      " and omit the " +
      field.members +
      " property",
  );
}

export function applyGroups(args: Record<string, unknown>, binding: GroupedInput, groups: Group[]) {
  const rows = args[binding.collection] as Record<string, unknown>[];
  if (!Array.isArray(rows)) throw Error("Missing " + binding.collection);
  const missing: string[] = [];
  for (const { parent, members } of groups) {
    const matches = rows.filter((r) => key(String(r[binding.name])) === key(parent));
    if (matches.length > 1) throw Error("Duplicate parent " + parent);
    const row = matches[0];
    if (!row) {
      missing.push(parent);
      continue;
    }
    const existing = (row[binding.members] ?? []) as string[];
    const extra = existing.filter((m) => !members.some((v) => key(v) === key(m)));
    if (extra.length) throw Error(parent + ": unexpected " + binding.members + " " + extra.join(", "));
    row[binding.members] = [...members];
  }
  if (missing.length)
    throw Error(
      "Missing required parents in " +
        binding.collection +
        ": " +
        missing.join(", ") +
        ". Include parent entries only. The named " +
        binding.members +
        " are supplied from the goal.",
    );
}
