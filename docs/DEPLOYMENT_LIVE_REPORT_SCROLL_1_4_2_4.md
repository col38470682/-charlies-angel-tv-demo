# Live report scroll 1.4.2.4

Deployed 2026-12-18 10:48:52 UTC (04:48:52 CST) on `charlies-angel-tv-test` only. Previous version `e21a8b2e`, new `7a2e0e3b`, observed `100% Ready`. Exact source comparison before and after append verified.

Both Studio and TV report dialogs are constrained to dynamic viewport, have internal vertical scrolling, reachable controls, focusable report content, and fallback for very short windows. No report data, recording provider, or Shield permission changes.

Validation: Node syntax, candidate evaluation and both surface patch anchors passed; close-client and report regressions passed. Local Chromium layout check could not launch because the installed wrapper lacks its executable; actual mobile Safari touch scroll remains unverified. User can refresh Studio and open the previous report via history to test top/bottom and close. No new Live needed. Recording stays disabled.
