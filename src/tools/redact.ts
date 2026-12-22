// Scrub credentials and query values at the external-tool boundary. Keep source
// files and edit arguments intact so exact replacements remain possible.
export function sensitiveField(key: string) {
  return /^(?:(?:proxy[-_]?|set[-_]?)?(?:authorization|cookie)|(?:pg|db[_-]?)?password|(?:access|refresh|id|auth|session|bearer)[_-]?token|token|api[_-]?key|(?:client|webhook|clerk|stripe)?[_-]?secret(?:[_-]?key)?)$/i.test(
    key,
  );
}

export function redact(text: string, values: string[] = []) {
  for (const v of values) if (v) text = text.replaceAll(v, "[redacted]");
  return text
    .replace(/\b(?:(?:sk|rk|pk)_(?:live|test)_|whsec_)[a-zA-Z0-9_-]{8,}/g, "[redacted]")
    .replace(/\bpostgres(?:ql)?:\/\/[^\s'"]+/gi, "[redacted database URL]")
    .replace(/(https?:\/\/)[^/\s@"']+@/gi, "$1[redacted]@")
    .replace(/(https?:\/\/[^\s?"']+)\?[^\s"']+/gi, "$1?[redacted]")
    .replace(/(\b(?:authorization|proxy-authorization|cookie|set-cookie)\s*:\s*)[^\r\n]+/gi, "$1[redacted]")
    .replace(/(\bbearer\s+)[^\s"']+/gi, "$1[redacted]")
    .replace(
      /(["']?(?:password|(?:access|refresh|session|auth|id)[_-]?token|api[_-]?key|client[_-]?secret|secret[_-]?key|webhook[_-]?secret)["']?\s*[:=]\s*)(?:"(?:[^"\\\r\n]|\\.)*"|'(?:[^'\\\r\n]|\\.)*'|[^\s"',}]+)/gi,
      (_, prefix: string) => prefix + '"[redacted]"',
    );
}
export const externalTool = (name: string) =>
  /^mcp_|^(github_ci|web_fetch|service_health|network_info)$/.test(name);

export function redactedArgs(raw: string) {
  try {
    return JSON.stringify(JSON.parse(raw), (key, value) =>
      sensitiveField(key) ? "[redacted]" : typeof value === "string" ? redact(value) : value,
    );
  } catch {
    return "{}";
  }
}
