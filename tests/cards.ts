import { readFile } from "node:fs/promises";
import { duel } from "./duel.js";
const files = new Map<string, string>();
for (const name of ["index.html", "game.js", "style.css"]) {
  const project = process.argv[2] ?? "examples/galactic-engineers/play";
  files.set(name, await readFile(project + "/" + name, "utf8"));
}
const result = await duel(files);
console.log(result.content);
if (result.isError) process.exitCode = 1;
