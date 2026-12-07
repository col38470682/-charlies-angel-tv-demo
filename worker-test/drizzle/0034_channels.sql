CREATE TABLE channels (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE channel_follows (
  account_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  PRIMARY KEY (account_id, channel_id)
);
--> statement-breakpoint
CREATE TABLE channel_posts (
  id TEXT PRIMARY KEY,
  channel_id TEXT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX channel_posts_recent ON channel_posts(channel_id, created_at DESC, id DESC);
