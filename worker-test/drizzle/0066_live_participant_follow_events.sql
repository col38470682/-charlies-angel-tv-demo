-- Counts distinct new followers acquired from a live, independently of gifts.
CREATE TABLE IF NOT EXISTS live_participant_follow_events (
  room TEXT NOT NULL,
  follower_id TEXT NOT NULL,
  followed_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (room, follower_id, followed_id),
  CHECK (follower_id <> followed_id)
);
CREATE INDEX IF NOT EXISTS idx_live_participant_follow_events_target
  ON live_participant_follow_events (room, followed_id);
