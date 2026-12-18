CREATE TABLE IF NOT EXISTS angel_live_v12_closures(
 room TEXT PRIMARY KEY NOT NULL REFERENCES private_lives(room) ON DELETE CASCADE,
 started_at INTEGER,
 state TEXT NOT NULL CHECK(state IN ('active','closing','verifying','closed')),
 requested_at INTEGER,
 reason TEXT,
 first_media_stopped_at INTEGER,
 confirmed_at INTEGER,
 next_attempt_at INTEGER NOT NULL DEFAULT 0,
 lease_until INTEGER NOT NULL DEFAULT 0,
 claim TEXT,
 attempts INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS angel_live_v12_due ON angel_live_v12_closures(state,next_attempt_at);
CREATE TRIGGER IF NOT EXISTS angel_live_v12_track_start AFTER UPDATE OF started ON private_lives
WHEN NEW.started=1 AND NEW.ended=0 AND NEW.call_created_at IS NULL AND json_extract(NEW.interaction_options,'$.call') IS NULL
BEGIN
 INSERT OR IGNORE INTO angel_live_v12_closures(room,started_at,state)
 VALUES(NEW.room,CAST(strftime('%s','now') AS INTEGER)*1000,'active');
END;
CREATE TRIGGER IF NOT EXISTS angel_live_v12_track_end AFTER UPDATE OF ended ON private_lives
WHEN OLD.ended=0 AND NEW.ended=1 AND NEW.started=1 AND NEW.call_created_at IS NULL AND json_extract(NEW.interaction_options,'$.call') IS NULL
BEGIN
 INSERT INTO angel_live_v12_closures(room,state,requested_at,reason,next_attempt_at)
 VALUES(NEW.room,'closing',CAST(strftime('%s','now') AS INTEGER)*1000,
 CASE WHEN OLD.expires_at<=CAST(strftime('%s','now') AS INTEGER)*1000 THEN 'expired' ELSE 'legacy' END,0)
 ON CONFLICT(room) DO UPDATE SET state='closing',requested_at=excluded.requested_at,reason=excluded.reason,next_attempt_at=0
 WHERE angel_live_v12_closures.state='active';
END;
-- Existing currently active ordinary lives only; their actual start is not known.
INSERT OR IGNORE INTO angel_live_v12_closures(room,state)
SELECT room,'active' FROM private_lives WHERE started=1 AND ended=0 AND expires_at>CAST(strftime('%s','now') AS INTEGER)*1000
 AND call_created_at IS NULL AND json_extract(interaction_options,'$.call') IS NULL;
