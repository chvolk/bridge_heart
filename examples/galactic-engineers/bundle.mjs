// Bundle only reviewed snapshots. No game code executes during packaging.
import { readFileSync, writeFileSync } from "node:fs";
const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const builds = {};
for (const version of ["play", "original", "repair"]) {
  const get = (name) => read(version + "/" + name);
  builds[version] = get("index.html")
    .replace(
      /<link rel="stylesheet" href="style.css"\s*\/?>/,
      () => "<style>" + get("style.css") + "</style>",
    )
    .replace(/<script (?:defer )?src="game.js"><\/script>/, "")
    .replace("</body>", () => "<script>" + get("game.js") + "</script></body>");
}
const html = read("viewer.template.html").replace("/*BUILDS*/{}", () =>
  JSON.stringify(builds).replaceAll("<", "\\u003c"),
);
writeFileSync(new URL("index.html", import.meta.url), html);
