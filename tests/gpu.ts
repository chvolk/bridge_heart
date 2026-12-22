import { readGpu } from "./telemetry.js";
import { setTimeout as pause } from "node:timers/promises";
const samples = Number(process.argv[2] ?? 5);
if (!Number.isInteger(samples) || samples < 1 || samples > 600)
  throw Error("Expected 1 to 600 local GPU samples");
for (let n = 0; n < samples; n++) {
  if (n) await pause(1000);
  console.log(JSON.stringify({ scope: "local host", ...(await readGpu()) }));
}
