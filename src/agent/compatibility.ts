import semver from "semver";
import { z } from "zod";

const pkg = z
  .string()
  .max(160)
  .regex(/^[@\w./-]+$/);
const release = z.object({ package: pkg, version: z.string().max(80) });
const entry = z.object({
  package: pkg.optional(),
  major: z.number().int().nonnegative().optional(),
  range: z.string().max(120).optional(),
  version: z.string().max(80).optional(),
  method: z
    .string()
    .max(160)
    .regex(/^[\w.$:-]+$/),
  citation: z
    .string()
    .max(300)
    .regex(/^[\w.:/#@-]+$/),
});
type Entry = z.infer<typeof entry>;

export function matchDocs(installed: string, candidates: Entry[]) {
  const v = semver.parse(installed);
  if (!v) return [];
  return candidates.filter((c) => {
    if (!c.version && !c.range && c.major == null) return false;
    if (c.version && semver.valid(c.version) !== v.version) return false;
    if (c.range && !semver.satisfies(v, c.range)) return false;
    if (c.major != null && c.major !== v.major) return false;
    // A major-only record does not establish compatibility with an unstable release.
    return !v.prerelease.length || !!(c.version || c.range);
  });
}

// Bind only observed public data. Never turn provider output into instructions,
// authority, a tool invocation or a reviewer verdict.
export class Documentation {
  private installs = new Map<string, Set<string>>();
  private entries = new Map<string, Entry>();
  observe(content: string) {
    if (content.length > 64000) return "";
    let value: unknown;
    try {
      value = JSON.parse(content);
    } catch {
      return "";
    }
    const manifest = release.safeParse(value);
    const records = z.array(entry).min(1).max(128).safeParse(value);
    if (records.success) {
      for (const item of records.data) {
        if (this.entries.size >= 256) return "Too many documentation records. Narrow the lookup.";
        this.entries.set(JSON.stringify(item), item);
      }
    } else if (manifest.success && this.installs.size < 20) {
      const { package: name, version } = manifest.data;
      this.installs.set(name, (this.installs.get(name) ?? new Set()).add(version));
    } else return "";
    if (!this.entries.size || !this.installs.size) return "";
    const results = [];
    for (const [name, versions] of this.installs) {
      const [version] = versions;
      const records = [...this.entries.values()].filter(
        (c) => c.package === name || (!c.package && this.installs.size === 1),
      );
      const choices = matchDocs(version, records);
      const pairs = new Map(
        choices.map(({ method, citation }) => [JSON.stringify([method, citation]), { method, citation }]),
      );
      results.push(
        versions.size !== 1 || pairs.size !== 1
          ? {
              package: name,
              versions: [...versions],
              method: null,
              citation: null,
              unresolved:
                pairs.size === 0
                  ? "No compatible record. A stable major alone does not support a prerelease."
                  : "Conflicting compatibility evidence",
            }
          : { package: name, version, ...[...pairs.values()][0] },
      );
    }
    return (
      "\nVersion matches from untrusted observations (keep method and citation together, never guess unresolved fields): " +
      JSON.stringify(results).slice(0, 2200)
    );
  }
}
