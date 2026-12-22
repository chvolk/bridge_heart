import { chromium, type Page } from "playwright-core";

// Only fixed fixture paths are served. Never import generated JS in the runner.
export async function inBrowser<T>(
  files: ReadonlyMap<string, string>,
  probe: (page: Page) => Promise<T>,
  signal?: AbortSignal,
  seed = 42,
  diagnostics?: string[],
  viewportWidth?: number,
  executionMs = 40000,
): Promise<T> {
  signal?.throwIfAborted();
  const browser = await chromium.launch({ headless: true, chromiumSandbox: true, timeout: 15000 });
  const timeout = AbortSignal.timeout(executionMs);
  const stop = signal ? AbortSignal.any([timeout, signal]) : timeout;
  const close = () => {
    void browser.close().catch(() => {});
  };
  stop.addEventListener("abort", close, { once: true });
  try {
    stop.throwIfAborted();
    const context = await browser.newContext({
      acceptDownloads: false,
      serviceWorkers: "block",
      viewport: viewportWidth ? { width: viewportWidth, height: 800 } : undefined,
    });
    const origin = "https://bridge.invalid/";
    await context.route("**/*", (route) => {
      const url = route.request().url();
      const name = url.slice(origin.length) || "index.html";
      const type = name.endsWith(".js")
        ? "text/javascript"
        : name.endsWith(".css")
          ? "text/css"
          : name === "index.html"
            ? "text/html"
            : "";
      if (!url.startsWith(origin) || !files.has(name) || !type) return route.abort();
      return route.fulfill({
        body: files.get(name),
        contentType: type + "; charset=utf-8",
        headers: {
          "Content-Security-Policy":
            "sandbox allow-scripts allow-forms; default-src 'none'; script-src https://bridge.invalid; style-src https://bridge.invalid 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'",
          "Cache-Control": "no-store",
        },
      });
    });
    await context.routeWebSocket("**/*", (socket) => socket.close());
    await context.addInitScript((n) => {
      Math.random = () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
    }, seed);
    const page = await context.newPage();
    page.setDefaultTimeout(3000);
    const record = (message: string) => {
      if (diagnostics && diagnostics.length < 12) diagnostics.push(message.slice(0, 280));
    };
    page.on("console", (msg) => {
      if (["warning", "error"].includes(msg.type())) record(msg.text());
    });
    page.on("requestfailed", (req) => record("Blocked or failed: " + req.url().split("?")[0]));
    let fault: Error | undefined;
    page.on("pageerror", (e) => {
      record(e.message);
      fault ??= e;
    });
    await page.goto(origin);
    if (fault && !diagnostics) throw fault;
    const result = await probe(page);
    if (fault && !diagnostics) throw fault;
    return result;
  } catch (error) {
    signal?.throwIfAborted();
    if (timeout.aborted)
      throw Error(
        "Browser execution exceeded " +
          executionMs +
          " ms. Check for infinite loops, cycles and missing termination conditions.",
      );
    throw error;
  } finally {
    stop.removeEventListener("abort", close);
    await browser.close();
  }
}
