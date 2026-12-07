CREATE TABLE publications (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL,
  media_type TEXT NOT NULL,
  caption TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX publications_owner_date ON publications (account_id, created_at DESC, id DESC);
