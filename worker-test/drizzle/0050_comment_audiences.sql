ALTER TABLE account_privacy ADD COLUMN comment_audience TEXT NOT NULL DEFAULT 'everyone'
  CHECK (comment_audience IN ('everyone','followers','following','tips'));
--> statement-breakpoint
ALTER TABLE publication_privacy ADD COLUMN comment_audience TEXT
  CHECK (comment_audience IN ('everyone','followers','following','tips'));
--> statement-breakpoint
DROP TRIGGER publication_privacy_defaults;
--> statement-breakpoint
CREATE TRIGGER publication_privacy_defaults AFTER INSERT ON publications
BEGIN
  INSERT INTO publication_privacy (post_id,audience,comments,comment_audience)
  SELECT NEW.id,audience,comments,comment_audience FROM account_privacy WHERE account_id=NEW.account_id;
END;
