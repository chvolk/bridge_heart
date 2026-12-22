import { disk } from "./files.js";
import { lookup } from "node:dns/promises";
import { Agent } from "undici";
import ipaddr from "ipaddr.js";
import type { Tool } from "./types.js";

export function permitted(url: URL, address: string, grants = process.env.BH_NETWORK_ORIGINS ?? "") {
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) return false;
  const range = ipaddr.process(address).range();
  if (["linkLocal", "unspecified", "multicast", "broadcast", "reserved"].includes(range)) return false;
  if (
    grants
      .split(",")
      .map((x) => x.trim())
      .includes(url.origin)
  )
    return true;
  return range === "unicast" && !url.port;
}

// Resolve once and pin the approved address while retaining the original TLS hostname.
export async function endpoint(url: URL, signal: AbortSignal, grants?: string) {
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password)
    throw Error("Expected HTTP(S) without embedded credentials");
  if ([...url.searchParams.keys()].some((k) => /auth|secret|token|key|pass|sig/i.test(k)))
    throw Error("Sensitive query parameter refused");
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  signal.throwIfAborted();
  const answers = await Promise.race([
    lookup(hostname, { all: true, verbatim: true }),
    new Promise<never>((_, reject) =>
      signal.addEventListener("abort", () => reject(signal.reason), { once: true }),
    ),
  ]);
  if (!answers.length || answers.some((a) => !permitted(url, a.address, grants)))
    throw Error("Destination outside permitted network scope");
  const { address, family } = answers[0];
  const agent = new Agent({
    connect: {
      autoSelectFamily: false,
      timeout: 6000,
      lookup: (_host, _options, cb) => cb(null, address, family),
    },
    connections: 3,
  });
  const request = (input: string | URL, init: RequestInit = {}) => {
    const target = new URL(input);
    if (target.origin !== url.origin || target.username || target.password)
      throw Error("Destination changed");
    return fetch(target, { ...init, redirect: "error", dispatcher: agent } as RequestInit);
  };
  return { request, address, close: () => agent.destroy() };
}

export const healthTool: Tool = {
  name: "service_health",
  access: "network",
  needsApproval: true,
  description:
    "Check one named HTTP(S) service with HEAD. Reports DNS, connection, TLS or HTTP failure. Private origins require BH_NETWORK_ORIGINS. Never follows redirects.",
  parameters: { type: "object", properties: { url: { type: "string", maxLength: 2048 } }, required: ["url"] },
  async call(a, ctx) {
    if (ctx.workspace !== disk) throw Error("Networking disabled in virtual workspaces");
    const url = new URL(String(a.url));
    const signal = AbortSignal.any([AbortSignal.timeout(10000), ...(ctx.signal ? [ctx.signal] : [])]);
    const started = performance.now();
    let connection: Awaited<ReturnType<typeof endpoint>> | undefined;
    try {
      connection = await endpoint(url, signal);
      const res = await connection.request(url, { method: "HEAD", signal });
      return {
        isError: !res.ok,
        content: JSON.stringify({
          origin: url.origin,
          address: connection.address,
          tls: url.protocol === "https:" ? "validated" : "not used",
          status: res.status,
          elapsedMs: Math.round(performance.now() - started),
        }),
      };
    } catch (e) {
      const err = e as NodeJS.ErrnoException;
      const code = (err.cause as NodeJS.ErrnoException)?.code ?? err.code ?? err.message;
      const layer = signal.aborted
        ? "timeout or cancellation"
        : !connection
          ? "DNS or scope"
          : /TLS|CERT|SSL|SELF_SIGNED/.test(String(code))
            ? "TLS"
            : "connection";
      return { isError: true, content: layer + " failed for " + url.origin + " (" + code + ")" };
    } finally {
      await connection?.close();
    }
  },
};

import { networkInterfaces } from "node:os";
import { connect } from "node:tls";
import { isIP } from "node:net";

export const networkInfo: Tool = {
  name: "network_info",
  access: "network",
  needsApproval: true,
  description:
    "Inspect local interface addresses without contacting services, resolve one scoped HTTP(S) destination, or check the TLS certificate of one named HTTPS service. No redirects.",
  parameters: {
    type: "object",
    properties: {
      action: { enum: ["interfaces", "dns", "certificate"] },
      url: { type: "string", maxLength: 2048 },
    },
    required: ["action"],
  },
  async call(a, ctx) {
    if (ctx.workspace !== disk) throw Error("Networking disabled in virtual workspaces");
    ctx.signal?.throwIfAborted();
    if (a.action === "interfaces")
      return {
        content: JSON.stringify(
          Object.entries(networkInterfaces())
            .flatMap(
              ([name, entries]) =>
                entries?.map(({ family, address, cidr, internal }) => ({
                  name,
                  family,
                  address,
                  cidr,
                  internal,
                })) ?? [],
            )
            .slice(0, 60),
        ),
      };
    const url = new URL(String(a.url));
    if (a.action === "certificate" && url.protocol !== "https:") throw Error("HTTPS required");
    const signal = AbortSignal.any([AbortSignal.timeout(8000), ...(ctx.signal ? [ctx.signal] : [])]);
    const connection = await endpoint(url, signal);
    try {
      if (a.action === "dns")
        return { content: JSON.stringify({ host: url.hostname, address: connection.address }) };
      const host = url.hostname.replace(/^\[|\]$/g, "");
      signal.throwIfAborted();
      const content = await new Promise<string>((resolve, reject) => {
        const socket = connect({
          host: connection.address,
          port: Number(url.port || 443),
          servername: isIP(host) ? undefined : host,
          rejectUnauthorized: true,
        });
        const abort = () => socket.destroy(new Error("TLS probe cancelled or timed out"));
        signal.addEventListener("abort", abort, { once: true });
        socket.once("close", () => {
          signal.removeEventListener("abort", abort);
          reject(Error("TLS connection closed"));
        });
        socket.once("error", reject);
        socket.once("secureConnect", () => {
          const cert = socket.getPeerCertificate();
          resolve(
            JSON.stringify({
              host,
              protocol: socket.getProtocol(),
              subject: cert.subject.CN,
              issuer: cert.issuer.CN,
              validFrom: cert.valid_from,
              validTo: cert.valid_to,
            }),
          );
          socket.destroy();
        });
      });
      return { content };
    } finally {
      await connection.close();
    }
  },
};
