CREATE TABLE inbox_activity (
  account_id TEXT PRIMARY KEY NOT NULL,
  audience TEXT NOT NULL CHECK(audience IN ('public','friends','none')),
  last_active INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE group_invitations (
  group_id TEXT NOT NULL REFERENCES chat_groups(id) ON DELETE CASCADE,
  account_id TEXT NOT NULL,
  declined INTEGER NOT NULL DEFAULT 0 CHECK(declined IN (0,1)),
  PRIMARY KEY(group_id,account_id)
);
--> statement-breakpoint
CREATE INDEX group_invitations_account ON group_invitations(account_id);
