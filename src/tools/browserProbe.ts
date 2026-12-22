import path from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { z } from "zod";
import { disk } from "./files.js";
import { guard } from "./scope.js";
import { discover } from "./providers.js";
import type { Tool } from "./types.js";

const schema = {
  width: z.number().int().min(320).max(1920).optional(),
  watch: z.array(z.string().min(1).max(100)).max(8).optional(),
  clicks: z.array(z.string().min(1).max(140)).max(12).optional(),
};
// Pair observations with the action that produced them. Keep absent,
// non-numeric or unsafe values distinct from a genuine zero change.
function changes(timeline: (string | null)[][], clicks: string[]) {
  function integer(raw: string | null) {
    return raw !== null && /^-?\d+$/.test(raw) && Number.isSafeInteger(Number(raw)) ? Number(raw) : null;
  }
  return timeline.slice(1).map((row, i) => ({
    click: clicks[i],
    deltas: row.map((text, j) => {
      const before = integer(timeline[i][j]),
        after = integer(text);
      if (before === null || after === null) return null;
      const delta = after - before;
      return Number.isSafeInteger(delta) ? delta : null;
    }),
  }));
}
export const browserProbe: Tool = {
  name: "browser_probe",
  description:
    "Inspect a static web app in sandboxed Chromium with Playwright MCP. Supply index.html and all relative JS/CSS assets in files. Optional width, selectors or button labels to click and watch selectors for text, integer deltas, rendered size and fill (e.g. chart bars). Returns geometry, sampled contrast on solid backgrounds, focus candidates, accessibility tree and errors. No external network or inline scripts.",
  parameters: {
    type: "object",
    properties: {
      files: {
        type: "array",
        items: { type: "string", pattern: "^[a-zA-Z0-9_./-]+\\.(html|js|css)$" },
        uniqueItems: true,
        minItems: 1,
        maxItems: 30,
      },
      watch: { type: "array", items: { type: "string", minLength: 1, maxLength: 100 }, maxItems: 8 },
      clicks: { type: "array", items: { type: "string", minLength: 1, maxLength: 140 }, maxItems: 12 },
      width: { type: "integer", minimum: 320, maximum: 1920 },
    },
    required: ["files"],
  },
  async call({ files, ...args }, ctx) {
    const map = new Map<string, string>();
    let size = 0;
    for (const name of files as string[]) {
      if (name.split("/").some((part) => part.startsWith(".") || !part))
        throw Error("Use relative project paths");
      const file = path.resolve(ctx.session.root, name);
      if (ctx.workspace === disk) await guard(ctx.session.root, file, true);
      const value = await ctx.workspace.read(file);
      if (value === null) throw Error("Missing file: " + name);
      if ((size += value.length) > 2000000) throw Error("App snapshot too large");
      map.set(name, value);
    }
    const index = [...map.keys()].find((n) => n === "index.html" || n.endsWith("/index.html"));
    if (!index) throw Error("Include index.html");
    const dir = index.slice(0, -"index.html".length);
    const snapshot = new Map(
      [...map].filter(([key]) => key.startsWith(dir)).map(([key, value]) => [key.slice(dir.length), value]),
    );
    const { inBrowser } = await import("./browser.js");
    const server = new McpServer({ name: "bridge-playwright", version: "1" });
    const client = new Client({ name: "bridge", version: "1" });
    const [local, remote] = InMemoryTransport.createLinkedPair();
    server.registerTool("inspect", { inputSchema: schema }, async ({ clicks, width, watch }) => {
      const errors: string[] = [];
      const result = await inBrowser(
        snapshot,
        async (page) => {
          const timeline: (string | null)[][] = [];
          const capture = async () => {
            if (!watch?.length) return;
            timeline.push(
              await page.evaluate(
                (selectors) =>
                  selectors.map((s) => document.querySelector(s)?.textContent?.trim().slice(0, 60) ?? null),
                watch,
              ),
            );
          };
          await capture();
          let completed = 0;
          for (const selector of clicks ?? []) {
            try {
              const named = page.getByRole("button", { name: selector, exact: true });
              const target = (await named.count()) === 1 ? named : page.locator("css=" + selector).first();
              await target.click();
              completed++;
              await capture();
            } catch (e) {
              errors.push(String(e).slice(0, 280));
              break;
            }
          }
          const buttons = await page
            .locator("button,input[type=submit],input[type=button]")
            .evaluateAll((nodes) =>
              nodes.slice(0, 40).map((n) => ({
                id: n.id,
                parent: n.parentElement?.id,
                label: (n instanceof HTMLInputElement
                  ? (n.getAttribute("value") ?? (n.type === "submit" ? "Submit" : ""))
                  : n.textContent
                )
                  ?.trim()
                  .slice(0, 80),
                disabled: n.matches(":disabled"),
              })),
            );
          const scripts = await page
            .locator("script")
            .evaluateAll((nodes) =>
              nodes.slice(0, 12).map((n) => n.getAttribute("src") ?? "inline (blocked)"),
            );
          const layout = await page.evaluate(() => {
            const width = document.documentElement.clientWidth;
            const all = Array.from(
              document.querySelectorAll<HTMLElement>(
                "main,header,nav,h1,h2,article,p,label,button,input,select,textarea,a[href],[tabindex],svg,canvas,table",
              ),
            ).slice(0, 80);
            // Skip layered, translucent or image-backed text. Report sampled
            // ratios as evidence, not a complete accessibility verdict.
            const measure = {
              luminance(color: string) {
                const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(color);
                if (!rgb) return;
                return rgb
                  .slice(1)
                  .map((v) => Number(v) / 255)
                  .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
                  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
              },
              contrast(el: HTMLElement) {
                if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())) return;
                const fg = this.luminance(getComputedStyle(el).color);
                if (fg === undefined) return;
                let bg;
                for (let n: HTMLElement | null = el; n; n = n.parentElement) {
                  const s = getComputedStyle(n);
                  if (s.opacity !== "1" || s.filter !== "none") return;
                  if (bg !== undefined) continue;
                  if (s.backgroundImage !== "none") return;
                  if (s.backgroundColor === "rgba(0, 0, 0, 0)") continue;
                  bg = this.luminance(s.backgroundColor);
                  if (bg === undefined) return;
                }
                bg ??= 1;
                return Math.round((100 * (Math.max(fg, bg) + 0.05)) / (Math.min(fg, bg) + 0.05)) / 100;
              },
            };
            const nodes = all
              .map((el) => {
                const r = el.getBoundingClientRect(),
                  style = getComputedStyle(el);
                const id = el.tagName.toLowerCase() + (el.id ? "#" + el.id.slice(0, 60) : "");
                return {
                  id,
                  box: [r.x, r.y, r.width, r.height].map(Math.round),
                  font: style.fontSize,
                  sizing: style.boxSizing,
                  margin: style.margin,
                  padding: style.padding,
                  color: style.color,
                  background: style.backgroundColor,
                  contrast: measure.contrast(el),
                  focusable:
                    el.tabIndex >= 0 && !el.matches(":disabled,[inert]") && style.visibility === "visible",
                  outside: r.left < -1 || r.right > width + 1,
                  clipped:
                    el.scrollWidth > el.clientWidth + 1 && ["hidden", "clip"].includes(style.overflowX),
                };
              })
              .filter((n) => n.box[2] > 0 && n.box[3] > 0);
            const overflow = document.documentElement.scrollWidth - width;
            const groups = [];
            const parents = new Set(all.map((n) => n.parentElement));
            for (const parent of parents) {
              if (!parent || parent.childElementCount < 2 || groups.length >= 5) continue;
              const style = getComputedStyle(parent);
              if (!/(grid|flex)$/.test(style.display)) continue;
              const rows = new Map<number, number>();
              for (const el of Array.from(parent.children).slice(0, 24)) {
                const rect = el.getBoundingClientRect();
                if (!rect.width || !rect.height) continue;
                const top = Math.round(rect.top);
                rows.set(top, (rows.get(top) ?? 0) + 1);
              }
              if (!rows.size) continue;
              groups.push({
                parent: (parent.id ? "#" + parent.id : parent.localName).slice(0, 60),
                display: style.display,
                gap: style.gap,
                tracks: style.display.endsWith("grid")
                  ? style.gridTemplateColumns.slice(0, 120)
                  : style.flexFlow,
                childrenPerTop: [...rows.values()],
              });
            }
            const media = [];
            for (const sheet of Array.from(document.styleSheets).slice(0, 20)) {
              try {
                for (const rule of Array.from(sheet.cssRules).slice(0, 250)) {
                  if (rule instanceof CSSMediaRule && media.length < 8)
                    media.push([rule.conditionText.slice(0, 100), matchMedia(rule.conditionText).matches]);
                }
              } catch {
                /* Opaque-origin stylesheets can be applied without exposing their rules. */
              }
            }
            return {
              width,
              overflow,
              ...(groups.length ? { groups } : {}),
              ...(media.length ? { media } : {}),
              ...(overflow > 0
                ? {
                    hint:
                      "Overflow by " +
                      overflow +
                      "px. Check margins, padding, min-width, fixed child widths and border-box sizing.",
                  }
                : {}),
              focusCandidates: nodes
                .filter((n) => n.focusable)
                .map((n) => n.id)
                .slice(0, 24),
              warnings: nodes.filter((n) => n.outside || n.clipped).map((n) => n.id),
              lowContrast: nodes
                .filter((n) => n.contrast !== undefined && n.contrast < 4.5)
                .map((n) => [n.id, n.contrast])
                .slice(0, 12),
              samples: nodes.slice(0, 10),
            };
          });
          // Keep the first text match for existing callers. Separately sample
          // the actual rendered marks, including empty and collapsed elements.
          const watchedLayout = watch?.length
            ? await page.evaluate(
                (selectors) =>
                  selectors.map((selector) => {
                    const nodes = document.querySelectorAll(selector);
                    const samples = [];
                    for (let i = 0; i < Math.min(nodes.length, 6); i++) {
                      const el = nodes[i],
                        box = el.getBoundingClientRect(),
                        style = getComputedStyle(el);
                      samples.push({
                        width: Math.round(box.width * 10) / 10,
                        height: Math.round(box.height * 10) / 10,
                        visibleBox:
                          box.width > 0 &&
                          box.height > 0 &&
                          el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }),
                        fill: (el instanceof SVGElement ? style.fill : style.backgroundColor).slice(0, 80),
                      });
                    }
                    return { selector, count: nodes.length, samples };
                  }),
                watch,
              )
            : undefined;
          return {
            layout,
            watchedLayout,
            completed,
            watch,
            timeline,
            changes: watch?.length ? changes(timeline, clicks ?? []) : undefined,
            errors,
            scripts,
            buttons,
            tree: (await page.locator("body").ariaSnapshot()).slice(0, 3000),
          };
        },
        ctx.signal,
        42,
        errors,
        width ?? 1280,
      );
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
        isError: result.errors.length > 0 || result.completed !== (clicks?.length ?? 0),
      };
    });
    try {
      await server.connect(remote);
      await client.connect(local);
      const { tools } = await discover(client, ["inspect"], ctx.signal);
      return await tools[0].call(args, ctx);
    } finally {
      await Promise.allSettled([server.close(), client.close()]);
    }
  },
};
