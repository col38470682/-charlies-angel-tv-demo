-- Additive migration. Existing activity and gift triggers are preserved.
CREATE TABLE IF NOT EXISTS angel_live_v11_event_receipts (
  id TEXT PRIMARY KEY NOT NULL,
  room TEXT NOT NULL REFERENCES private_lives(room) ON DELETE CASCADE,
  account_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('comment','reaction','gift')),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS angel_live_v11_receipts_room ON angel_live_v11_event_receipts(room);
-- No comment body, gift details or payment data retained in the receipt.
CREATE TRIGGER IF NOT EXISTS angel_live_v11_prevent_replay BEFORE INSERT ON live_interactions
WHEN EXISTS(SELECT 1 FROM angel_live_v11_event_receipts WHERE id=NEW.id)
BEGIN SELECT RAISE(IGNORE); END;
CREATE TRIGGER IF NOT EXISTS angel_live_v11_record_receipt AFTER INSERT ON live_interactions
BEGIN
  INSERT INTO angel_live_v11_event_receipts(id,room,account_id,kind,created_at)
  VALUES(NEW.id,NEW.room,NEW.account_id,NEW.kind,NEW.created_at);
END;
-- Only current raw events can be backfilled; previously purged IDs cannot be recovered.
INSERT OR IGNORE INTO angel_live_v11_event_receipts(id,room,account_id,kind,created_at)
SELECT id,room,account_id,kind,created_at FROM live_interactions;
CREATE TABLE IF NOT EXISTS angel_live_v11_share_receipts (
  id TEXT PRIMARY KEY NOT NULL,
  room TEXT NOT NULL REFERENCES private_lives(room) ON DELETE CASCADE,
  account_id TEXT NOT NULL,
  detail TEXT NOT NULL CHECK(detail IN ('live-link','individual-copy')),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS angel_live_v11_share_room ON angel_live_v11_share_receipts(room);
CREATE TRIGGER IF NOT EXISTS angel_live_v11_share_count AFTER INSERT ON angel_live_v11_share_receipts
BEGIN
  INSERT INTO live_session_activity(room,account_id,category,detail,total,last_at)
  VALUES(NEW.room,NEW.account_id,'sharing',NEW.detail,1,NEW.created_at)
  ON CONFLICT(room,account_id,category,detail) DO UPDATE SET total=total+1,last_at=max(last_at,excluded.last_at);
END;
