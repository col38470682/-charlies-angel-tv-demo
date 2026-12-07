ALTER TABLE publications ADD COLUMN allow_library_save INTEGER NOT NULL DEFAULT 0 CHECK (allow_library_save IN (0,1));
--> statement-breakpoint
CREATE TABLE publication_library (
  account_id TEXT NOT NULL,
  post_id TEXT NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
  saved_at INTEGER NOT NULL,
  PRIMARY KEY (account_id,post_id)
);
--> statement-breakpoint
CREATE INDEX publication_library_post ON publication_library(post_id);
--> statement-breakpoint
CREATE TRIGGER revoke_publication_library_saves AFTER UPDATE OF allow_library_save ON publications
WHEN OLD.allow_library_save=1 AND NEW.allow_library_save=0
BEGIN
  DELETE FROM publication_library WHERE post_id=NEW.id;
END;
