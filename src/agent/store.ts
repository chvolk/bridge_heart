import { routeSchema } from "./routing.js";
import { goalSchema } from "./goal.js";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import path from "node:path";
import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import { z } from "zod";
import { version } from "../tools/files.js";
import type { Session } from "./types.js";

const id = z.string().uuid();
const state = z.object({
  packageRecipes: z.record(z.string()).optional(),
  mapExamples: z.record(z.string()).optional(),
  packagedSources: z.record(z.record(z.string())).optional(),
  packages: z.record(z.string()).optional(),
  route: routeSchema.optional(),
  goal: goalSchema.optional(),
  id,
  root: z.string(),
  cwd: z.string(),
  task: z.string(),
  summary: z.string(),
  todos: z.array(z.object({ task: z.string(), status: z.enum(["pending", "in_progress", "done"]) })),
  versions: z.record(z.string()),
  changed: z.array(z.string()),
  verification: z.string(),
  patches: z.string(),
  editFailures: z.record(z.string()),
  reviewed: z.boolean(),
  failure: z.string(),
  active: z.boolean(),
  tokensPerChar: z.number().min(0.15).max(0.6),
  messages: z.array(z.object({ role: z.enum(["assistant", "tool", "user"]) }).passthrough()),
});

// The virtual test runner and disk store persist the exact same fields.
export function checkpointState(session: Session) {
  return state.parse(session);
}
export class SessionStore {
  private dir: string;
  constructor(
    private root: string,
    base = path.join(homedir(), ".bridge", "sessions"),
  ) {
    this.dir = path.join(base, version(root));
  }
  private file(key: string) {
    return path.join(this.dir, id.parse(key) + ".json");
  }

  async list() {
    const names = await readdir(this.dir).catch((e: NodeJS.ErrnoException) => {
      if (e.code === "ENOENT") return [];
      throw e;
    });
    const rows = await Promise.all(
      names
        .filter((n) => n.endsWith(".json") && id.safeParse(n.slice(0, -5)).success)
        .map(async (name) => ({
          id: name.slice(0, -5),
          date: (await stat(path.join(this.dir, name))).mtime,
        })),
    );
    return rows.sort((a, b) => b.date.getTime() - a.date.getTime());
  }

  async restore(session: Session, requested?: string) {
    const key = requested ?? (await this.list())[0]?.id;
    if (!key) throw Error("No saved sessions for this directory.");
    const saved = state.parse(JSON.parse(await readFile(this.file(key), "utf8")));
    if (saved.root !== this.root || saved.id !== key) throw Error("Mismatched session");
    if (!(await stat(saved.cwd).catch(() => null))?.isDirectory()) saved.cwd = this.root;
    Object.assign(session, saved);
    if (session.goal?.status === "active") session.goal.status = "paused";
  }

  async save(session: Session) {
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    const dest = this.file(session.id);
    const temp = dest + "." + randomUUID();
    try {
      await writeFile(temp, JSON.stringify(checkpointState(session)), { mode: 0o600, flag: "wx", flush: true });
      await rename(temp, dest);
    } finally {
      await unlink(temp).catch(() => {});
    }
  }
}
