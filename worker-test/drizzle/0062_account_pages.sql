CREATE TABLE account_pages (
  id TEXT PRIMARY KEY NOT NULL,
  owner_id TEXT NOT NULL,
  actor_id TEXT NOT NULL UNIQUE
);

CREATE INDEX account_pages_owner ON account_pages(owner_id);
