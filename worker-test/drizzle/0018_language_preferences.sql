CREATE TABLE language_preferences (account_id TEXT PRIMARY KEY NOT NULL, language TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE caption_translations (
  post_id TEXT NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
  language TEXT NOT NULL,
  original TEXT NOT NULL,
  translated TEXT NOT NULL,
  source TEXT,
  PRIMARY KEY (post_id, language)
);
