CREATE TABLE live_stage_requests (
  room TEXT NOT NULL,
  account_id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('microphone', 'camera')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approving', 'accepted', 'refused')),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (room, account_id),
  FOREIGN KEY (room, account_id) REFERENCES live_invitations(room, account_id)
);
