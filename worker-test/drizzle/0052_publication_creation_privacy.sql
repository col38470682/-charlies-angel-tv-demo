ALTER TABLE publications ADD COLUMN creation_privacy TEXT CHECK (creation_privacy IS NULL OR json_valid(creation_privacy));
--> statement-breakpoint
DROP TRIGGER publication_privacy_defaults;
--> statement-breakpoint
CREATE TRIGGER publication_privacy_defaults AFTER INSERT ON publications
BEGIN
  INSERT INTO publication_privacy (post_id,audience,comments,comment_audience)
  SELECT NEW.id,
    COALESCE(json_extract(NEW.creation_privacy,'$.audience'),
      CASE WHEN ap.use_publication_defaults=1 THEN ap.audience END,'only_me'),
    COALESCE(json_extract(NEW.creation_privacy,'$.comments'),
      CASE WHEN ap.use_publication_defaults=1 THEN ap.comments END,'public'),
    COALESCE(json_extract(NEW.creation_privacy,'$.commentAudience'),
      CASE WHEN ap.use_publication_defaults=1 THEN ap.comment_audience END,'everyone')
  FROM (SELECT 1) LEFT JOIN account_privacy ap ON ap.account_id=NEW.account_id;
END;
