ALTER TABLE account_privacy ADD COLUMN use_publication_defaults INTEGER NOT NULL DEFAULT 1
  CHECK (use_publication_defaults IN (0,1));
--> statement-breakpoint
DROP TRIGGER publication_privacy_defaults;
--> statement-breakpoint
CREATE TRIGGER publication_privacy_defaults AFTER INSERT ON publications
BEGIN
  INSERT INTO publication_privacy (post_id,audience,comments,comment_audience)
  SELECT NEW.id,audience,comments,comment_audience
  FROM account_privacy
  WHERE account_id=NEW.account_id AND use_publication_defaults=1;
END;
