ALTER TABLE comments ADD COLUMN parent_id TEXT REFERENCES comments(id);
--> statement-breakpoint
CREATE TABLE publication_reactions (
  post_id TEXT NOT NULL REFERENCES publications(id),
  account_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('like','favorite')),
  PRIMARY KEY (post_id, account_id, kind)
);
