import { spawn } from "node:child_process";
import path from "node:path";

export interface CoderLock {
  lost: AbortSignal;
  release(): Promise<void>;
}

// One shared lock per active task. stdin closes on normal release or client exit.
// Expire a broken connection even if the remote sshd hasn't noticed it yet.
// All remote code is constant. No project, prompt, or tool data crosses this channel.
const command = `python3 -I -u -c '
import fcntl, os, pathlib, select, stat, sys
base = pathlib.Path.home() / "bigmodel"
os.umask(0o077)
directory = pathlib.Path.home() / ".local/state/karen"
directory.mkdir(mode=0o700, parents=True, exist_ok=True)
info = directory.lstat()
if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) != 0o700:
    sys.exit(77)
fd = os.open(directory / "spark-workload.lock", os.O_CREAT | os.O_WRONLY | os.O_NOFOLLOW, 0o600)
with os.fdopen(fd, "w") as lock:
    info = os.fstat(fd)
    if not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) != 0o600:
        sys.exit(77)
    try:
        fcntl.flock(lock, fcntl.LOCK_SH | fcntl.LOCK_NB)
    except BlockingIOError:
        sys.exit(75)
    state = base / ".mode-state"
    modes = [l for l in state.read_text().splitlines() if l.startswith("state=")] if state.exists() else []
    if modes and modes[-1] != "state=normal":
        sys.exit(76)
    print("bridge-ready")
    while select.select([sys.stdin], [], [], 65)[0]:
        if sys.stdin.readline() != "tick\\n":
            break
        print("alive")
'`;

export async function acquireCoderLock(signal?: AbortSignal): Promise<CoderLock> {
  signal?.throwIfAborted();
  const ssh =
    process.platform === "win32"
      ? path.join(process.env.SystemRoot || "C:\\Windows", "System32", "OpenSSH", "ssh.exe")
      : "/usr/bin/ssh";
  const child = spawn(
    ssh,
    [
      "-T",
      "-o",
      "BatchMode=yes",
      "-o",
      "ConnectTimeout=5",
      "-o",
      "StrictHostKeyChecking=yes",
      "-o",
      "ClearAllForwardings=yes",
      "-o",
      "ServerAliveInterval=10",
      "-o",
      "ServerAliveCountMax=2",
      "bridge-karen",
      command,
    ],
    { windowsHide: true, stdio: ["pipe", "pipe", "ignore"] },
  );
  const lost = new AbortController();
  let finished = false,
    ready = false,
    waiting = false;
  let timer: NodeJS.Timeout | undefined;
  const closed = new Promise<void>((resolve) => {
    child.once("close", (code) => {
      clearInterval(timer);
      if (!finished)
        lost.abort(
          Error(
            code === 75
              ? "Karen is switching modes. Retry after Stand Down."
              : code === 76
                ? "Coder is parked outside Normal Mode."
                : code === 77
                  ? "Karen workload lock ownership or permissions are invalid."
                  : "Karen coding lock unavailable or lost. Check SSH bridge-karen and Normal Mode.",
          ),
        );
      resolve();
    });
  });
  child.stdin.on("error", () => child.kill());
  async function release() {
    finished = true;
    clearInterval(timer);
    child.stdin.end();
    const fallback = setTimeout(() => child.kill(), 2000);
    try {
      await closed;
    } finally {
      clearTimeout(fallback);
    }
  }
  const signals = [lost.signal, AbortSignal.timeout(9000)];
  if (signal) signals.push(signal);
  const pending = AbortSignal.any(signals);
  try {
    await new Promise<void>((resolve, reject) => {
      const stop = () => reject(pending.reason);
      pending.addEventListener("abort", stop, { once: true });
      child.once("error", () => reject(Error("Could not start SSH for Karen coding lock.")));
      let buffer = "";
      child.stdout.setEncoding("utf8").on("data", (chunk) => {
        buffer += chunk;
        if (buffer.length > 128) {
          child.kill();
          return;
        }
        if (buffer.includes("\n")) {
          pending.removeEventListener("abort", stop);
          if (!ready && buffer.trim() === "bridge-ready") {
            ready = true;
            resolve();
          } else if (ready && waiting && buffer.trim() === "alive") waiting = false;
          else child.kill();
          buffer = "";
        }
      });
    });
    pending.throwIfAborted();
    timer = setInterval(() => {
      if (waiting) child.kill();
      else {
        waiting = true;
        child.stdin.write("tick\n");
      }
    }, 15000);
    return { lost: lost.signal, release };
  } catch (err) {
    await release();
    throw err;
  }
}
