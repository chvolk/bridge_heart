export function median(numbers: (number | undefined)[]) {
  const rows = numbers
    .filter((n): n is number => n !== undefined && Number.isFinite(n))
    .sort((a, b) => a - b);
  if (!rows.length) return null;
  return (rows[Math.floor((rows.length - 1) / 2)] + rows[Math.floor(rows.length / 2)]) / 2;
}

import { execFile } from "node:child_process";
import { promisify } from "node:util";
const exec = promisify(execFile);
export function parseGpu(text: string) {
  const metric = (s: string) => (s && Number.isFinite(Number(s)) ? Number(s) : null);
  return text
    .trim()
    .split(/\r?\n/)
    .map((line) => {
      const parts = line.split(",").map((s) => s.trim());
      if (parts.length !== 8 || !/^\d+$/.test(parts[0])) throw Error("Unexpected GPU sample format");
      const [index, name, driver, load, used, total, temp, watts] = parts;
      return {
        index: Number(index),
        name,
        driver,
        loadPercent: metric(load),
        usedMiB: metric(used),
        totalMiB: metric(total),
        tempC: metric(temp),
        watts: metric(watts),
      };
    });
}
export async function readGpu() {
  const { stdout } = await exec(
    "nvidia-smi",
    [
      "--query-gpu=index,name,driver_version,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw",
      "--format=csv,noheader,nounits",
    ],
    { windowsHide: true, timeout: 4500 },
  );
  return { time: new Date().toISOString(), devices: parseGpu(stdout) };
}
