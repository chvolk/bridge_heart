"""Build a dependency-only layer. No app source, credentials or lifecycle scripts."""

import hashlib
import io
import json
import os
import re
import subprocess
import sys
import tarfile
from pathlib import Path


def prepare(root):
    lock_path = root / "package-lock.json"
    if (
        lock_path.is_symlink()
        or lock_path.resolve() != lock_path
        or lock_path.stat().st_size > 4_000_000
    ):
        raise ValueError("Expected a regular root lockfile")
    data = lock_path.read_bytes()
    tag = "bridge-preview:" + hashlib.sha256(data).hexdigest()[:20]
    lock = json.loads(data)
    if lock["lockfileVersion"] != 3:
        raise ValueError("Expected npm lockfile v3")
    packages = lock["packages"]
    spaces = packages[""].get("workspaces", [])
    if any(not re.fullmatch(r"[a-zA-Z0-9_-]+", w) for w in spaces):
        raise ValueError("Only direct workspace folders are supported")
    files = {}
    for name, pkg in packages.items():
        if name in ["", *spaces]:
            fields = (
                "name",
                "version",
                "workspaces",
                "dependencies",
                "devDependencies",
                "optionalDependencies",
            )
            manifest = {k: pkg[k] for k in fields if k in pkg}
            files[(name + "/" if name else "") + "package.json"] = json.dumps(
                manifest
            ).encode()
        elif (
            not re.fullmatch(r"[a-zA-Z0-9@_./-]+", name)
            or ".." in name
            or name.startswith("/")
        ):
            raise ValueError("Invalid package path")
        elif pkg.get("link"):
            if pkg["resolved"] not in spaces:
                raise ValueError("External link")
        elif not (
            re.fullmatch(
                r"https://registry\.npmjs\.org/[\w@./+-]+\.tgz", pkg["resolved"]
            )
            and re.fullmatch(r"sha512-[a-zA-Z0-9+/=]+", pkg["integrity"])
        ):
            raise ValueError("Expected integrity-pinned public npm tarballs")
        for field in (
            "dependencies",
            "optionalDependencies",
            "devDependencies",
            "peerDependencies",
        ):
            if any(re.search(r"[:/\\]", v) for v in pkg.get(field, {}).values()):
                raise ValueError("Only registry version ranges are supported")
    files["package-lock.json"] = data
    files["Dockerfile"] = b"""FROM node:24-bookworm-slim AS node
FROM bridge-lab:1
USER root
COPY --from=node /usr/local/bin/node /usr/local/bin/node
COPY --from=node /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/npm
ENV npm_config_cache=/tmp/preview-cache
WORKDIR /opt/deps
COPY --chown=999:999 . .
RUN chown 999:999 /opt/deps
USER 999:999
RUN node /usr/local/lib/node_modules/npm/bin/npm-cli.js ci --ignore-scripts --no-audit --no-fund --fetch-retries=1 --fetch-timeout=30000 --registry=https://registry.npmjs.org && node /usr/local/lib/node_modules/npm/bin/npm-cli.js cache clean --force
WORKDIR /tmp
"""
    stream = io.BytesIO()
    with tarfile.open(fileobj=stream, mode="w") as bundle:
        for name, content in files.items():
            info = tarfile.TarInfo(name)
            info.size = len(content)
            bundle.addfile(info, io.BytesIO(content))
    context = "desktop-linux" if os.name == "nt" else "default"
    engine = ["docker", "--context", context]
    endpoint = subprocess.check_output(
        engine
        + ["context", "inspect", context, "--format", "{{.Endpoints.docker.Host}}"],
        text=True,
    ).strip()
    if (
        endpoint != "npipe:////./pipe/dockerDesktopLinuxEngine"
        and not endpoint.startswith("unix:///")
    ):
        raise RuntimeError("Local Docker required")
    subprocess.run(
        engine + ["build", "--pull=false", "-t", tag, "-"],
        input=stream.getvalue(),
        check=True,
    )
    print(tag)


if __name__ == "__main__":
    prepare(Path(sys.argv[1]).resolve())
