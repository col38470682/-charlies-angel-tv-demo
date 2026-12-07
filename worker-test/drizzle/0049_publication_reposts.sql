ALTER TABLE publications ADD COLUMN allow_repost INTEGER NOT NULL DEFAULT 0 CHECK (allow_repost IN (0,1));
--> statement-breakpoint
CREATE TABLE publication_reposts (
  account_id TEXT NOT NULL,
  post_id TEXT NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (account_id, post_id)
);
--> statement-breakpoint
CREATE INDEX publication_reposts_timeline ON publication_reposts(account_id, created_at DESC, post_id);
--> statement-breakpoint
CREATE INDEX publication_reposts_post ON publication_reposts(post_id);
--> statement-breakpoint
CREATE TRIGGER publication_reposts_revoke AFTER UPDATE OF allow_repost ON publications
WHEN OLD.allow_repost = 1 AND NEW.allow_repost = 0
BEGIN
  DELETE FROM publication_reposts WHERE post_id = NEW.id;
END;
