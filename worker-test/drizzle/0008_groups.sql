CREATE TABLE chat_groups (
  id TEXT PRIMARY KEY NOT NULL,
  admin_id TEXT NOT NULL,
  name TEXT NOT NULL,
  topics TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE group_requests (
  group_id TEXT NOT NULL REFERENCES chat_groups(id),
  account_id TEXT NOT NULL,
  state TEXT NOT NULL CHECK(state IN ('pending','approved','declined')),
  PRIMARY KEY(group_id, account_id)
);
--> statement-breakpoint
CREATE TABLE group_messages (
  id TEXT PRIMARY KEY NOT NULL,
  group_id TEXT NOT NULL REFERENCES chat_groups(id),
  sender TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX group_messages_date ON group_messages(group_id, created_at DESC);
