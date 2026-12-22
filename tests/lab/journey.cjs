const { chromium } = require("playwright-core");
const url = "http://127.0.0.1:3000/";
const options = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
(async () => {
  const browser = await chromium.launch({ executablePath: "/usr/bin/chromium" });
  const network = [];
  let phase = "open page";
  const images = {};
  const out = { images, errors: [] };
  try {
    const ctx = await browser.newContext({ timezoneId: options.zone, serviceWorkers: "block" });
    const page = await ctx.newPage();
    page.on("response", (r) => {
      if (r.url().startsWith(url + "api/"))
        network.push([r.request().method(), new URL(r.url()).pathname, r.status()]);
    });
    const errors = out.errors;
    page.on("pageerror", (e) => errors.push(e.message.slice(0, 100)));
    page.on("console", (e) => {
      if (e.type() === "error" && /hydration|react error/i.test(e.text()))
        errors.push(e.text().slice(0, 100));
    });
    await ctx.route("**/*", (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    page.setDefaultTimeout(4000);
    for (let i = 0; i < 40; i++) {
      try {
        await page.goto(url);
        break;
      } catch {
        await sleep(150);
      }
    }
    const signin = async (value) => ctx.addCookies([{ name: "lab", value, url }]);
    const read = async () => {
      await page.waitForSelector("tbody tr");
      return page
        .locator("tbody tr")
        .evaluateAll((ns) => ns.map((n) => [...n.cells].map((c) => c.textContent.trim())));
    };
    const button = (name) => page.getByRole("button", { name, exact: true });
    const date = page.getByLabel("Since", { exact: true });
    const chart = async () =>
      page
        .locator("[data-day][data-count]")
        .evaluateAll((nodes) => nodes.map((n) => [n.dataset.day, Number(n.dataset.count)]));
    const snap = async (name) => {
      if (options.capture)
        out.images[name] = (await page.screenshot({ fullPage: true, animations: "disabled" })).toString(
          "base64",
        );
    };
    out.denied = [];
    for (const token of ["expired", "viewer"]) {
      await signin(token);
      await page.goto(url);
      out.denied.push(
        (await page.getByText("Access denied", { exact: true }).isVisible()) &&
          !(await page.locator("table").count()),
      );
    }
    await signin("ok");
    phase = "read filtered ISO rows on deep link";
    await page.goto(url + "?after=" + options.after);
    out.deep = await read();
    phase = "check accessible names on populated dashboard";
    const missing = [];
    if ((await date.count()) !== 1) missing.push("getByLabel('Since', { exact: true })");
    for (const name of ["Apply", "Watch tools"])
      if ((await button(name).count()) !== 1)
        missing.push("getByRole('button', { name: '" + name + "', exact: true })");
    if ((await page.getByRole("link", { name: "Export", exact: true }).count()) !== 1)
      missing.push("getByRole('link', { name: 'Export', exact: true })");
    if (missing.length) throw Error("Expected one match per control for " + missing.join(", "));
    phase = "clear Since by keyboard and apply";
    await date.focus();
    await date.fill("");
    await button("Apply").focus();
    out.focus = await button("Apply").evaluate(
      (b) => b.matches(":focus-visible") || b === document.activeElement,
    );
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelectorAll("tbody tr").length >= 3);
    out.before = await read();
    out.chart = await chart();
    out.widths = [];
    for (const width of [390, 768, 1440, 320]) {
      await page.setViewportSize({ width, height: 850 });
      out.widths.push(
        await page.evaluate(() => {
          const width = document.documentElement.scrollWidth;
          if (width <= innerWidth + 1) return true;
          const offenders = Array.from(
            document.querySelectorAll("main,form,input,button,section,table,th,td,figure,svg,canvas"),
          )
            .slice(0, 250)
            .map((el) => {
              const box = el.getBoundingClientRect();
              const css = getComputedStyle(el);
              return {
                tag: el.localName,
                right: Math.round(box.right),
                width: Math.round(box.width),
                wrap: css.overflowWrap,
                whiteSpace: css.whiteSpace,
              };
            })
            .filter((x) => x.right > innerWidth + 1);
          return {
            viewport: innerWidth,
            documentWidth: width,
            overflow: width - innerWidth,
            element: offenders.at(-1),
          };
        }),
      );
      if (width !== 320) await snap("before-" + width);
    }
    await page.setViewportSize({ width: 390, height: 850 });
    phase = "filter to empty and reset";
    await date.fill("2099-01-01");
    await button("Apply").click();
    await page.getByText("No results", { exact: true }).waitFor();
    out.empty = await page.locator("tbody tr").count();
    await date.fill("");
    await button("Apply").click();
    await read();
    phase = "save Watch tools and reload list";
    await button("Watch tools").click();
    await page.waitForFunction(
      (count) => document.querySelectorAll("tbody tr").length > count,
      out.before.length,
    );
    out.after = await read();
    out.changedChart = await chart();
    await snap("after-390");
    phase = "change draft date, then click Apply with the next list request held open";
    let pending;
    const release = new Promise((resolve) => (pending = resolve));
    await page.route(
      "**/api/list*",
      async (r) => {
        await release;
        await r.fulfill({ status: 503, body: "{}" });
      },
      { times: 1 },
    );
    await date.fill(options.after);
    await button("Apply").click();
    phase = "show exact text Loading while the list request is pending";
    await page.getByText("Loading", { exact: true }).waitFor();
    pending();
    phase = "Retry the same filter after a simulated 503";
    await button("Retry").click();
    out.retry = await read();
    phase = "export filtered rows, reload and switch organizations";
    const [exportResponse] = await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/export")),
      page.getByRole("link", { name: "Export", exact: true }).click(),
    ]);
    out.exported = await exportResponse.json();
    if (page.url().includes("/api/export")) await page.goBack();
    await page.goto(url);
    out.reload = await read();
    await signin("other");
    await page.reload();
    out.other = await read();
    await signin("ok");
    await page.reload();
    await read();
    for (const width of [768, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      await snap("after-" + width);
    }
    console.log(JSON.stringify(out));
  } catch (error) {
    const page = browser.contexts()[0]?.pages()[0];
    const state =
      page &&
      (await page
        .locator("body")
        .ariaSnapshot({ timeout: 1000 })
        .catch(() => "unavailable"));
    const failure = [
      "Browser step " + phase,
      ...(out.errors.length ? ["Browser exception: " + out.errors[0]] : []),
      String(error).slice(0, 320),
      "Visible state: " + (state || "").slice(0, 330),
      "API responses: " + JSON.stringify(network.slice(-3)),
    ].join("\n");
    // Keep partial renders for design review. The controller always fails this result.
    if (options.capture && page && !Object.keys(images).length) {
      for (const width of [390, 768, 1440]) {
        try {
          await page.setViewportSize({ width, height: 850 });
          images["before-" + width] = (
            await page.screenshot({ animations: "disabled", timeout: 1500 })
          ).toString("base64");
        } catch {
          break;
        }
      }
    }
    console.log(JSON.stringify({ ...out, failure }));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
