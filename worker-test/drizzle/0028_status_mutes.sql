CREATE TABLE status_mutes (
  account_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  PRIMARY KEY (account_id, author_id),
  CHECK (account_id <> author_id)
);
