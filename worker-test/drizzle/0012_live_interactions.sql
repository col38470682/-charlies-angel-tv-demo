ALTER TABLE private_lives ADD COLUMN interaction_options TEXT NOT NULL DEFAULT '{}';
--> statement-breakpoint
CREATE TABLE live_interactions (
  id TEXT PRIMARY KEY NOT NULL,
  room TEXT NOT NULL REFERENCES private_lives(room),
  account_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('comment','reaction','gift')),
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX live_interactions_feed ON live_interactions(room, created_at);
--> statement-breakpoint
CREATE INDEX live_interactions_rate ON live_interactions(room, account_id, created_at);
