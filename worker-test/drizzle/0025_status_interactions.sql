ALTER TABLE statuses ADD COLUMN permissions INTEGER NOT NULL DEFAULT 0 CHECK (permissions BETWEEN 0 AND 7);
--> statement-breakpoint
CREATE TABLE status_likes (
  status_id TEXT NOT NULL REFERENCES statuses(id),
  account_id TEXT NOT NULL,
  PRIMARY KEY (status_id,account_id)
);
--> statement-breakpoint
CREATE TABLE status_comments (
  id TEXT PRIMARY KEY NOT NULL,
  status_id TEXT NOT NULL REFERENCES statuses(id),
  account_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX status_comments_lookup ON status_comments(status_id,created_at DESC);
