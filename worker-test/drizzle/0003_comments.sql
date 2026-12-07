CREATE TABLE comment_settings (
  post_id TEXT PRIMARY KEY NOT NULL REFERENCES publications(id),
  enabled INTEGER NOT NULL,
  audiences TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE comments (
  id TEXT PRIMARY KEY NOT NULL,
  post_id TEXT NOT NULL REFERENCES publications(id),
  author_id TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX comments_post_date ON comments(post_id, created_at DESC);
