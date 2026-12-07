CREATE TABLE group_notification_preferences (
  group_id TEXT NOT NULL REFERENCES chat_groups(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL,
  muted INTEGER NOT NULL DEFAULT 0 CHECK (muted IN (0,1)),
  read_through INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (group_id, account_id)
);
