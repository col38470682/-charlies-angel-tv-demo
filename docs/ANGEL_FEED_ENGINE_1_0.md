# Angel Feed Engine 1.0 — test 2026-12-17

## Deployment
Cloudflare test Worker charlies-angel-tv-test, version 30f4a8d1 active, previous version f7bd88fa. Patch appended after the existing Worker; full pre-existing source verified byte-for-byte (normalized editor UTF-8 text). No schema/secret/production change. Main and Angel Shield branch are not modified.

## API
GET /api/publications?angel-feed=all|following|explore ; sort=recent|relevance|popular ; q <=100 characters ; limit=1..24 ; before=cursor. Existing route remains unchanged when angel-feed is absent. Reuses server identity, page scope, publicationVisibilitySql and blocked_contact_pairs; additional root checks cover linked identities. Explorer only lists public posts of public accounts. If Shield installation flag is enabled, listing requires trusted registrar/key and excludes active installation restrictions; no flag enabled by this patch.

For You ranks followed authors and matching interest hashtags, then time. Popular ranks likes + shares over the last seven days. Sorting is dynamic and cursor pagination deduplicates client-side, but changes to scores can cause temporary omissions until refresh. Categories use caption matching in this first version, not a classified media catalog. Remote items never enter the own-publication cache. Detail and reactions use existing APIs.

## Tests
Node 24: node tests/angel-feed-engine-v1.test.cjs (run at repo root), or point CATV_WORKER_SOURCE at the exact locally compiled test Worker. Actual patch SQL was tested using the active baseline and SQLite fixtures; syntax and idempotence also passed. Compiled Worker import and mocked authenticated request passed, forged identity refused, no-store response. The root served the intro, compact feed and engine markers. Pre-existing root wrapper warnings (home stories, fullscreen status, status repost baseline mismatch) were observed on both previous and new baseline and not changed.

## Limits
No authenticated cross-account browser test, live D1 query validation, or actual iPhone visual check. Protected site access not bypassed. Device policy is integrated for feed listing only; direct existing media/detail and LiveKit rules remain separate and must be verified in the final Shield integration. No production rollout. Roll back to f7bd88fa if test fails. Coordinate future deployments; this patch is archived as an append-only integration and not automatically applied by main build yet.
