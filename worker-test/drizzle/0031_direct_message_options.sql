CREATE TABLE direct_message_options (
  account_id TEXT NOT NULL,
  peer_id TEXT NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0,
  muted INTEGER NOT NULL DEFAULT 0,
  blocked INTEGER NOT NULL DEFAULT 0,
  hidden_through INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id,peer_id)
);
--> statement-breakpoint
CREATE TABLE direct_message_reports (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL,
  peer_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
