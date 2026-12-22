import { inspectionPath } from "./tools/sins.js";
import path from "node:path";
import type { ApprovalRequest } from "./agent/types.js";
import { version } from "./tools/files.js";
import { inside, sensitive } from "./tools/scope.js";
import { parseListing } from "./tools/listing.js";

export type Grant = { key: string; label: string };

const textEditors = new Set(["file_write", "file_edit", "multi_edit", "range_edit", "apply_patch"]);

// Only group operations with a bounded, visible target. Keep arbitrary
// executable commands, multi-file writes, publishers and MCP calls exact.
export function approvalScope(req: ApprovalRequest, root: string, cwd: string): Grant {
  const { tool, args, preview } = req;
  const scope = (kind: string, target: string, label: string) => ({
    key: version(JSON.stringify([root, kind, target])),
    label,
  });
  if (tool === "shell" && typeof args.command === "string" && parseListing(args.command, root, cwd))
    return scope("listings", root, "basic directory listings in this project");
  if (
    tool === "diagnostics" &&
    typeof args.command === "string" &&
    inspectionPath(args.command) &&
    inside(root, cwd)
  )
    return scope("inspect", root, "built-in scenario checks in this project");
  if (textEditors.has(tool) && typeof args.file_path === "string" && preview) {
    const file = path.resolve(cwd, args.file_path);
    const rel = path.relative(root, file);
    if (rel && inside(root, file) && !sensitive(rel))
      return scope("edit", file, "text edits to " + JSON.stringify(rel));
  }
  if (tool === "web_fetch" && typeof args.url === "string") {
    try {
      const url = new URL(args.url);
      if (
        url.protocol === "https:" &&
        !url.port &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash
      )
        return scope("fetch", url.origin, "HTTPS page reads on " + url.origin + " (no query strings)");
    } catch {
      /* The fetch tool reports invalid URLs. */
    }
  }
  return scope("exact", JSON.stringify([cwd, tool, args, preview]), "this exact " + tool + " request");
}

// A whole input chunk must be exactly one key. Pasted lines, escape
// sequences, an existing draft and feedback all stay out of this path.
export function approvalKey(input: string, draft: string, feedback: boolean) {
  if (draft || feedback || !/^[ynaf]$/i.test(input)) return;
  return input.toLowerCase();
}
