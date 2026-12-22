import type { Scenario } from "./cases.js";

// One transition contract is exercised twice, first without a UI, then
// through real clicks. Fresh browser contexts separate the different journeys.
export const workshop: Scenario = {
  id: "workshop",
  task: "Build a small offline assembly queue dashboard app from scratch. Use index.html, style.css and classic app.js with no inline code. Render integer counters #stock, #queued and #ready starting at 4, 0, 0. Buttons #queue (spend two stock to queue one job), #cancel (remove one queued job and refund two), #tick (finish ALL queued jobs and replenish one stock even when idle), #ship (remove one ready item) and #reset (restore initial state). Disable unavailable actions. Also expose a pure top-level function next(state, action) in app.js with exactly those three numeric keys and action strings matching button IDs without #. Invalid actions leave values unchanged. Test next with state_probe before connecting it to the buttons. Keep the controls visible and usable on a 390px screen.",
  initial: {},
  writable: ["index.html", "style.css", "app.js"],
  examples: {
    "queue, complete and ship": "true",
    "immutable transition":
      "(()=>{const s=Object.freeze({stock:4,queued:0,ready:0});const t=next(s,'queue');return t.stock===2&&t.queued===1&&t.ready===0})()",
  },
  challenge: {
    "multiple jobs and cancellation": "true",
    "invalid action":
      "(()=>{const s=next({stock:1,queued:0,ready:4},'queue');return s.stock===1&&s.queued===0&&s.ready===4})()",
  },
  heldOut: {
    "interleaved production, dispatch and reset": "true",
    "narrow screen": "document.documentElement.scrollWidth<=390",
    "unseen batch":
      "(()=>{const s=next({stock:8,queued:5,ready:3},'tick');return s.stock===9&&s.queued===0&&s.ready===8})()",
  },
  async exercise(page, stage) {
    if (stage === "heldOut") await page.setViewportSize({ width: 390, height: 800 });
    const journeys = {
      examples: ["queue", "tick", "ship"],
      challenge: ["queue", "queue", "cancel", "queue", "tick", "tick", "ship", "reset"],
      heldOut: [
        "tick",
        "queue",
        "tick",
        "queue",
        "ship",
        "cancel",
        "queue",
        "queue",
        "tick",
        "tick",
        "queue",
        "reset",
        "tick",
      ],
    };
    let stock = 4,
      queued = 0,
      ready = 0;
    const check = async (phase: string) => {
      for (const [id, want] of Object.entries({ stock, queued, ready })) {
        const field = page.locator("#" + id);
        if ((await field.count()) !== 1 || !(await field.isVisible())) throw Error("Need one visible #" + id);
        const seen = (await field.innerText()).trim();
        if (seen !== String(want))
          throw Error(phase + " #" + id + " expected " + want + " observed " + seen.slice(0, 48));
      }
      for (const [id, disabled] of Object.entries({
        queue: stock < 2,
        cancel: queued === 0,
        ship: ready === 0,
        tick: false,
        reset: false,
      })) {
        const button = page.locator("button#" + id);
        if ((await button.count()) !== 1 || !(await button.isVisible()))
          throw Error("Need one visible button#" + id);
        if ((await button.isDisabled()) !== disabled)
          throw Error(phase + " #" + id + " expected disabled=" + disabled);
      }
    };
    await check("initial");
    for (const [i, id] of journeys[stage].entries()) {
      await page.click("#" + id);
      switch (id) {
        case "queue":
          stock -= 2;
          queued++;
          break;
        case "cancel":
          stock += 2;
          queued--;
          break;
        case "tick":
          stock++;
          ready += queued;
          queued = 0;
          break;
        case "ship":
          ready--;
          break;
        case "reset":
          stock = 4;
          queued = ready = 0;
          break;
      }
      await check("after action " + (i + 1) + " (" + id + ")");
    }
  },
};
