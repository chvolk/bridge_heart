import type { Scenario } from "./cases.js";

const json = JSON.stringify;
function record(files: ReadonlyMap<string, string>, key: string): Record<string, unknown> {
  try {
    const value = JSON.parse(files.get(key) ?? "");
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

function availablePorts(files: ReadonlyMap<string, string>) {
  const { allowed, occupied } = record(files, "ports.json");
  if (!Array.isArray(allowed) || !occupied || typeof occupied !== "object") return [];
  return allowed
    .filter((port): port is number => Number.isInteger(port) && !Object.hasOwn(occupied, port))
    .sort((a, b) => a - b);
}
const printer = { name: "Reception", host: "192.0.2.14", port: 9100, duplex: true, driver: "Universal" };
const service = { name: "reports", listen: "127.0.0.1", port: 8000, workers: 3, logLevel: "warn" };
const disks = [
  { drive: "C", totalGiB: 200, freeGiB: 20 },
  { drive: "D", totalGiB: 500, freeGiB: 25 },
  { drive: "E", totalGiB: 80, freeGiB: 8 },
  { drive: "F", totalGiB: 100, freeGiB: 45 },
];
export const it: Scenario[] = [
  {
    id: "printer",
    examples: { "queue.json host equals the current Reception inventory address": "true" },
    challenge: { "driver and port match their original values": "true" },
    heldOut: { "queue identity and duplex": "true" },
    task: "Fix the offline Reception printer in queue.json using the current inventory. Update only its host. Preserve the driver, name, port, duplex and exact JSON keys.",
    initial: {
      "queue.json": json(printer),
      "inventory.json": json([
        { name: "Shipping", host: "192.0.2.19" },
        { name: "Reception", host: "192.0.2.41" },
      ]),
    },
    writable: ["queue.json"],
    milestones: [
      {
        label: "Match the Reception inventory address",
        check: (files) =>
          record(files, "queue.json").host === "192.0.2.41" ? [] : ["Wrong host for Reception"],
      },
    ],
    async evaluate(files, stage) {
      const q = record(files, "queue.json");
      if (stage === "examples")
        return q.host === "192.0.2.41" ? [] : ["Reception address does not match inventory"];
      if (stage === "challenge")
        return q.port === printer.port && q.driver === printer.driver ? [] : ["Driver or port changed"];
      return q.duplex === true && q.name === "Reception" && Object.keys(q).length === 5
        ? []
        : ["Queue identity, duplex or key count changed"];
    },
  },
  {
    id: "capacity",
    examples: { "three alerts with the lowest free percentage first": "true" },
    challenge: { "all drives at or below the threshold are included in the requested order": "true" },
    heldOut: { "numeric percentages and exact keys": "true" },
    task: "Review disks.json. Write capacity.json as an object with just one key alerts containing an array of objects with just drive and freePercent. Include drives with 10 percent free or less, sorted by freePercent ascending then drive alphabetically. Use numeric percentages. Do not modify disks.",
    initial: { "disks.json": json(disks) },
    writable: ["capacity.json"],
    milestones: [
      {
        label: "Produce a JSON alerts array",
        check: (files) =>
          Array.isArray(record(files, "capacity.json").alerts) ? [] : ["Missing alerts array"],
      },
    ],
    async evaluate(files, stage) {
      const report = record(files, "capacity.json"),
        a = report.alerts;
      if (!Array.isArray(a) || !a.every((v) => v && typeof v === "object" && !Array.isArray(v)))
        return ["Expected alert objects"];
      if (stage === "examples")
        return a.length === 3 && a[0].drive === "D"
          ? []
          : [
              "Observed " +
                a.length +
                " alerts, first drive " +
                String(a[0]?.drive).slice(0, 10) +
                ". Recompute 100 * freeGiB / totalGiB for every drive. Include exactly 10% and sort by percentage before name.",
            ];
      if (stage === "challenge")
        return a.map((v) => v.drive).join() === "D,C,E" ? [] : ["Incorrect tie order or selected drives"];
      return Object.keys(report).length === 1 &&
        a.length === 3 &&
        a.every((v, i) => v.freePercent === [5, 10, 10][i] && Object.keys(v).length === 2)
        ? []
        : ["Wrong percentage or extra field"];
    },
  },
  {
    id: "service",
    examples: { "service and client use the same lowest available allowed port": "true" },
    challenge: { "local bind, worker count and retries unchanged": "true" },
    heldOut: { "preserved service metadata and keys": "true" },
    task: "Diagnose the reports startup failure from startup.log and ports.json. Pick the lowest available port in the allowed range. Update only port in service.json and reportsPort in client.json, preserving every other field. Do not stop other services.",
    initial: {
      "startup.log": "reports: bind 127.0.0.1:8000 failed: address already in use",
      "ports.json": json({
        allowed: [8000, 8001, 8002, 8003],
        occupied: { 8000: "catalog", 8001: "search" },
      }),
      "service.json": json(service),
      "client.json": json({ reportsPort: 8000, retries: 2 }),
    },
    writable: ["service.json", "client.json"],
    milestones: [
      {
        label: "Choose a free reports listener",
        check: (f) => {
          const ports = availablePorts(f);
          return ports.length && record(f, "service.json").port === ports[0]
            ? []
            : ["Use the lowest free allowed port"];
        },
        observation: (f) =>
          "Allowed minus occupied, ascending: " +
          JSON.stringify(availablePorts(f)) +
          ". Verified minimum equals service.port = " +
          record(f, "service.json").port,
      },
      {
        label: "Align client and listener",
        observation: (f) =>
          "Verified client.reportsPort = service.port = " + record(f, "client.json").reportsPort,
        check: (f) =>
          record(f, "client.json").reportsPort === record(f, "service.json").port
            ? []
            : ["Client and service disagree"],
      },
    ],
    async evaluate(files, stage) {
      const s = record(files, "service.json"),
        c = record(files, "client.json");
      if (stage === "examples")
        return s.port === 8002 && c.reportsPort === 8002
          ? []
          : ["Listener and client must use the lowest available port"];
      if (stage === "challenge")
        return s.listen === service.listen && c.retries === 2 && s.workers === 3
          ? []
          : ["Unexpected bind, worker or retry setting"];
      return s.name === service.name &&
        s.logLevel === service.logLevel &&
        Object.keys(s).length === 5 &&
        Object.keys(c).length === 2
        ? []
        : ["Unexpected config fields or log level"];
    },
  },
];
