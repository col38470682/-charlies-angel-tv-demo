CREATE TABLE private_lives (
  room TEXT PRIMARY KEY NOT NULL,
  host_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  ended INTEGER NOT NULL DEFAULT 0,
  started INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE live_invitations (
  room TEXT NOT NULL REFERENCES private_lives(room),
  account_id TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','accepted','declined','joined')),
  PRIMARY KEY (room, account_id)
);
--> statement-breakpoint
CREATE INDEX live_invitations_account ON live_invitations(account_id, state);
