# Example browser contract

The optional template uses no frontend dependencies. Serve `assets/index.html` at `/`, `ui.css` at `/ui.css`, `app.js` at `/app.js`, and `PretendardVariable.woff2` as `font/woff2` at `/font.woff2`. Keep the font license alongside it. Use explicit routes, JSON MIME, no-store for mutable responses, no external resources, and loopback-only access. The template uses KST. Adapt timezone, chart legends, assumptions and unused controls together.

## GET /api/live

Build a nonempty object from the project's own artifacts. Use finite numbers or null. Timestamps are Unix seconds. Percentages in device telemetry range from 0 to 100. Performance ratios range from 0 to 1.

- `now`, `busy` (queue running), `active` (run id or null), `watcher` (replay heartbeat if used), `hold_after` (optional seed after which scheduling pauses) and `ready` (array of seed strings with finalized reports).
- `config` includes name, epochs, steps per epoch as steps, patience, batch per rank as batch, world, optimizer, lr, decay, train_n, train_cancer (rename to the target positive count throughout), validation_n, integer seeds and arms. Use controlled arm identifiers matching `[A-Za-z0-9-]+` and an optional labels dictionary. This example assumes all seeds use the same arms. Escape other untrusted values before insertion into HTML.
- `hardware` includes at, cpu, ram, freeGB, gpus and history. Each GPU has id, name, util, used and total in MiB, temp in Celsius, power in W, clock in MHz, and fan in percent. History rows are [timestamp, utilization of first GPU, utilization of second GPU, …]. Keep the order stable. Use an empty GPU list for unavailable telemetry.
- `runs` contains one entry per scheduled combination. Each has id formatted as seed_arm, status, epoch, step, updated, lr, began, live, history and epochs. Available states are queued, held, starting, training, validating, saving, complete, stale, retry and stopped. Live is null or an object with t, step, loss, seconds since epoch start, scale and skipped. History rows are [epoch, step, sampled loss, timestamp] in ascending order.
- Within a run, `epochs` is an ascending list of completed validations. Each has epoch, n, ap, auc, end, seconds, best (whether it set a new best then), losses, lr, skipped, positive (sampled positives), bce, processed, status and operating. Map the losses object to the project's actual training loss terms in the parts table. For native metrics, adapt replay wording. For derived data, status can be pending, waiting, starting, running, failed or verified.
- `operating` maps criterion names to tn, fp, fn, tp, cut (logit), sensitivity, specificity, precision, npv, accuracy, balanced, mcc and f1. The example identifiers sp90, sp95 and sp99 refer to minimum specificity and p50 to probability 0.5. The example displays the sigmoid of the cutoff. Adapt these identifiers and the transform to the actual protocol. Leave operating empty until available.

## Optional detail routes

- `/api/epoch/{id}/{epoch}` returns an object with roc and pr fields, each an array of aggregate [x,y] pairs in ascending x order. Use false positive rate vs sensitivity for ROC and recall vs precision for PR. Provide immutable completed records only because the page caches them.
- `/api/results/{seed}` returns finalized aggregate rows with model, cohort, n, cases, AP, AUROC, sens, spec, tp and fp. The template excludes the val cohort here. Disable the panel if the study has no such results.
