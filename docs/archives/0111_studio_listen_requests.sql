CREATE TABLE IF NOT EXISTS studio_listen_requests (
  room TEXT NOT NULL,
  account_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'refused')),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (room, account_id),
  FOREIGN KEY (room, account_id) REFERENCES live_invitations(room, account_id) ON DELETE CASCADE
);
