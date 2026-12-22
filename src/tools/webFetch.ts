import { disk } from "./files.js";
import { endpoint } from "./network.js";
import { extract, selectionFields } from "./extract.js";
import type { Tool, ToolResult } from "./types.js";

const MAX_BYTES = 2_000_000;

/** Crude but dependency-free HTML → text. Good enough for docs pages. */
function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript|svg|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/pre)\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export const webFetchTool: Tool = {
  name: "web_fetch",
  access: "network",
  needsApproval: true,
  description:
    "Fetch a URL (http/https) and return its content as text. HTML is converted to plain text. " +
    "Use for permitted public documentation or APIs. Optional selector extracts static HTML rows and same-origin links. No crawling. Respect site rules and rate limits. Returns 6000 characters at a time. Set offset to continue.",
  parameters: {
    type: "object",
    properties: {
      offset: { type: "integer", minimum: 0, maximum: MAX_BYTES },
      ...selectionFields,
      url: {
        type: "string",
        description: "The URL to fetch",
      },
    },
    required: ["url"],
  },

  async call(input, ctx): Promise<ToolResult> {
    if (ctx.workspace !== disk) throw Error("Networking disabled in virtual workspaces");
    let url: URL;
    try {
      url = new URL(String(input.url ?? ""));
    } catch {
      return { content: `Error: invalid URL: ${String(input.url)}`, isError: true };
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { content: "Error: only http and https URLs are supported.", isError: true };
    }

    let connection: Awaited<ReturnType<typeof endpoint>> | undefined;
    try {
      const signals = [AbortSignal.timeout(30_000)];
      if (ctx?.signal) signals.push(ctx.signal);
      connection = await endpoint(url, AbortSignal.any(signals));
      const res = await connection.request(url, {
        headers: { "User-Agent": "bridge-cli", Accept: "text/html,text/plain,application/json,*/*" },

        signal: AbortSignal.any(signals),
      });

      const type = res.headers.get("content-type") ?? "";
      if (!/text|json|xml|javascript|yaml/i.test(type) && type !== "") {
        await res.body?.cancel();
        return {
          content: `Error: ${url.origin} returned non-text content (${type}).`,
          isError: true,
        };
      }

      const chunks: Uint8Array[] = [];
      let size = 0;
      if (res.body) {
        const reader = res.body.getReader();
        while (size < MAX_BYTES) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value.subarray(0, MAX_BYTES - size));
          size += value.length;
        }
        await reader.cancel();
      }
      let text = Buffer.concat(chunks).toString("utf-8");
      if (size >= MAX_BYTES) text += "\n[Response capped at 2 MB]";
      if (res.ok && input.selector) {
        if (size >= MAX_BYTES) throw Error("Snapshot too large for reliable extraction");
        text = await extract(
          text,
          {
            selector: String(input.selector),
            limit: input.limit as number | undefined,
            base: res.url || url.href,
          },
          ctx.signal,
        );
      } else if (/html/i.test(type) || /^\s*<(!doctype|html)/i.test(text)) text = htmlToText(text);

      const head = res.ok ? "" : `[HTTP ${res.status} ${res.statusText}]\n`;
      const offset = Number(input.offset ?? 0);
      return { content: head + pageText(text, offset), isError: !res.ok };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: `Error fetching ${url.origin}: ${msg}`, isError: true };
    } finally {
      await connection?.close();
    }
  },
};

export function pageText(text: string, offset: number) {
  const end = offset + 6000;
  return (
    (text.slice(offset, end) || "(empty response)") +
    (text.length > end ? "\n[More text: use web_fetch with offset " + end + "]" : "")
  );
}
