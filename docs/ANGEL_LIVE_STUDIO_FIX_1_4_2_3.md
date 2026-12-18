# Angel Live Studio fix 1.4.2.3 — candidate

Base: Worker test candidate storage probe retry 1.4.2.2 (`66f3c6f1`). No changes to Angel Shield, migrations, recording provider, budget, or storage permissions.

## Changes
- Keep the active dock on a Studio state HTTP 410 (closed session) so that secure close and its final report can finish. HTTP 403 still tears down the dock. Parent media previews are stopped on close.
- Always expose authenticated, server owner-scoped Live report/history on the Studio management page, not the camera join page. No fabricated metrics.
- Clear disconnected receiver and stale signal; normal poll may reconnect only with current server authorization. Fresh Studio sessions still need their own QR enrolment; camera credentials are not carried forward.
- Explicit recording-disabled status on the management page. Existing capture guard remains enabled and no real recording is started.

## Local validation
Candidate imported successfully; evaluated Studio script passed node --check and assertions on closure, history, reconnection and warning. Existing close-client, report, and multi-recording regression suites passed. Public worker fetch without Access authorization was denied as expected. No real device, media or browser acceptance test performed. Candidate not deployed.

## Acceptance after test deployment
On iPhone as host, enrol Cam2 on iPad with the current QR; confirm visible thumbnail before and during Live; terminate with confirmation, view report, close and reopen report via history. Create a fresh Studio and pair Cam2 via new QR, repeat. Disconnect/reconnect network during a Live and verify only authorized video returns. No recording is expected until explicitly enabled after capture preflight, consent, budget and stop verification.
