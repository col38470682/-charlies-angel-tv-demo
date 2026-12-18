# Angel Group & Education Bridge 1.0 — isolated candidate
Date: 2026-12-18. Base: Angel Storage 1.0, Worker capture-readiness 1.4.2.5.

## Entry point
Profile → Éducation → Mes groupes / Mes travaux / Mon dossier.
Direct /education/. Personal page identities cannot call the API using a managed identity.
The authenticated preview is explicitly labelled, returns no real student records and denies mutation. Existing group assignment API, personal publishing and Shield branches unchanged.
The backend includes prepared request/cancel and source-release paths and student publication requests. Real usage stays blocked by two server flags (unset); institution registration, recipient access to evidence, admission decision endpoint and actual controlled publication require further integration. No seed for real students, no deployment of SQL, no capture or billing.

## Rules
* Private institutional groups explicitly mapped to a verified institution; never infer from name. Existing approved members must already belong to the institution. New approved membership checks institutional rights; a mapped group cannot become discoverable.
* Source transfer is student-selected individual institutional work from existing group receipt, not personal messages or any shared media. The original private receipt remains intact. A release locks its manifest. A human target administrator decides level; source approval alone never changes enrollment. Transfer (not parallel enrollment) atomically archives origin and revokes only explicitly linked origin group membership, invitations and assignment delegation. Existing personal account unchanged. No automatic new group nomination. No archive of temporary chat inherited.
* Academic work/exam submissions remain private. An explicit student request and institutional approval apply to an individual verified receipt. Approval is not automatic publication, nor a public URL. A separate sanitized derivative and normal moderation, rights/consent and Shield checks required before actual social-feed publication. Personal originals remain eligible through normal publishing rules. Unlabelled external reuploads cannot be reliably classified by this module.
* Existing messages, codes, session restrictions, temporary groups, notifications, role limits and identity policies remain in force. Storage accounts and school admins must be provisioned server-side, using verified institutions (no self-appointed role). Do not activate on actual student data before security/retention review; academic material may be sensitive and involve minors.
* Before real activation: review all group read/media/search/notification/LiveKit paths with central policy, revoke real live tokens and caches on transfer, vet evidence/third-party consent and protected recipients; provide secure reviewed file routes and actual decision UI, handle audit/review/revocation, expirations and retention/purge. Flags do not replace those controls.

## Test steps
Apply in local SQLite: Storage schema, Passport schema, Bridge schema, with representative existing group table fixtures. Run python test-bridge.py from the bridge directory (adjust folder layout if in repo). The checked-in paths target scratch sibling directories; in repo use engines/angel-storage-1.0 and engines/angel-academic-passport-1.0, or use the adjusted test path fallback.
Compose worker from exact currently active baseline, appending worker-patch.js; run node --check, then ANGEL_CANDIDATE=/absolute/candidate.mjs node --test test-worker-preview.mjs. Existing storage tests: 12; bridge SQL tests: 9; composed Worker preview tests: 3. These are simulated/local, not proof of Cloudflare D1 integration or real student-data transfer.
