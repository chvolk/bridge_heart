// Runs inside the disposable offline container only.
const fs = require("node:fs");
const { chromium } = require("/opt/lab/node_modules/playwright-core");
const { spawn } = require("node:child_process");
const { space, route, mocks, width, heading, required, staticRoot, emptyText, disclosure, capture } =
  JSON.parse(fs.readFileSync(0, "utf8"));
const origin = "http://127.0.0.1:17821";
const result = { width, status: 0, heading: "", failures: [], endpoints: [], blocked: 0 };
let logs = "",
  browser;
const app = spawn(
  process.execPath,
  ["/tmp/app/node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "17821", "--strictPort"],
  { cwd: "/tmp/app/" + space, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, NO_COLOR: "1" } },
);
for (const stream of [app.stdout, app.stderr])
  stream.on("data", (chunk) => {
    logs = (logs + chunk).slice(-4000);
  });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const fail = (message) => {
  if (result.failures.length < 6) result.failures.push(String(message).slice(0, 300));
};
async function run() {
  for (let count = 0; count < 100; count++) {
    if (app.exitCode !== null) throw Error("Vite failed to start");
    if (
      await fetch(origin + route).then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await sleep(100);
  }
  browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--disable-dev-shm-usage", "--no-sandbox"],
  });
  const page = await browser.newPage({ viewport: { width, height: 900 }, serviceWorkers: "block" });
  const requests = new Set();
  const served = new Set();
  await page.route("**/*", async (r) => {
    const req = r.request(),
      url = new URL(req.url());
    const key = url.pathname;
    if (url.origin !== origin) {
      result.blocked++;
      return r.abort();
    }
    if (staticRoot && /^\/static\/[a-zA-Z0-9_/-]+\.png$/.test(key)) {
      const path = "/tmp/app/" + staticRoot + key.slice(7);
      if (fs.existsSync(path)) return r.fulfill({ path, contentType: "image/png" });
    }
    if (req.method() === "GET" && Object.hasOwn(mocks, key)) {
      requests.add(key);
      served.add(key);
      return r.fulfill({ status: 200, json: mocks[key] });
    }
    if (
      !["GET", "HEAD"].includes(req.method()) ||
      ["xhr", "fetch"].includes(req.resourceType()) ||
      /^\/(api|login|auth|accounts)(\/|$)/.test(key)
    ) {
      requests.add(key);
      if (req.method() === "GET") fail("Missing local fixture " + key);
      return r.fulfill({ status: 503, json: { detail: "Offline sandbox" } });
    }
    return r.continue();
  });
  page.on("pageerror", (err) => fail(err.message));
  page.on("response", (r) => {
    if (r.status() >= 400 && ["document", "script", "stylesheet"].includes(r.request().resourceType()))
      fail(r.status() + " " + new URL(r.url()).pathname);
  });
  const doc = await page.goto(origin + route, { waitUntil: "domcontentloaded", timeout: 30000 });
  result.status = doc?.status();
  await page
    .getByRole("heading", { name: heading, exact: true })
    .first()
    .waitFor({ timeout: 12000 })
    .catch(() => fail("Expected visible heading absent"));
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => fail("App did not settle"));
  await sleep(550);
  result.heading = (await page.locator("h1:visible,h2:visible").allTextContents()).join(" | ").slice(0, 160);
  result.path = new URL(page.url()).pathname;
  result.endpoints = Array.from(requests).slice(0, 20);
  result.overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (result.overflow > 1) fail("Viewport overflow");
  if (emptyText && !(await page.getByText(emptyText, { exact: true }).first().isVisible()))
    fail("Expected empty state absent");
  result.css = await page.evaluate(() =>
    Array.from(document.styleSheets)
      .filter((s) => !s.href || new URL(s.href).origin === location.origin)
      .reduce((n, s) => n + s.cssRules.length, 0),
  );
  if (
    result.status !== 200 ||
    result.path !== route ||
    !result.css ||
    !(await page.getByRole("heading", { name: heading, exact: true }).first().isVisible())
  )
    fail("Route, CSS or heading missing after settling");
  for (const key of required) if (!served.has(key)) fail("Expected fixture not served: " + key);
  result.sample = (
    await page
      .locator("main")
      .first()
      .innerText({ timeout: 1000 })
      .catch(() => page.locator("body").innerText())
  ).slice(0, 450);
  if (capture) result.png = (await page.screenshot({ timeout: 6000 })).toString("base64");
  if (disclosure) {
    const toggle = page.getByText(disclosure, { exact: true }).first();
    await toggle.waitFor({ state: "visible", timeout: 2500 });
    const state = () =>
      toggle.evaluate(
        (el) => el.closest("details")?.open ?? el.closest("[aria-expanded]")?.getAttribute("aria-expanded"),
      );
    const initial = await state();
    await toggle.click({ timeout: 2500 });
    await sleep(180);
    if (initial == null || initial === (await state())) fail("Disclosure did not change");
    await toggle.click({ timeout: 2500 });
    await sleep(180);
    if (initial !== (await state())) fail("Disclosure did not restore");
    result.disclosureChecked = true;
  }
}
run()
  .catch((err) => fail(err.message))
  .finally(async () => {
    await browser?.close();
    app.kill();
    if (result.failures.length) result.logs = logs.slice(-950);
    process.stdout.write(JSON.stringify(result));
  });
