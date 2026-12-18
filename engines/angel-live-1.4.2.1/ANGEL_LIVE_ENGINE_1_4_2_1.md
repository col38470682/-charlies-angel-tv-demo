# Angel Live Engine 1.4.2.1 — prévalidation intégrée, read-only
2026-12-18. Worker test only; no Angel Shield change.
- Cloudflare before: active 8f4bcdb8. D1 schema checked (private_lives, live_invitations, studios, studio_cameras, studio_requests, profiles, blocked_contact_pairs).
- Applied and verified the 1.4.1 D1 migration (2 tables, 2 indexes, 4 triggers); deployed exact append-only 1.4.1 candidate, active b292786e.
- Worker has LIVEKIT_TV_API_KEY, LIVEKIT_TV_API_SECRET, LIVEKIT_TV_URL names and DB/BUCKET bindings. No dedicated recording S3 variables observed. Values not inspected. Existence is not proof of valid credentials.
- Preflight integrates into REC dialog, host only, active Live only, same origin. Uses verified database slot and provider participant lookup. No provider identities, raw response, tokens or track identifiers returned. Private/warning/disabled cameras excluded; this is an inventory observation only, not proof of recording authorization or camera content. Egress ListEgress read-only; R2 media HEAD only. No StartEgress or media writes.
- Dedicated recording storage, consent registry, master audio, durable stop and actual recording activation remain blocked. No source footage has been created. App Preview iframe refuses Cloudflare Access, so a signed-in device test remains required.
- Local fixture tests pass (mock provider, actual sqlite) and Worker candidate parses/imports. Existing static editor diagnostics include reassignment of a function binding (valid JavaScript) and pre-existing TypeScript diagnostics.

## Manual real validation
1. On the test URL start a permitted test Live and link the iPhone and iPad as cameras (no real audience/private material).
2. Open REC > Vérifier les caméras. Check Camera 1/2 observed and Egress list authorized. Turn off Camera 2 video and repeat: it must not be observed after the server policy updates. Test co-host cannot access diagnostics.
3. Configure a separate private R2 test recording bucket and minimum scope S3 credentials; confirm spend limits before any paid test. Set ANGEL_RECORDING_S3_ENDPOINT, ANGEL_RECORDING_S3_BUCKET, ANGEL_RECORDING_S3_ACCESS_KEY and ANGEL_RECORDING_S3_SECRET as appropriate server variables/secrets. Do not share secret values in chat or GitHub. No existing bucket exposure or credentials changes.
4. Implement and validate explicit publisher and audio contributor consent, master source, stop guarantee with durable service and provider cap, media output verification; then run a short opt-in two-camera test and verify the actual independently stored clips, audio and timestamps. Verify closing/revoking stops provider and no orphan job. Only then enable user recording.
