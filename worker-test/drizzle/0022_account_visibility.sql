CREATE TABLE account_privacy (
  account_id TEXT PRIMARY KEY NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('public','private')),
  audience TEXT NOT NULL CHECK (audience IN ('public','followers','following','only_me')),
  comments TEXT NOT NULL CHECK (comments IN ('public','private','off'))
);
--> statement-breakpoint
CREATE TABLE publication_privacy (
  post_id TEXT PRIMARY KEY NOT NULL REFERENCES publications(id),
  audience TEXT NOT NULL CHECK (audience IN ('public','followers','following','only_me')),
  comments TEXT NOT NULL CHECK (comments IN ('public','private','off'))
);
--> statement-breakpoint
CREATE TABLE account_follows (
  follower_id TEXT NOT NULL,
  followed_id TEXT NOT NULL,
  PRIMARY KEY (follower_id, followed_id),
  CHECK (follower_id <> followed_id)
);
--> statement-breakpoint
ALTER TABLE comments ADD COLUMN private_comment INTEGER NOT NULL DEFAULT 0 CHECK (private_comment IN (0,1));
--> statement-breakpoint
CREATE TRIGGER publication_privacy_defaults AFTER INSERT ON publications
BEGIN
  INSERT INTO publication_privacy (post_id,audience,comments)
  SELECT NEW.id,audience,comments FROM account_privacy WHERE account_id=NEW.account_id;
END;
