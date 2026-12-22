"""Compare simultaneous long completions. Score generated TypeScript as inert text."""

import json
import re
import time
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from probe import cli, emit, fetch, idle_layout, one


def write_text(port, seed, barrier):
    count = 24
    filename = "features%s.ts" % seed
    unit = "export const group%d_%02d = (value: number): number => value + %d;"
    prompt = (
        "Batch "
        + str(seed)
        + ". Use write_text exactly once for "
        + filename
        + ". Generate the complete TypeScript file. One declaration per line. Follow this template exactly for indices 01 through 24 inclusive. "
        "The last number on each line is the index as an integer. No comments, Markdown or ellipses.\n"
        + "\n".join(unit % (seed, i, i) for i in [1, 2, 3])
        + "\nContinue the same pattern through 24, including the first three."
    )
    body = {
        "model": "qwen3-coder",
        "seed": seed,
        "temperature": 0.2,
        "top_p": 0.9,
        "min_p": 0.05,
        "top_k": 40,
        "repeat_penalty": 1.0,
        "max_tokens": 1100,
        "messages": [{"role": "user", "content": prompt}],
        "tools": [
            {
                "type": "function",
                "function": {
                    "name": "write_text",
                    "description": "Propose a file.",
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "path": {"type": "string"},
                            "content": {"type": "string"},
                        },
                        "required": ["path", "content"],
                    },
                },
            }
        ],
    }
    barrier.wait(timeout=5)
    start = time.monotonic()
    response = fetch(port, "v1/chat/completions", body)
    seconds = round(time.monotonic() - start, 3)
    choice = response["choices"][0]
    calls = choice["message"].get("tool_calls", [])
    good = False
    try:
        function = calls[0]["function"]
        args = json.loads(function["arguments"])
        content = re.sub(r"[ \t]+", " ", args["content"].strip())
        expected = "\n".join(unit % (seed, i, i) for i in range(1, count + 1))
        good = (
            choice["finish_reason"] == "tool_calls"
            and len(calls) == 1
            and function["name"] == "write_text"
            and args["path"] == filename
            and content == expected
        )
    except (TypeError, ValueError, IndexError, KeyError):
        pass
    use = response["usage"]
    return dict(
        seed=seed,
        correct=good,
        seconds=seconds,
        prompt=use["prompt_tokens"],
        completion=use["completion_tokens"],
        finish=choice["finish_reason"],
        decode_tps=response.get("timings", {}).get("predicted_per_second"),
    )


def bench(port, slots, context):
    idle_layout(port, slots, context)
    emit(profile=[slots, context], kind="warm", sample=one(port, 7, 25))
    for i in [0, 1]:
        idle_layout(port, slots, context)
        start = time.monotonic()
        gate = Barrier(2)
        with ThreadPoolExecutor(2) as pool:
            jobs = [
                pool.submit(write_text, port, 600 + 2 * i + j, gate) for j in [0, 1]
            ]
            samples = [job.result() for job in jobs]
        emit(
            profile=[slots, context],
            kind="generation",
            seconds=round(time.monotonic() - start, 3),
            samples=samples,
        )


if __name__ == "__main__":
    cli(bench)
