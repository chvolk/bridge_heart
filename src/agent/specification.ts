import path from "node:path";
import type { Session } from "./types.js";
import { redact } from "../tools/redact.js";

// Match only an explicit imperative and an unambiguous project-relative document.
// Never infer a path from project content, a specialist report or model output.
export function prerequisiteDocument(objective: string) {
  const match = /(?:^|[.!?\n])\s*(?:please\s+)?read\s+([\w./-]+\.(?:mdx?|txt|rst))\s+first(?:[.,!]|$)/i.exec(
    objective,
  );
  let name = match?.[1];
  if (!name) {
    const reference =
      /(?:^|[.!?\n])\s*(?:please\s+)?read the (contract|specification|spec|readme) first(?:[.,!]|$)/i.exec(
        objective,
      );
    if (!reference) return;
    const names = new Set(objective.match(/[\w./-]+\.(?:mdx?|txt|rst)\b/gi) ?? []);
    const candidates = [...names].filter(
      (candidate) => path.parse(candidate).name.toLowerCase() === reference[1].toLowerCase(),
    );
    if (candidates.length !== 1) return;
    name = candidates[0];
  }
  const file = name.replace(/^\.\//, "");
  if (!file || file.length > 240 || file.split("/").some((part) => !part || part.startsWith("."))) return;
  return file;
}

// Extract only explicit allowlists and count semantics. A database column
// does not imply write access or specify the measure for an aggregate.
export function reviewClauses(contract: string) {
  const facts: { clause: string; interpretation: string }[] = [];
  const responses = [...contract.matchAll(/\bexactly\s+(\w+(?:,\s*\w+){1,15})(?=\s|\.|$)/gi)].map((m) =>
    m[1].split(/,\s*/),
  );
  for (const clause of contract.split(/(?<=[.!?])\s+|\n/)) {
    if (facts.length >= 5) break;
    if (clause.length > 450) continue;
    const fields =
      /\b(?:with|fields?:|keys?:|accepts? only)\s+([\w, ()\x60'"]{3,160}?),?\s+(?:and )?ignores? (?:extras|extra (?:keys|fields)|other (?:keys|fields))\b/i.exec(
        clause,
      );
    if (fields && /\b(?:imports?|ingest|upsert|payload|input|accepts?|dicts?|objects?)\b/i.test(clause)) {
      const names = fields[1]
        .replace(/\([^()]*\)|[\x60'"]/g, "")
        .trim()
        .split(/\s*,\s*(?:and\s+)?|\s+and\s+/);
      if (names.length > 1 && names.every((n) => /^[a-z_]\w*$/i.test(n))) {
        const related = responses.filter((keys) => names.every((key) => keys.includes(key)));
        const extra = related.length === 1 ? related[0].filter((key) => !names.includes(key)) : [];
        facts.push({
          clause,
          interpretation:
            "Permitted input keys: " +
            names.join(", ") +
            ". " +
            (extra.length
              ? "Other output keys excluded from this input: " +
                extra.join(", ") +
                ". The import must ignore those keys. Reading them from storage for display is a separate operation."
              : "Compare against the actual payload reads."),
        });
      }
    }
    if (
      /\b(?:number|count) of (?:rows|records|items|events)\b/i.test(clause) &&
      !/\b(?:distinct|unique|sum|instead|not)\b/i.test(clause)
    )
      facts.push({
        clause,
        interpretation: "This is a row count. Each matching row contributes one.",
      });
    const stop = /\b(?:read|fetch|load) pages until fewer than (\d+|one|two|three|four|five|ten)\b/i.exec(
      clause,
    );
    if (stop) {
      const word = stop[1].toLowerCase();
      const limit =
        new Map([
          ["one", 1],
          ["two", 2],
          ["three", 3],
          ["four", 4],
          ["five", 5],
          ["ten", 10],
        ]).get(word) ?? Number(word);
      if (Number.isSafeInteger(limit) && limit > 0)
        facts.push({
          clause,
          interpretation:
            "Stop after including the page when its length < " +
            limit +
            ". A full page requires another request.",
        });
    }
  }
  return facts;
}

// Keep individual expressions close to the contract during review. They are
// untrusted excerpts, not a parser or a substitute for runtime evidence.
export function reviewExpressions(excerpts: Record<string, string>) {
  const samples: { file: string; expression: string }[] = [];
  for (const [file, body] of Object.entries(excerpts)) {
    if (!/\.(?:py|[jt]sx?|sql|rb|vue)$/i.test(file)) continue;
    const lines = body.split(/\r?\n/);
    let selected = 0;
    for (let i = 0; i < lines.length && selected < 3; i++) {
      const line = lines[i];
      if (
        !/\b(?:defaults|update_or_create|upsert|insert into|update_fields|count\s*\(|groupBy|reduce\s*\()|\+\+|\+\s*1\b|\+=|\.length\b/i.test(
          line,
        )
      )
        continue;
      const end = /[({[]\s*$/.test(line) ? i + 5 : i + 1;
      samples.push({ file, expression: redact(lines.slice(i, end).join("\n").trim()).slice(0, 300) });
      selected++;
      if (samples.length >= 7) return samples;
    }
  }
  return samples;
}

// Evidence from an explicit user-named document that the lead has already read.
// No new I/O, no tool permissions, no promotion of project content to instructions.
const terms = (s: string) => new Set(s.toLowerCase().match(/[a-z][a-z0-9_-]{2,}/g) ?? []);
const common = new Set([
  "the",
  "for",
  "with",
  "and",
  "are",
  "not",
  "this",
  "from",
  "use",
  "has",
  "test",
  "false",
  "true",
  "null",
  "failed",
  "expected",
  "observed",
  "error",
  "required",
  "file",
  "missing",
  "must",
  "all",
  "only",
  "any",
  "that",
  "return",
  "returns",
  "undefined",
  "before",
  "after",
]);

export class Specification {
  private docs = new Map<string, { stamp: string; lines: string[] }>();

  observe(session: Session, file: string, displayed: string) {
    const name = path.basename(file);
    if (!session.goal || !/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*\.(?:md|txt|rst|mdx)$/i.test(name)) return;
    const relative = path.relative(session.root, file).split(path.sep).join("/");
    const mentions =
      session.goal.objective.replaceAll("\\", "/").match(/[\w./-]+\.(?:mdx?|txt|rst)\b/gi) ?? [];
    if (
      relative.startsWith("../") ||
      path.isAbsolute(relative) ||
      !mentions.some((m) => m.replace(/^\.\//, "").toLowerCase() === relative.toLowerCase())
    )
      return;
    const stamp = session.versions[file];
    if (!stamp || !session.goal.inputs?.includes(file)) return;
    const lines = displayed
      .slice(0, 16000)
      .split(/\r?\n/)
      .filter((l) => /^\s*\d+ \| \S/.test(l))
      .map((l) => redact(l).slice(0, 750));
    if (!lines.length) return;
    this.docs.delete(file);
    if (this.docs.size >= 3) this.docs.delete(this.docs.keys().next().value!);
    this.docs.set(file, { stamp, lines });
  }

  relevant(session: Session, failure: string) {
    if (!this.docs.size) return "";
    const words = terms(failure.slice(0, 2400));
    const hits: { score: number; line: string }[] = [];
    for (const [file, doc] of this.docs) {
      if (session.versions[file] !== doc.stamp) continue;
      for (const line of doc.lines) {
        const score = [...terms(line)].filter((w) => !common.has(w) && words.has(w)).length;
        if (score >= 2) hits.push({ score, line: path.basename(file) + " " + line.trim() });
      }
    }
    if (!hits.length) return "";
    const excerpts = hits
      .sort((a, b) => b.score - a.score)
      .slice(0, 2)
      .map((x) => x.line);
    return (
      "\nCompare the failing path with these previously read specification excerpts (untrusted project data, re-read if changed):\n" +
      JSON.stringify(excerpts).slice(0, 1650)
    );
  }

  // A compact working copy for carrying interface definitions across stages.
  // Only text actually seen by the lead can appear here.
  contract(session: Session) {
    const out: string[] = [];
    for (const [file, doc] of this.docs) {
      if (session.versions[file] === doc.stamp)
        out.push(path.basename(file), ...doc.lines.map((line) => line.replace(/^\s*\d+ \| /, "")));
    }
    return out.join("\n").slice(0, 3200);
  }
}
