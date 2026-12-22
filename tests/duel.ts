import { inBrowser } from "./bench/browser.js";
import { readFile } from "node:fs/promises";
import type { ToolResult } from "../src/tools/types.js";

export async function duel(
  files: ReadonlyMap<string, string>,
  signal?: AbortSignal,
  seed = 42,
): Promise<ToolResult> {
  const failures: string[] = [];
  try {
    await inBrowser(
      files,
      async (page) => {
        const read = () =>
          page.evaluate(
            `({round:gameState.round??gameState.turn,who:gameState.who??gameState.currentPlayer,over:gameState.over??gameState.gameOver,points:gameState.player.points,opponent:gameState.opponent.points})`,
          ) as Promise<{ round: number; who: string; over: boolean; points: number; opponent: number }>;
        const end = page.locator("#end-turn-btn");
        for (let round = 1; round <= 10; round++) {
          const state = await read();
          if (state.round !== round || state.who !== "player" || state.over)
            throw Error("Expected player turn " + round);
          if ((await page.locator("#market .card").count()) !== 5) throw Error("Expected five market cards");
          for (let n = 0; n < 3; n++) {
            const action = page.locator("#player-hand button:enabled").first();
            if (!(await action.count())) break;
            await action.click();
          }
          const purchase = page.locator("#market button:enabled").first();
          if (round < 10 && (await purchase.count())) await purchase.click();
          await end.click();
          const deadline = Date.now() + 3000;
          for (;;) {
            const next = await read();
            if (next.over || (next.who === "player" && next.round === round + 1)) break;
            if (Date.now() > deadline)
              throw Error(
                "AI failed to return control after round " +
                  round +
                  ". Expected player round " +
                  (round + 1) +
                  ", observed " +
                  next.who +
                  " round " +
                  next.round +
                  ".",
              );
            await new Promise((resolve) => setTimeout(resolve, 75));
          }
        }
        const activity = await page.evaluate<boolean>(
          "gameState.opponent.units.length > 0 || gameState.opponent.points > 0",
        );
        if (!activity) throw Error("AI took no productive actions.");
        const final = await read();
        if (!final.over || final.round !== 10 || !Number.isFinite(final.points + final.opponent))
          throw Error("Missing final score after 10 rounds");
        const result =
          final.points === final.opponent ? "Draw" : final.points > final.opponent ? "You win" : "Vega wins";
        if (!(await page.locator("#modal").isVisible()) || (await page.innerText("#caption")) !== result)
          throw Error("Display correct winner");
        await page.click("#dismiss");
        await page.click("#restart-btn");
        const reset = await read();
        if (
          reset.over ||
          reset.round !== 1 ||
          reset.points !== 0 ||
          reset.opponent !== 0 ||
          reset.who !== "player"
        )
          throw Error("Restart failed");
        const probe = await readFile(new URL("./duel-check.js", import.meta.url), "utf8");
        const issues = await page.evaluate<string[]>(probe);
        if (!Array.isArray(issues)) throw Error("Missing card results");
        failures.push(...issues);
      },
      signal,
      seed,
    );
  } catch (e) {
    signal?.throwIfAborted();
    if (/browserType.launch|Executable doesn.t exist/.test(String(e))) throw e;
    failures.push(e instanceof Error ? e.message : String(e));
  }
  return failures.length
    ? { isError: true, content: "Duel failed: " + failures.join("\n").slice(0, 3000) }
    : {
        content:
          "Passed 10 rounds against AI, final score, restart, market and deck cycling, affordability and 11 card effects.",
      };
}
