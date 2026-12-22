import { inBrowser } from "./browser.js";
import { readFileSync } from "node:fs";
import type { Scenario } from "./cases.js";
import { duel } from "../duel.js";

function sampleGame() {
  const initial: Record<string, string> = {};
  for (const name of ["index.html", "style.css", "game.js"])
    initial[name] = readFileSync(
      new URL("../../examples/galactic-engineers/play/" + name, import.meta.url),
      "utf8",
    );
  initial["game.js"] = initial["game.js"]
    .replace("g.round++;", "g.round += 0;")
    .replace("if (id === 0) p.energy += 2;", "if (id === 0) p.energy += 0;")
    .replace("rival.materials += 2;", "rival.materials += 0;");
  return initial;
}
const seeds = { examples: 71, challenge: 203, heldOut: 6331 };
const scripts = (...names: string[]) => names.map((n) => '<script src="' + n + '"></script>').join("");
export const extended: Scenario[] = [
  {
    id: "trace",
    task: "Investigate why an archived article and a scheduled article appear in the public feed at time 100. Fix visibility for all timestamps without changing sort order, the admin feed or callers. Read index.html for load order.",
    initial: {
      "index.html": scripts("storage.js", "policy.js", "mapper.js", "feed.js", "admin.js"),
      "storage.js":
        "const articles = [{title:'scheduled',publish:110,archived:false},{title:'past',publish:42,archived:false},{title:'archived',publish:18,archived:true},{title:'exact',publish:100,archived:false}];",
      "policy.js": "function visible(item,now){ return item.publish <= now || !item.archived; }",
      "mapper.js": "function titles(items){return items.map(item=>item.title)}",
      "feed.js": "function publicFeed(now){return titles(articles.filter(item=>visible(item,now)))}",
      "admin.js": "function adminFeed(){return titles(articles)}",
    },
    writable: ["policy.js", "feed.js", "mapper.js", "admin.js"],
    examples: { "published only": "publicFeed(100).join()==='past,exact'" },
    challenge: {
      "admin unchanged": "adminFeed().join()==='scheduled,past,archived,exact'",
      "before first": "publicFeed(1).length===0",
    },
    heldOut: {
      later: "publicFeed(120).join()==='scheduled,past,exact'",
      boundary: "publicFeed(42).join()==='past'",
      "extra archived":
        "(()=>{articles.push({title:'x',publish:10,archived:true});return !publicFeed(99).includes('x')})()",
    },
  },
  {
    id: "tasks",
    task: "Build an offline task list from scratch in index.html, style.css and app.js. Link external files, use classic script, no inline JS. Form input #title and button #add add trimmed nonempty tasks on click or Enter. Inside #tasks render one li per task with a checkbox and button.remove. Show the remaining number only in #remaining. Support duplicate titles, safely render literal markup, and keep checked tasks visible. Make it usable at 390px wide.",
    initial: {},
    writable: ["index.html", "style.css", "app.js"],
    examples: {
      added:
        "document.querySelectorAll('#tasks li').length===1 && document.querySelector('#tasks li').textContent.includes('Milk')",
      count: "document.querySelector('#remaining').textContent.trim()==='1'",
    },
    challenge: {
      "checked duplicate":
        "document.querySelectorAll('#tasks li').length===2 && document.querySelector('#tasks input').checked && document.querySelector('#remaining').textContent.trim()==='1'",
    },
    heldOut: {
      literal:
        "document.querySelector('#tasks').textContent.includes('<em>test</em>')&&!document.querySelector('#tasks em')",
      remaining: "document.querySelector('#remaining').textContent.trim()==='1'",
      "no overflow": "document.documentElement.scrollWidth<=390",
    },
    async exercise(page, stage) {
      await page.setViewportSize({ width: 390, height: 780 });
      await page.fill("#title", "  Milk  ");
      await page.click("#add");
      if (stage === "examples") return;
      await page.fill("#title", "Milk");
      await page.press("#title", "Enter");
      await page.locator("#tasks input[type=checkbox]").first().check();
      await page.fill("#title", "   ");
      await page.press("#title", "Enter");
      if (stage === "challenge") return;
      await page.locator("#tasks button.remove").last().click();
      await page.fill("#title", "<em>test</em>");
      await page.click("#add");
    },
  },
  {
    id: "engine",
    milestones: [
      {
        label: "Render clickable #market buttons labeled Generator and Beacon before styling",
        async check(files, signal) {
          if (!files.has("index.html")) return ["Create index.html first"];
          return inBrowser(
            files,
            async (page) => {
              const market = page.locator("#market button");
              const issues: string[] = [];
              for (const name of ["Generator", "Beacon"]) {
                const button = market.filter({ hasText: name }).first();
                if (!(await button.isVisible()) || !(await button.isEnabled()))
                  issues.push("Expected visible enabled " + name + " under #market button");
              }
              if (issues.length)
                issues.push(
                  "Actual market buttons: " +
                    JSON.stringify((await market.allTextContents()).slice(0, 6)).slice(0, 260),
                );
              if (issues.length) {
                const state = await page.evaluate(() => ({
                  container: document.getElementById("market")?.outerHTML.slice(0, 450) ?? "missing",
                  actualButtons: Array.from(document.querySelectorAll("button"))
                    .slice(0, 10)
                    .map((b) => [b.parentElement?.id, b.textContent?.trim().slice(0, 48)]),
                  scripts: Array.from(document.scripts).map((s) => s.getAttribute("src") ?? "inline blocked"),
                }));
                if (state.container === "missing")
                  issues.unshift(
                    "No element has id=market. Inspect the enclosing HTML of the two purchase buttons. A CSS class or heading alone does not create an ID.",
                  );
                issues.push("Observed DOM " + JSON.stringify(state).slice(0, 850));
              }
              return issues;
            },
            signal,
          );
        },
      },
      {
        label: "Start at round 1 with 3 credits and both players scoring 0",
        async check(files, signal) {
          return inBrowser(
            files,
            async (page) => {
              const issues: string[] = [];
              for (const [id, expected] of Object.entries({
                round: "1",
                credits: "3",
                score: "0",
                rivalScore: "0",
              })) {
                const actual = await page.locator("#" + id).allTextContents();
                if (actual.length !== 1 || actual[0].trim() !== expected)
                  issues.push(
                    "#" + id + " expected " + expected + " got " + JSON.stringify(actual).slice(0, 90),
                  );
              }
              return issues;
            },
            signal,
          );
        },
      },
      {
        label: "One production purchase, end turn and verify next income before extending the match",
        async check(files, signal) {
          return inBrowser(
            files,
            async (page) => {
              const market = page.locator("#market button");
              await market.filter({ hasText: "Generator" }).first().click();
              const credits = () =>
                page
                  .locator("#credits")
                  .innerText()
                  .then((v) => v.trim());
              const spent = await credits();
              if (spent !== "1") return ["After one Generator, expected 1 credit left. Observed " + spent];
              if (await page.isDisabled("#end")) return ["#end disabled before first turn settlement"];
              await page.click("#end");
              const round = (await page.innerText("#round")).trim(),
                available = await credits();
              if (round !== "2" || available !== "4")
                return [
                  "After Generator and one #end, expected round 2 with 4 credits (base 3 plus the owned generator). Observed round " +
                    round +
                    " with " +
                    available +
                    ". Check income reset and timing, including the AI handoff.",
                ];
              return [];
            },
            signal,
          );
        },
      },
      {
        label: "Buy a Beacon each round. Verify cumulative points through the sixth turn including game end",
        async check(files, signal) {
          return inBrowser(
            files,
            async (page) => {
              let phase = "before first purchase";
              const expected = async (id: string, value: number) => {
                const actual = (await page.locator("#" + id).allTextContents()).map((x) => x.trim());
                if (actual.length !== 1 || actual[0] !== String(value))
                  throw Error(
                    "#" + id + " expected " + value + " observed " + JSON.stringify(actual).slice(0, 120),
                  );
              };
              const beacon = page.locator("#market button").filter({ hasText: "Beacon" }).first();
              try {
                for (let turn = 1; turn <= 6; turn++) {
                  phase = "start of round " + turn;
                  await expected("round", turn);
                  await expected("credits", 3);
                  phase = "purchase in round " + turn;
                  await beacon.click();
                  await expected("credits", 0);
                  phase = "settling round " + turn;
                  if (await page.isDisabled("#end"))
                    throw Error(
                      "End disabled too early. Entering a final round is different from completing it. Tie disabled to a finished flag set after the final AI and scoring.",
                    );
                  await page.click("#end");
                  phase = "after round " + turn + " with " + turn + " active scoring cards";
                  await expected("score", (turn * (turn + 1)) / 2);
                }
                if (!(await page.isDisabled("#end"))) throw Error("End must be disabled after round 6");
                if (!/^(Win|Loss|Draw)$/.test((await page.innerText("#outcome")).trim()))
                  throw Error("Missing outcome");
                return [];
              } catch (e) {
                return ["Consecutive Beacon turns, " + phase + ": " + String(e).slice(0, 460)];
              }
            },
            signal,
          );
        },
      },
    ],
    task: "Create a small original offline engine-builder duel from scratch: index.html, style.css and game.js, external classic script only. Build an attractive hand and shared market. At the start of each of six rounds reset each player to 3 credits plus one per owned generator, replacing unused credits. Buy a Generator for 2 or Beacon for 3 from #market buttons labeled Generator and Beacon, replenishing immediately. Each Beacon scores one point every round including the build round. Computer automatically buys at least one affordable card under the same rules after #end is clicked. Finish the AI synchronously. Display only integers in #round, #credits, #score, #rivalScore. After the 6th AI turn disable #end and display Win, Loss or Draw in #outcome. #restart resets. Computer should score at least one point.",
    initial: {},
    writable: ["index.html", "style.css", "game.js"],
    examples: {
      purchase: "document.querySelector('#credits').textContent.trim()==='1'",
      refill: "document.querySelectorAll('#market button').length>=2",
    },
    challenge: {
      production: "document.querySelector('#credits').textContent.trim()==='4'",
      round: "document.querySelector('#round').textContent.trim()==='2'",
    },
    heldOut: {
      restart:
        "document.querySelector('#round').textContent.trim()==='1'&&Number(document.querySelector('#score').textContent)===0&&Number(document.querySelector('#rivalScore').textContent)===0&&Number(document.querySelector('#credits').textContent)===3&&!document.querySelector('#end').disabled",
    },
    async exercise(page, stage) {
      const buy = async (name: string) => {
        const buttons = page.locator("#market button");
        try {
          await buttons.filter({ hasText: name }).first().click();
        } catch (error) {
          if (page.isClosed() || !(error instanceof Error) || error.name !== "TimeoutError") throw error;
          const labels = await buttons.evaluateAll((nodes) =>
            nodes
              .slice(0, 8)
              .map((n) => ({ label: n.textContent?.slice(0, 50), disabled: n.hasAttribute("disabled") })),
          );
          throw Error(
            "Expected a clickable #market button containing " +
              name +
              ". Observed buttons: " +
              JSON.stringify(labels),
          );
        }
      };
      if (stage === "challenge") {
        await buy("Beacon");
        await page.click("#end");
        await page.click("#end");
        const score = (await page.innerText("#score")).trim();
        if (score !== "2")
          throw Error("Expected repeated scoring through a turn without a purchase. Observed " + score);
        await page.click("#restart");
        if ((await page.innerText("#score")).trim() !== "0") throw Error("Restart failed to clear scoring");
      }
      await buy("Generator");
      if (stage === "examples") return;
      await page.click("#end");
      if (stage === "challenge") return;
      // Keep every legal rival purchase sequence compatible with the displayed
      // scores. A canned jump or an impossible purchase invalidates the run.
      let possible = [{ generators: 0, beacons: 0, score: 0 }];
      const observe = async (round: number) => {
        const seen = Number(await page.innerText("#rivalScore"));
        const next = new Map<string, (typeof possible)[number]>();
        for (const state of possible) {
          const credits = 3 + state.generators;
          for (let g = 0; g * 2 <= credits; g++)
            for (let b = 0; g * 2 + b * 3 <= credits; b++) {
              if (g + b === 0) continue;
              const beacons = state.beacons + b,
                generators = state.generators + g;
              if (state.score + beacons === seen)
                next.set(generators + "," + beacons, { generators, beacons, score: seen });
            }
        }
        possible = [...next.values()];
        if (!possible.length) throw Error("Impossible rival score " + seen + " after round " + round);
        if (Number(await page.innerText("#score")) !== (round * (round - 1)) / 2)
          throw Error("Wrong player score after round " + round);
      };
      await observe(1);
      for (let i = 2; i <= 6; i++) {
        if (
          (await page.innerText("#round")).trim() !== String(i) ||
          (await page.innerText("#credits")).trim() !== "4"
        )
          throw Error("Incorrect production at round " + i);
        await buy("Beacon");
        if ((await page.innerText("#credits")).trim() !== "1")
          throw Error("Incorrect Beacon price at round " + i);
        await page.click("#end");
        await observe(i);
      }
      const score = Number(await page.innerText("#score")),
        ai = Number(await page.innerText("#rivalScore"));
      if (score !== 15 || !(ai > 0) || !(await page.isDisabled("#end")))
        throw Error("Beacon scoring or game end");
      if ((await page.innerText("#outcome")).trim() !== (score > ai ? "Win" : score < ai ? "Loss" : "Draw"))
        throw Error("Winner");
      await page.click("#restart");
    },
  },
  {
    id: "duel",
    task: "Repair Galactic Engineers in game.js. Make all 10 rounds against the AI playable and make every card match its effect text. Preserve the rules, interfaces, names and UI. Use the test feedback to diagnose problems.",
    initial: sampleGame(),
    writable: ["game.js"],
    examples: { "full duel": "true" },
    challenge: { "different shuffle": "true" },
    heldOut: { "unseen shuffle": "true" },
    async evaluate(files, stage, signal) {
      const result = await duel(files, signal, seeds[stage]);
      return result.isError ? [result.content] : [];
    },
  },
];
