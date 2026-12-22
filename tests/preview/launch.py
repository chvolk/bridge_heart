# Receives a filtered snapshot via stdin on a read-only, networkless Docker host.
import base64
import json
import os
import pathlib
import subprocess
import sys

data = json.load(sys.stdin)
if (
    os.getuid() != 999
    or set(os.listdir("/sys/class/net")) != {"lo"}
    or os.path.exists("/var/run/docker.sock")
):
    raise SystemExit("Invalid preview isolation")
root = pathlib.Path("/tmp/app")
root.mkdir()
deps = pathlib.Path("/opt/deps")
for folder in [deps, *deps.iterdir()]:
    modules = folder / "node_modules"
    if not modules.is_dir():
        continue
    dest = root / modules.relative_to(deps)
    dest.mkdir(parents=True)
    for pkg in modules.iterdir():
        # Native addons stay on the immutable image. Vite can write its cache in tmpfs.
        if pkg.is_symlink() and pkg.resolve().parent == deps:
            (dest / pkg.name).symlink_to(root / pkg.resolve().name)
        else:
            (dest / pkg.name).symlink_to(pkg)
for name, blob in data.pop("files").items():
    dest = root / name
    if (
        dest.is_symlink()
        or pathlib.Path(name).is_absolute()
        or ".." in dest.parts
        or "node_modules" in dest.parts
        or not dest.resolve().is_relative_to(root)
    ):
        raise SystemExit("Invalid destination")
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(base64.b64decode(blob, validate=True))
pathlib.Path("/tmp/probe.cjs").write_text(data.pop("program"))
sys.exit(
    subprocess.run(
        ["node", "/tmp/probe.cjs"], input=json.dumps(data).encode(), timeout=65
    ).returncode
)
