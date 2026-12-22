# Galactic Engineers · Bridge game trial

Open [the standalone comparison](index.html) in a browser. The selector switches between three builds and resets play. No server, account or installation is required. You can copy this single HTML file elsewhere.

| Build | Result |
| --- | --- |
| [Bridge first build](original/index.html) | Chromium reported two null score-element errors. Initialization ran twice and the turn controls did not attach. The first run was stopped after repeated verification cycles with unchanged files. |
| [Bridge repair attempt](repair/index.html) | A new Bridge session received the original files and specific browser feedback. It fixed startup and restart but left the turn counter at one and control with the AI. Reactions still had no effect. Bridge reported completion despite these failures. |
| [Codex adaptation](play/index.html) | A separate rewrite using the Spark's theme, card concepts and scoring horizon. This is the playable version. It includes original SVG art, an independent supply and personal decks, working upgrades, reactive cards and an AI using the same legal actions. |

A Chromium click-through completed a ten-round match and restarted. A further 100 simulated matches of the adaptation checked turn order, completion, card conservation and nonnegative balances. The benchmark snapshots were captured before bundling. Rebuild the viewer after editing reviewed sources with `node examples/galactic-engineers/bundle.mjs`.

## What the Spark was given

The test used Bridge's agent loop, an in-memory project and a brief for an original game. A read-only research tool provided short summaries based on four primary sources.

| Reference | Idea supplied |
| --- | --- |
| [Star Realms](https://www.starrealms.com/learn-to-play) | Shared market, personal deck cycling and ally bonuses |
| [Pokémon TCG](https://www.pokemon.com/static-assets/content-assets/cms2/pdf/trading-card-game/rulebook/mew_rulebook_en.pdf#page=11) | Upgrade an existing unit while keeping prior investments |
| [Yu-Gi-Oh!](https://www.yugioh-card.com/eu/wp-content/uploads/2022/07/Rulebook_v9_en.pdf) | Set a reaction for a later event |
| [Magic](https://magic.wizards.com/en/how-to-play) | Refresh resources and make a trade-off when committing a permanent |

Bridge chose the theme, card designs, scoring, opponent strategy and implementation. The generator could read and write only three virtual files. Diagnostics checked JavaScript syntax and page references without executing the generated program. Runtime playtesting was separate.

## Repeating the generation test

From the Bridge project, `npm run test:game` starts a new generation using the configured model. While running and for 15 minutes afterward, http://127.0.0.1:38417/ serves a JSON snapshot for inspection. This endpoint does not run generated code or update the saved example. Stop it early with Ctrl+C. Each generation can differ.

With a completed first build still available, run `npm run test:game -- --repair` in another terminal for the same repair prompt used here. It copies the in-memory files into a fresh session, exposing its JSON on port 38418. The repair instructions describe this particular run and may not apply to a different generation.

The prompt and tool definitions are in [tests/game.ts](../../tests/game.ts). Treat fresh output as untrusted. Review it before launching it anywhere.
