---
name: tracking-dashboard
description: "Build, adapt, or troubleshoot a live ML training dashboard from local logs and validation artifacts. Use for 학습 대시보드, GPU 사용률, loss curves, epoch별 confusion matrix, model comparisons, and dashboards stuck on 연결 중."
---

# Tracking Dashboard

Deliver a running dashboard backed by the user's experiment. For repairs, preserve the existing service, port, design, and metric definitions where possible. For new builds, use Korean labels when the user writes Korean.

## Trace the experiment first

- Identify the current run using the live process or queue, protocol and log timestamps. Resolve model, seed, attempt, rank, epoch, step and split. Check where a resumed run supersedes earlier records. Verify one real log event and the validation writer's schema before implementing the adapter.
- Keep the training process and research artifacts intact. Use a separate monitor directory, process and output root. Aggregate on the host. Serve only allowlisted files and JSON fields on loopback. Keep raw logs, identifiers, predictions, weights, paths and images private. Use an SSH tunnel for remote access.
- Read the status from the queue lock, start, final step, validation, completed artifacts, retries and age of last event as available. Mark inferred states. Compute duration from timestamps and ETA from observed throughput with units and scope. Distinguish a live connection from a stale training log.

## Build or adapt

For a new build, prefer a small local server plus static HTML, CSS and JavaScript. The optional **assets/** include the responsive white and black Pretendard layout and the variable font with its license. Serve the font at `/font.woff2` or adjust the CSS path. For the binary-classification example, see [the data contract](references/api.md) before adapting the markup and rendering code. Replace project labels, class names, seed/model conventions and task-specific controls before use. Map the actual data source into the subset of the example schema that applies, or adapt the rendering functions. Do not carry over the example's protocol as a new experiment requirement.

- Show active model and seed, epoch and step progress, elapsed time, loss, learning rate, system health and latest update. Separate sampled rank-local values from aggregated epoch means. Label smoothing windows. Make historical selections persist during refresh and add a return-to-live control.
- Collect NVIDIA utilization, memory, temperature and power on a bounded timer independent of page requests. Use a timeout, handle unsupported fields and retain a bounded time series. Explicitly mark missing GPU telemetry. Identify device-wide values shared by other jobs.
- Add validation history, current and best epoch using the original selection rule, split-specific quantitative metrics, and run comparison where applicable. Provide readable mobile views and aggregate CSV export. Distinguish unavailable data from numerical zero.
- Use one timed fetch at a time. Retain the last successful snapshot during outages, show its age and retry. Provide an HTML fallback for a missing script, including a reload link. Stage assets before starting the server.
- When persistent monitoring is requested, use an independent tmux session or the project's process manager. Avoid duplicate listeners. Record the start command, environment, data sources, units, polling periods and restart procedure.

## Validation and confusion matrices

Use the native per-epoch validation output first. Check sample unit, label order, score transform, threshold and tie convention. Sum distributed counts only after excluding padded duplicate samples. For binary classification, show actual rows and predicted columns, TN, FP, FN, TP, counts and row fractions. Check sums and class supports. Recompute threshold metrics from counts, and leave undefined ratios blank. Derive AP, AUROC and curves from scores. For multiclass, use the experiment's class mapping and averaging method.

Aggregate AP and AUROC cannot determine a matrix. If requested matrices are missing, look for validation predictions. If replay is appropriate and within the task's compute budget, read completed checkpoints in a separate throttled worker with memory headroom, identical preprocessing, split, batch order, scoring and precision. Publish aggregates atomically per run and epoch only after sample counts and native metrics match within a documented tolerance. Mark pending, mismatch and failure visibly. Report extra compute and delay. Never tune a threshold on test data or change checkpoint selection through UI controls.

## Verify before delivery

1. Run `python scripts/check_dashboard.py http://127.0.0.1:PORT/ --api /api/live --require runs` from this skill folder. Adapt the API and required keys. It checks HTML, local linked scripts, styles, preloaded fonts and JSON. A working API alone cannot establish a working page.
2. Open the served URL in a real browser. Check console and network errors, font loading, desktop and mobile overflow, populated cards, and a changed timestamp over one refresh period. Compare live values to the source. Exercise model, epoch, cutoff, chart and export controls as present.
3. For a stuck page, isolate HTTP, asset MIME or path, script execution and API schema errors. Reproduce a failed response in a browser-only route interception, restore it and check automatic recovery. Keep synthetic fixtures out of the live service.
4. Return the direct URL, access instructions if remote, verification evidence, any data still pending and the boundaries of any replay. Mention if existing tabs require a reload.
