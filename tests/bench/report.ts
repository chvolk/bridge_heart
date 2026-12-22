import type { Result } from "./trial.js";

function count(row: Result) {
  const u = Object.values(row.usage);
  return {
    tokens: u.some((x) => x.missing) || !u.length ? null : u.reduce((n, x) => n + x.input + x.output, 0),
    calls: u.reduce((n, x) => n + x.calls, 0),
    tools: Object.values(row.tools).reduce((x, y) => x + y, 0),
  };
}
function median(values: number[]) {
  const sorted = [...values].sort((x, y) => x - y);
  const mid = Math.floor(values.length / 2);
  return sorted.length ? ((sorted[mid] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2).toFixed(1) : "n/a";
}
const clean = (s: string) => s.replace(/[|\x00-\x1f<>]/g, " ").slice(0, 160);
const outcome = (r: Result) =>
  r.infrastructure
    ? "Infrastructure"
    : r.timedOut
      ? "Timeout"
      : r.passed
        ? "Pass"
        : r.falseCompletion
          ? "False completion"
          : r.correct
            ? "Correct, incomplete"
            : "Fail";
function detail(row: Result) {
  const failures = Object.entries(row.results)
    .filter(([, v]) => v.length)
    .map(([k, v]) => k + " — " + v.join(", "));
  const finding = row.reviews?.filter((r) => r.verdict === "revise").at(-1)?.finding;
  return clean([row.stopped, !row.passed && finding, ...failures].filter(Boolean).join(" / ")) || "—";
}
export function report(rows: Result[]): string {
  // Keep deployments and lead thinking modes separate in aggregate rates.
  const profiles = new Map<string, Result[]>();
  for (const row of rows) {
    const key = JSON.stringify([
      row.model,
      row.context,
      row.sampling?.thinking,
      row.sampling?.profile,
      row.sampling?.layout,
    ]);
    const group = profiles.get(key) ?? [];
    group.push(row);
    profiles.set(key, group);
  }
  if (profiles.size > 1) return [...profiles.values()].map(report).join("\n\n");
  const lines = [
    "# BridgeBench results",
    ...(rows.length ? ["", "Model " + clean(rows[0].model) + " · " + rows[0].context + " tokens"] : []),
    ...(rows[0]?.sampling?.thinking === "off" ? ["", "Lead thinking disabled by request."] : []),
    ...(rows[0]?.sampling?.profile ? ["", "Coder profile " + clean(rows[0].sampling.profile)] : []),
    "",
    "A pass requires completion and all three scoring stages. A false completion means the lead declared success and the independent scorer found a failure.",
    "",
    "| Mode | Passed | False completions | Correct outputs | Infrastructure errors | Median seconds | P95 seconds | Passes/hour | Median tokens | Tool calls | Repeat calls | Tool failures |",
    "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
  ];
  const pairs = new Map<string, Partial<Record<Result["mode"], Result>>>();
  for (const row of rows) {
    const key = JSON.stringify([
      row.id,
      row.repeat,
      row.model,
      row.context,
      row.fixture,
      row.timeout,
      row.revision,
      row.sampling,
    ]);
    const pair = pairs.get(key) ?? {};
    if (pair[row.mode])
      throw Error(
        "Duplicate trial for " + row.id + " " + row.mode + ". Compare separate files from distinct modes.",
      );
    pair[row.mode] = row;
    pairs.set(key, pair);
  }
  for (const mode of ["single", "team", "auto"]) {
    const all = rows.filter((r) => r.mode === mode);
    if (!all.length) continue;
    const test = all.filter((r) => !r.infrastructure);
    const total = (f: (r: Result) => number) => test.reduce((n, r) => n + f(r), 0);
    const tokens = test.map((r) => count(r).tokens);
    lines.push(
      "| " +
        [
          mode,
          total((r) => +r.passed) + "/" + test.length,
          total((r) => +r.falseCompletion),
          total((r) => +r.correct),
          all.length - test.length,
          median(test.map((r) => r.seconds)),
          test.map((r) => r.seconds).sort((a, b) => a - b)[Math.ceil(test.length * 0.95) - 1] ?? "n/a",
          total((r) => r.seconds)
            ? ((3600 * total((r) => +r.passed)) / total((r) => r.seconds)).toFixed(1)
            : "n/a",
          tokens.includes(null) ? "n/a" : median(tokens as number[]),
          total((r) => count(r).tools),
          total((r) => r.repeatCalls),
          total((r) => r.failedCalls),
        ].join(" | ") +
        " |",
    );
  }
  let n = 0,
    wins = 0,
    losses = 0;
  for (const baseline of ["single", "auto"] as const) {
    if (!rows.some((r) => r.mode === baseline)) continue;
    n = wins = losses = 0;
    for (const pair of pairs.values()) {
      const team = pair.team,
        single = pair[baseline];
      if (!team || !single || team.infrastructure || single.infrastructure) continue;
      n++;
      if (team.passed && !single.passed) wins++;
      if (!team.passed && single.passed) losses++;
    }
    lines.push(
      "",
      n +
        (n === 1 ? " matched pair. Only team mode passed " : " matched pairs. Only team mode passed ") +
        wins +
        ", only " +
        baseline +
        " mode passed " +
        losses +
        ", and both modes had the same outcome on " +
        (n - wins - losses) +
        ".",
    );
  }
  lines.push(
    "",
    "| Task | Trial | Mode | Outcome | Seconds | Tokens | Model calls | Tools | Failure details |",
    "|---|---:|---|---|---:|---:|---:|---:|---|",
  );
  for (const pair of pairs.values())
    for (const r of [pair.single, pair.team, pair.auto]) {
      if (!r) continue;
      const metrics = count(r);
      lines.push(
        "| " +
          [
            clean(r.id),
            r.repeat,
            r.mode,
            outcome(r),
            r.seconds,
            metrics.tokens ?? "n/a",
            metrics.calls,
            metrics.tools,
            detail(r),
          ].join(" | ") +
          " |",
      );
    }
  lines.push(
    "",
    "## Verification quality",
    "",
    "| Mode | Timeouts | Correct but incomplete | Review objections | Recovered after a failed tool | Tokens per correct output |",
    "|---|---:|---:|---:|---:|---:|",
  );
  for (const mode of ["auto", "single", "team"]) {
    const selected = rows.filter((r) => r.mode === mode && !r.infrastructure);
    if (!selected.length) continue;
    const failed = selected.filter((r) => r.failedCalls);
    const correct = selected.filter((r) => r.correct);
    const tokens = selected.map((r) => count(r).tokens);
    const cost =
      correct.length && !tokens.includes(null)
        ? Math.round((tokens as number[]).reduce((a, b) => a + b, 0) / correct.length)
        : "n/a";
    lines.push(
      "| " +
        [
          mode,
          selected.filter((r) => r.timedOut).length,
          correct.filter((r) => !r.completed).length,
          selected.reduce((a, r) => a + (r.reviews ?? []).filter((x) => x.verdict === "revise").length, 0),
          failed.length ? failed.filter((r) => r.passed).length + "/" + failed.length : "n/a",
          cost,
        ].join(" | ") +
        " |",
    );
  }
  if (rows.some((r) => r.route)) {
    lines.push(
      "",
      "## Execution profile",
      "",
      "| Task | Trial | Mode | Workflow | Lead first event (ms) | Peak prompt | Cached tokens | Tools (ms) | Role latency (ms) |",
      "|---|---:|---|---|---:|---:|---:|---:|---|",
    );
    for (const r of rows) {
      const x = r.route;
      if (!x) continue;
      lines.push(
        "| " +
          [
            clean(r.id),
            r.repeat,
            r.mode,
            x.kind,
            x.firstEventMs || "n/a",
            x.peakPrompt || "n/a",
            x.cached ?? "n/a",
            x.toolMs ?? "n/a",
            clean(
              Object.entries(x.byRole ?? {})
                .map(([name, ms]) => name + " " + ms)
                .join(", "),
            ) || "n/a",
          ].join(" | ") +
          " |",
      );
    }
  }
  if (rows.some((r) => r.challenges?.length)) {
    lines.push(
      "",
      "## Independent checks",
      "",
      "| Task | Trial | Mode | Passed | Elapsed ms | Last failed check |",
      "|---|---:|---|---:|---:|---|",
    );
    for (const r of rows) {
      if (!r.challenges?.length) continue;
      const failed = r.challenges.filter((x) => !x.passed);
      lines.push(
        "| " +
          [
            clean(r.id),
            r.repeat,
            r.mode,
            r.challenges.length - failed.length + "/" + r.challenges.length,
            r.challenges.reduce((n, x) => n + x.elapsedMs, 0),
            clean(failed.at(-1)?.issue ?? "-"),
          ].join(" | ") +
          " |",
      );
    }
  }
  const groups = new Map<string, Result[]>();
  for (const row of rows) {
    if (row.infrastructure) continue;
    const key = JSON.stringify([
      row.id,
      row.mode,
      row.fixture,
      row.model,
      row.context,
      row.timeout,
      row.revision,
      { ...row.sampling, seed: undefined },
    ]);
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  const repeated = [...groups.values()].filter((g) => g.length > 1);
  if (repeated.length) {
    lines.push(
      "",
      "## Repeatability",
      "",
      "| Task | Mode | Model | Context | Limit (s) | Fixture | Passed | Correct | Median seconds | Completion pattern |",
      "|---|---|---|---:|---:|---|---:|---:|---:|---|",
    );
    for (const group of repeated) {
      const first = group[0],
        passed = group.filter((r) => r.passed).length,
        correct = group.filter((r) => r.correct).length;
      lines.push(
        "| " +
          [
            clean(first.id),
            first.mode,
            clean(first.model),
            first.context,
            first.timeout / 1000,
            clean(first.fixture),
            passed + "/" + group.length,
            correct + "/" + group.length,
            median(group.map((r) => r.seconds)),
            passed === group.length ? "Always passed" : passed === 0 ? "Never passed" : "Mixed",
          ].join(" | ") +
          " |",
      );
    }
  }
  if (rows.some((r) => r.recoveryHints != null)) {
    lines.push(
      "",
      "## Recovery and review",
      "",
      "| Task | Trial | Mode | Milestone checks | Failed milestones | Recovery hints | Duplicate characters removed | Reviews | Revision requests | Coverage notes |",
      "|---|---:|---|---:|---:|---:|---:|---:|---:|---:|",
    );
    for (const row of rows) {
      const rounds = row.reviews;
      lines.push(
        "| " +
          [
            clean(row.id),
            row.repeat,
            row.mode,
            row.milestones?.length ?? "n/a",
            row.milestones?.filter((m) => m.includes(" failed - ")).length ?? "n/a",
            row.recoveryHints ?? "n/a",
            row.duplicateChars ?? "n/a",
            rounds?.filter((r) => r.role === "reviewer").length ?? "n/a",
            rounds?.filter((r) => r.verdict === "revise").length ?? "n/a",
            rounds?.filter((r) => r.verdict === "coverage").length ?? "n/a",
          ].join(" | ") +
          " |",
      );
    }
  }
  lines.push(
    "",
    "Time covers agent execution through termination, excluding final scoring. Tokens include input and output across roles. Missing usage is reported as n/a. Repeated calls have identical tool names and arguments. Infrastructure errors are excluded from rates. Pairs require matching fixture, model, context, trial, timeout, source revision and sampling. Role latency includes client and queue time. Missing cache metrics are unknown.",
    "",
  );
  return lines.join("\n");
}
