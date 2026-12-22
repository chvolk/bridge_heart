# Normal Mode Coder operations

Karen's Normal Mode uses one Coder service, `qwen3-coder`, serving the Q8_0 weights on port 11510. The [installed override](20-bridge-dual.conf) changes the parallel count, total context pool and model loading method. Each slot has a 32,768-token context. Both slots disappear when the one service is parked. No extra model, port or mode switch is required.

On December 21, 2026, the Karen operator verified two idle slots and direct I/O on the open model file. Both slots were then observed running independent Bridge reviews. The HomeNet mode guard remains a separate rollout. Until it is installed, coordinate switches manually even when Bridge holds a lock.

## Coordinating active work

The desktop CLI uses SSH only when `BH_KAREN_LOCK=1` and the selected model is `qwen3-coder` at the known Spark endpoint. It requires the `bridge-karen` alias, a verified host key and non-interactive key access. No SSH password, shell input from the model, or project data is sent to the lock process. An injected test client uses its host's explicit lock provider instead.

Both sides use `/home/chamb/.local/state/karen/spark-workload.lock`. Keep the same inode throughout operation and rollback. Its parent is owned by chamb with mode 0700 and the file has mode 0600.

- Bridge obtains a nonblocking shared flock and checks the mode before acknowledging acquisition. Then it rechecks model identity and context via the API. Approval waits, tools, retries and specialist work stay inside the lock. A completed, stopped or cancelled turn releases it. An idle CLI between user turns holds nothing.
- The SSH channel exchanges a heartbeat every 15 seconds. A missed acknowledgment closes the client. The server exits on EOF or after 65 seconds without input. Exit 75 indicates contention, 76 indicates another mode and 77 indicates unsafe lock metadata. A disconnected client cannot guarantee an in-flight operation has stopped. Inspect the last tool outcome before resuming.
- HomeNet must acquire the exclusive nonblocking lock before any mode mutation, including Big, Image, selection, relaunch, clean and restore. Refuse a busy transition before changing state. Check active slots separately for uncoordinated clients or outstanding inference. Do not pass the lock descriptor to long-running children. Leave read-only status accessible.
- Bridge's capacity probe is a scheduling hint. It does not detect household conversation activity or reserve a slot. Setting `BH_PARALLEL_REVIEWS=0` keeps one Bridge team's inference serial. Other applications can still submit independent requests.

## Operator handoff

The reviewed base unit SHA-256 is `1f3bd3e2feb51f76cae91e38ef4230dc3a959779df5b07e1615246a847d07fc3`. The override SHA-256 with LF endings is `0aeb9868d5a10ffee464112f96c6674b3d358b5d4ea75ea3377090de80412282`. Reconcile any drift in the full ExecStart line or other overrides before installing. HomeNet owns the mode script and the admin installation path. Verify the installed build supports `--load-mode dio` and check the model descriptor for `O_DIRECT` during loading. A missing loader log line alone cannot establish a failed load.

1. During an agreed idle window, verify Normal Mode, exclusive access, idle Coder slots and adequate available memory. Preserve the original unit and any unrelated changes. Keep Ollama, the gate and voice services running.
2. Install the reviewed override as `/etc/systemd/system/qwen3-coder.service.d/20-bridge-dual.conf`, reload systemd, and restart only Coder. Verify `/health` returns ok, `/v1/models` includes `qwen3-coder`, and `/slots` reports two idle slots with `n_ctx=32768` each. Allow loading pressure to settle. Check memory, swap deltas and service health.
3. Release the exclusive lock before running `npm run test:coder-slots -- 2` from the Bridge checkout. This test holds the shared lock and requires both slots to become active during two structured reviews of synthetic data. It never dispatches generated code. The original layout uses `npm run test:coder-slots -- 1`.
4. If restoration is needed, coordinate exclusive access again, remove only the installed override after verifying its identity, reload systemd, restart Coder and verify the original one-slot layout. Do not change the workload lock file.
5. Validate Normal to Big, Big to Image and Stand Down in a separate coordinated window. Preserve the first Normal snapshot through swaps and restore required services even if the old snapshot recorded them inactive. Verify the active layout and service health on return.

See the [capacity measurements](../../benchmarks/coder-capacity/README.md) for the limits of the coexistence tests.
