CREATE TABLE temporary_call_drafts (
  owner_id TEXT PRIMARY KEY NOT NULL,
  details TEXT NOT NULL CHECK(json_valid(details)),
  revision INTEGER NOT NULL CHECK(revision > 0)
);
--> statement-breakpoint
CREATE TABLE temporary_call_restrictions (
  account_id TEXT PRIMARY KEY NOT NULL,
  blocked_until INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE temporary_call_contact_codes (
  account_id TEXT PRIMARY KEY NOT NULL,
  code_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE temporary_call_contact_confirmations (
  owner_id TEXT NOT NULL,
  peer_id TEXT NOT NULL,
  PRIMARY KEY(owner_id, peer_id),
  CHECK(owner_id <> peer_id)
);
