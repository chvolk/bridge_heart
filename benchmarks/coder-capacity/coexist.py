"""Measure short streamed replies alongside inert coding requests on the Spark."""

import json
import os
import threading
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from generate import write_text
from probe import cli, client, emit, fetch, idle_layout, one

CHAT_MODEL = os.environ.get("BRIDGE_BENCH_CHAT_MODEL", "qwen3-next-karen:q4")
QUESTIONS = (
    "Why does ice float in a glass of water?",
    "How does a bicycle bell work?",
    "Why does a wet towel dry faster in a breeze?",
)


def resident():
    if not any(
        m["name"] == CHAT_MODEL and m.get("size_vram", 0) > 0
        for m in fetch(11434, "api/ps", timeout=4)["models"]
    ):
        raise RuntimeError(
            "Requested chat model is not resident. Skipping to avoid a model switch."
        )


def question(index):
    resident()
    req = urllib.request.Request(
        "http://127.0.0.1:11434/api/generate",
        json.dumps(
            {
                "model": CHAT_MODEL,
                "prompt": QUESTIONS[index] + " Answer in two short sentences.",
                "stream": True,
                "options": {"num_predict": 96, "temperature": 0, "seed": 100 + index},
            }
        ).encode(),
        {"Content-Type": "application/json"},
    )
    first = None
    start = time.monotonic()
    with client.open(req, timeout=25) as response:
        for line in response:
            if not line.strip():
                continue
            event = json.loads(line)
            if event.get("response", "").strip() and first is None:
                first = round(time.monotonic() - start, 3)
            if event.get("done") and first is not None:
                return dict(
                    first=first,
                    seconds=round(time.monotonic() - start, 3),
                    tokens=event["eval_count"],
                    prompt=event["prompt_eval_count"],
                    finish=event.get("done_reason"),
                    decode_tps=round(
                        event["eval_count"] * 1e9 / event["eval_duration"], 2
                    ),
                )
    raise RuntimeError("No completed visible response")


def metrics():
    mem = {
        k.rstrip(":"): int(v)
        for k, v, *_ in (
            line.split() for line in Path("/proc/meminfo").read_text().splitlines()
        )
    }
    vm = dict(line.split() for line in Path("/proc/vmstat").read_text().splitlines())
    page = os.sysconf("SC_PAGE_SIZE")
    return dict(
        availableMiB=mem["MemAvailable"] // 1024,
        freeMiB=mem["MemFree"] // 1024,
        swapInBytes=int(vm["pswpin"]) * page,
        swapOutBytes=int(vm["pswpout"]) * page,
        oom=int(vm["oom_kill"]),
        pressureUs=int(
            Path("/proc/pressure/memory").read_text().splitlines()[1].split("total=")[1]
        ),
    )


def busy(port):
    return sum(s["is_processing"] for s in fetch(port, "slots", timeout=4))


def bench(port, slots, context):
    profile = [slots, context]
    idle_layout(port, slots, context)
    before = metrics()
    if before["availableMiB"] < 12000:
        raise RuntimeError("Low available memory")
    emit(
        profile=profile,
        kind="warmChat",
        model=CHAT_MODEL,
        memory=before,
        chat=question(0),
    )
    for kind, count in [("idle", 0), ("retrieval", slots), ("generation", slots)] + (
        [("generation", 1)] if slots > 1 else []
    ):
        idle_layout(port, slots, context)
        resident()
        gate = threading.Barrier(max(count, 1))
        start = metrics()
        if start["availableMiB"] < 12000:
            raise RuntimeError("Low available memory")
        readings = [start]
        stop = threading.Event()

        def monitor():
            while not stop.wait(0.25):
                readings.append(metrics())

        with ThreadPoolExecutor(max_workers=count + 1) as pool:
            watcher = pool.submit(monitor)
            try:
                jobs = [
                    pool.submit(one, port, 800 + j, 560, gate)
                    if kind == "retrieval"
                    else pool.submit(write_text, port, 610 + j, gate)
                    for j in range(count)
                ]
                if count:
                    time.sleep(1)
                replies = []
                for i in range(len(QUESTIONS)):
                    active_start = busy(port)
                    if active_start != count or any(j.done() for j in jobs):
                        break
                    chat = question(i)
                    active_end = busy(port)
                    replies.append(
                        dict(iteration=i, active=[active_start, active_end], chat=chat)
                    )
                    if active_end != count or any(j.done() for j in jobs):
                        break
                code = [j.result() for j in jobs]
            finally:
                stop.set()
                watcher.result()
        now = metrics()
        readings.append(now)
        low = min(m["availableMiB"] for m in readings)
        emit(
            profile=profile,
            kind=kind,
            count=count,
            replies=replies,
            code=code,
            minAvailableMiB=low,
            minFreeMiB=min(m["freeMiB"] for m in readings),
            delta={
                k: now[k] - start[k]
                for k in ("swapInBytes", "swapOutBytes", "oom", "pressureUs")
            },
        )
        if (
            not replies
            or low < 11000
            or now["swapOutBytes"] - start["swapOutBytes"] > 64 * 1048576
            or now["oom"] != start["oom"]
        ):
            raise RuntimeError("Unexpected contention")
        resident()


if __name__ == "__main__":
    cli(bench)
