CREATE TABLE statuses (
  id TEXT PRIMARY KEY NOT NULL,
  account_id TEXT NOT NULL,
  body TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 500),
  audience TEXT NOT NULL CHECK (audience IN ('public','followers','following','only_me')),
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX statuses_account_created ON statuses(account_id, created_at DESC);
