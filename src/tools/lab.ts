import { spawn, execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";
import { redact } from "./redact.js";

const docker = process.platform === "win32" ? "docker.exe" : "docker";
const context = process.platform === "win32" ? ["--context", "desktop-linux"] : ["--context", "default"];
const exec = promisify(execFile);
const options = { timeout: 8000, windowsHide: true, maxBuffer: 50000 };
export const labTag = "bridge-lab:1";

// No URL, mount, image, port, credentials or docker arguments from the model.
// The only writable locations for project files and PostgreSQL are private tmpfs.
export async function imageId(tag = labTag) {
  if (tag !== labTag && !/^bridge-preview:[0-9a-f]{20}$/.test(tag)) throw Error("Unknown lab image");
  const endpoint = await exec(
    docker,
    [...context, "context", "inspect", context[1], "--format", "{{.Endpoints.docker.Host}}"],
    options,
  );
  if (
    !/^(?:npipe:\/\/\/\/\.\/pipe\/dockerDesktopLinuxEngine|unix:\/\/\/[^\r\n]+)$/.test(endpoint.stdout.trim())
  )
    throw Error("Sandbox requires a local Docker engine");
  const { stdout } = await exec(
    docker,
    [...context, "image", "inspect", tag, "--format", "{{.Id}}"],
    options,
  );
  if (!/^sha256:[a-f0-9]{64}$/.test(stdout.trim())) throw Error("Lab image unavailable");
  return stdout.trim();
}

export async function isolated(
  program: string,
  data: unknown,
  signal?: AbortSignal,
  limit = 60000,
  maxBytes = 150000,
  previewTag?: string,
) {
  signal?.throwIfAborted();
  const payload = JSON.stringify(data);
  if (Buffer.byteLength(payload) > (previewTag ? 32_000_000 : 1_000_000)) throw Error("Lab input too large");
  const name = "bridge-test-" + randomUUID();
  const image = await imageId(previewTag).catch(() => {
    throw Error("Lab unavailable. Build tests/lab/Dockerfile on a local Docker engine.");
  });
  signal?.throwIfAborted();
  const child = spawn(
    docker,
    [
      ...context,
      "run",
      "--name",
      name,
      "--rm",
      "-i",
      "--pull",
      "never",
      ...["HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "ALL_PROXY", "FTP_PROXY"].flatMap((key) => [
        "-e",
        key + "=",
        "-e",
        key.toLowerCase() + "=",
      ]),
      "--network",
      "none",
      "--log-driver",
      "none",
      "--read-only",
      "--user",
      "999:999",
      "--cap-drop",
      "ALL",
      "--security-opt",
      "no-new-privileges",
      "--pids-limit",
      "256",
      "--cpus",
      "2",
      "--memory",
      "3g",
      "--memory-swap",
      "3g",
      "--shm-size",
      "192m",
      "--tmpfs",
      previewTag ? "/tmp:rw,nosuid,nodev,size=1700m,mode=1777" : "/tmp:rw,nosuid,nodev,size=1400m,mode=1777",
      "--tmpfs",
      "/var/lib/postgresql/data:rw,noexec,nosuid,nodev,size=1m",
      "--entrypoint",
      "/opt/python/bin/python",
      image,
      "-I",
      "-c",
      program,
    ],
    { windowsHide: true, stdio: "pipe" },
  );
  const stop = AbortSignal.any([AbortSignal.timeout(limit), ...(signal ? [signal] : [])]);
  let bytes = 0,
    output = "",
    errors = "",
    overflow = false;
  const abort = () => {
    child.kill();
  };
  stop.addEventListener("abort", abort, { once: true });
  try {
    const code = await new Promise<number | null>((resolve, reject) => {
      child.once("error", reject);
      child.once("close", resolve);
      for (const pipe of [child.stdout, child.stderr]) {
        pipe.setEncoding("utf8");
        pipe.on("data", (s: string) => {
          bytes += Buffer.byteLength(s);
          if (bytes > maxBytes) {
            overflow = true;
            abort();
            return;
          }
          if (pipe === child.stdout) output += s;
          else errors += s;
        });
      }
      child.stdin.on("error", () => {
        /* exit code and stderr carry the failure */
      });
      child.stdin.end(payload);
    });
    stop.throwIfAborted();
    if (overflow) throw Error("Lab output limit");
    if (code !== 0) throw Error(redact((errors || output || "Lab exit " + code).slice(-1600)));
    return output;
  } finally {
    stop.removeEventListener("abort", abort);
    if (stop.aborted || overflow || child.exitCode === null)
      await exec(docker, [...context, "rm", "-f", name], options).catch((e) => {
        if (!String(e).includes("No such container")) throw Error("Confirm lab cleanup: " + name);
      });
  }
}
