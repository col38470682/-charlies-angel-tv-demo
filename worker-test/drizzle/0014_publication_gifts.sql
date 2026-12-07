ALTER TABLE publications ADD COLUMN gifts_shared INTEGER NOT NULL DEFAULT 0 CHECK (gifts_shared IN (0, 1));
--> statement-breakpoint
CREATE TABLE publication_gifts (
  id TEXT PRIMARY KEY NOT NULL,
  post_id TEXT NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
  sender_id TEXT NOT NULL,
  gift TEXT NOT NULL CHECK (gift IN ('🌹', '⭐')),
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX publication_gifts_history ON publication_gifts(post_id, created_at DESC, id DESC);
