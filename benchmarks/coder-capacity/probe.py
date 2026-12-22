"""Synthetic inference only. Run locally to the server. No generated text is executed."""

import concurrent.futures as futures
import json
import time
import threading
import urllib.request
import argparse

client = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def fetch(port, path, body=None, timeout=220):
    req = urllib.request.Request(
        "http://127.0.0.1:%d/%s" % (port, path),
        None if body is None else json.dumps(body).encode(),
        {"Content-Type": "application/json"},
    )
    with client.open(req, timeout=timeout) as r:
        return json.load(r)


def emit(**kwargs):
    print(json.dumps(kwargs, separators=(",", ":")), flush=True)


def idle_layout(port, slots, context):
    status = fetch(port, "slots", timeout=4)
    if len(status) != slots or not all(
        s["n_ctx"] == context and not s["is_processing"] for s in status
    ):
        raise RuntimeError("Incorrect context, slot count or running request")


def one(port, seed, count, barrier=None):
    import random

    rng = random.Random(seed)
    entries = [
        "module %04d : export handler_%08d, retry %d, active %s"
        % (i, rng.randrange(10**8), rng.randrange(6), rng.choice(["true", "false"]))
        for i in range(count)
    ]
    ids = [count // 13, count // 2, count - 6]
    expected = [entries[i] for i in ids]
    prompt = (
        "Session %s. Return ONLY a JSON array containing the three matching source lines as exact strings, in requested order.\n"
        % seed
        + "\n".join(entries)
        + "\nReturn the full matching lines for module numbers "
        + ", ".join("%04d" % i for i in ids)
        + "."
    )
    body = {
        "model": "qwen3-coder",
        "seed": seed,
        "temperature": 0.2,
        "top_p": 0.9,
        "min_p": 0.05,
        "top_k": 40,
        "repeat_penalty": 1.0,
        "max_tokens": 150,
        "messages": [{"role": "user", "content": prompt}],
    }
    if barrier:
        barrier.wait(timeout=5)
    start = time.monotonic()
    response = fetch(port, "v1/chat/completions", body)
    elapsed = time.monotonic() - start
    choice = response["choices"][0]
    try:
        correct = (
            json.loads(choice["message"]["content"]) == expected
            and choice["finish_reason"] == "stop"
        )
    except (ValueError, TypeError):
        correct = False
    use = response["usage"]
    timing = response.get("timings", {})
    return dict(
        seconds=round(elapsed, 3),
        correct=correct,
        seed=seed,
        prompt=use["prompt_tokens"],
        completion=use["completion_tokens"],
        cached=use.get("prompt_tokens_details", {}).get("cached_tokens"),
        finish=choice["finish_reason"],
        decode_tps=timing.get("predicted_per_second"),
        prefill_ms=timing.get("prompt_ms"),
    )


def bench(port, slots, context):
    idle_layout(port, slots, context)
    emit(profile=[slots, context], kind="warm", sample=one(port, 7, 25))
    for n in range(3):
        idle_layout(port, slots, context)
        ids = [100 + n * 10, 101 + n * 10]
        for pair in [False, True] if n % 2 == 0 else [True, False]:
            count = (100, 275, 560)[n]
            start = time.monotonic()
            if pair:
                with futures.ThreadPoolExecutor(2) as pool:
                    gate = threading.Barrier(2)
                    jobs = [pool.submit(one, port, i, count, gate) for i in ids]
                    samples = [j.result() for j in jobs]
            else:
                samples = [one(port, ids[0] + 2, count)]
            emit(
                profile=[slots, context],
                kind="pair" if pair else "single",
                iteration=n,
                seconds=round(time.monotonic() - start, 3),
                samples=samples,
            )
    if context > 32768:
        # Calibrate the number of synthetic entries against the actual tokenizer.
        count = int(55000 * 560 / samples[0]["prompt"])
        emit(profile=[slots, context], kind="long", sample=one(port, 404, count))


def cli(run):
    parser = argparse.ArgumentParser(
        description="Run inference on an already running loopback Coder endpoint."
    )
    parser.add_argument("--slots", type=int, choices=(1, 2), default=1)
    parser.add_argument("--context", type=int, choices=(32768, 65536), default=32768)
    parser.add_argument("--port", type=int, default=11510)
    args = parser.parse_args()
    run(args.port, args.slots, args.context)


if __name__ == "__main__":
    cli(bench)
