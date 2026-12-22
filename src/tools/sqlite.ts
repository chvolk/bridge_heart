import path from "node:path";
import { lstat, readFile, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { guard, sensitive } from "./scope.js";
import { disk } from "./files.js";
import { clip } from "../agent/context.js";
import type { Tool } from "./types.js";

// Only snapshot closed, small databases. No SQL or file paths from the model
// are interpolated into the SQLite connection string.
export const sqliteInspect: Tool = {
  name: "sqlite_inspect",
  access: "read",
  needsApproval: true,
  description:
    "Inspect a closed SQLite database up to 8 MB on a disposable read-only copy. List tables and schema, or sample up to 25 rows of one named ordinary table. No arbitrary SQL.",
  parameters: {
    type: "object",
    properties: {
      file_path: { type: "string", minLength: 1 },
      table: { type: "string", minLength: 1, maxLength: 120 },
      limit: { type: "integer", minimum: 1, maximum: 25 },
    },
    required: ["file_path"],
  },
  async prepare(a, ctx) {
    if (ctx.workspace !== disk) throw Error("Requires disk workspace");
    const file = path.resolve(ctx.session.cwd, String(a.file_path));
    const snapshot = async () => {
      ctx.signal?.throwIfAborted();
      await guard(ctx.session.root, file);
      const info = await lstat(file);
      if (!info.isFile() || info.size > 8000000) throw Error("Expected a small database");
      for (const suffix of ["-wal", "-shm", "-journal"]) {
        const side = await lstat(file + suffix).catch((e: NodeJS.ErrnoException) => {
          if (e.code !== "ENOENT") throw e;
        });
        if (side) throw Error("Close and checkpoint database before inspection");
      }
      const data = await readFile(file);
      if (data.subarray(0, 16).toString() !== "SQLite format 3\0") throw Error("Expected SQLite");
      return { data, stamp: createHash("sha256").update(data).digest("hex") };
    };
    const { stamp } = await snapshot();
    return {
      preview: JSON.stringify({ file, table: a.table, limit: a.limit, stamp }),
      async execute() {
        const current = await snapshot();
        if (current.stamp !== stamp) throw Error("Database changed during approval");
        const { DatabaseSync } = await import("node:sqlite");
        const dir = await mkdtemp(path.join(tmpdir(), "bridge-db-"));
        try {
          const dbFile = path.join(dir, "snapshot.db");
          await writeFile(dbFile, current.data, { flag: "wx", mode: 0o600 });
          ctx.signal?.throwIfAborted();
          const db = new DatabaseSync(dbFile, { readOnly: true, allowExtension: false });
          try {
            db.exec("PRAGMA query_only=ON; PRAGMA trusted_schema=OFF");
            const tables = db
              .prepare(
                "SELECT name FROM pragma_table_list WHERE schema='main' AND type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name LIMIT 100",
              )
              .all()
              .map((t) => String(t.name))
              .filter((n) => !sensitive(n));
            if (!a.table) return { content: JSON.stringify({ stamp, tables }) };
            const name = String(a.table);
            if (!tables.includes(name)) throw Error("Unknown or restricted table");
            const columns = db
              .prepare('SELECT name,type,"notnull",pk FROM pragma_table_info(?) LIMIT 100')
              .all(name);
            const quote = (n: string) => '"' + n.replaceAll('"', '""') + '"';
            const fields = columns
              .map((c) => String(c.name))
              .filter((k) => !/(pass|secret|token|auth|cookie|key|credential)/i.test(k));
            if (!fields.length) throw Error("No readable fields");
            const query = db.prepare(
              "SELECT " + fields.map(quote).join(",") + " FROM main." + quote(name) + " LIMIT ?",
            );
            query.setReadBigInts(true);
            const rows = query.all(Number(a.limit ?? 5));
            const content = JSON.stringify({ stamp, columns, rows }, (_, v) =>
              typeof v === "bigint" ? String(v) : v instanceof Uint8Array ? "[binary]" : v,
            );
            return { content: clip(content, 12000) };
          } finally {
            db.close();
          }
        } finally {
          await rm(dir, { recursive: true, force: true });
        }
      },
    };
  },
  async call() {
    throw Error("Prepared approval required");
  },
};
