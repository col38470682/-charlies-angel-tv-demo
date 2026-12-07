CREATE TABLE inbox_archives (
  account_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('direct','group')),
  thread_id TEXT NOT NULL,
  PRIMARY KEY (account_id,kind,thread_id)
);
