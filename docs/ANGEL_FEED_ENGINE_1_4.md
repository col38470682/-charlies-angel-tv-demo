# Angel Feed Engine 1.4 — performance and pre-launch validation
Date: 2026-12-17 (America/Chicago). Test Worker only: charlies-angel-tv-test. Active Cloudflare version 4b62b009; rollback version 3c876b73. Branch derived from codex/angel-feed-engine-v1-3; no main or Angel Shield branch changes.

## Changes
- Light listing path for chronological/following and search, preserving visibility, privacy, identity and ranking semantics. Personalized/popular ranking uses prior qualified engagement.
- Materialized bounded page before display counter lookups; bounded ready browser caches (24 entries, busy requests temporarily exempt).
- Two idempotent D1 indexes verified on charlies-angel-tv-test-db; account_follows_incoming already present. No destructive migration.
- Reuse existing minute Cron; run retention at top of hour. Delete only watch signals and attributed shares older than 30 days, integrity budgets older than 24 hours, maximum 1000 rows per table per hour. Consent, publications, accounts and messages remain untouched. Original scheduled handler preserved.
- Fail closed (503) when required feed tables are missing rather than downgrading to unqualified scores.
- Worker candidate was compared byte-for-byte to editor before deployment, previous complete source preserved as prefix.

## Local workload
Node 24, SQLite in-memory, 5000 synthetic publications, 250 creators, 25,000 reactions/signals, 5 sequential rounds each per version per mode, 50 reads total. Median query+handler ms:
|mode|1.3|1.4|
|---|---:|---:|
|Personalized|858.4|818.1|
|Following/recent|67.5|16.1|
|Explore/recent|349.3|29.7|
|Explore/popular|496.9|439.7|
|Search relevance|383.6|38.1|

Exact ranking and cursor parity on fixtures, privacy and block tests, consent, raw share suppression, budget/root and watch tests, scheduled retention bound, hourly gating, existing scheduled handler, idempotent patch/schema, syntax and module import passed. Run `CATV_WORKER_SOURCE=/path/to/authorized-worker-source.mjs CATV_BENCHMARK=1 node tests/angel-feed-engine-v1-4.test.cjs` from repository root. Source may also be supplied by worker-test/worker/publications.mjs and relationships.mjs where present.

## Remaining launch gates
These are synthetic sequential tests, not concurrent network load or production p95. Measure real request/error/CPU/D1 rates during authorized multi-device pilot; validate privacy and Angel Shield, feed responsiveness, consent and statistics, Cron execution after deployment; logs/traces were disabled in overview, enable or use authorized monitoring before pilot. Cloudflare Access still protects preview; no bypass. iPhone/iPad account testing not performed by automated agent. Editor's preexisting static diagnostics (475 prior, 478 after) are not a clean static check; syntax, import and fixture tests passed and dashboard confirms active deploy. Roll back Worker to 3c876b73 if regression; additive indexes can remain. No production/public launch authorized by these results.