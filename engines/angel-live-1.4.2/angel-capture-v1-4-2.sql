-- Draft additive persistence for the capture orchestrator. No capture enabled.
CREATE TABLE IF NOT EXISTS angel_capture_v142_jobs(
 id TEXT PRIMARY KEY,
 room TEXT NOT NULL,
 owner TEXT NOT NULL,
 epoch_ms INTEGER NOT NULL,
 deadline_ms INTEGER NOT NULL CHECK(deadline_ms>epoch_ms),
 max_bytes INTEGER NOT NULL CHECK(max_bytes>0),
 max_track_seconds INTEGER NOT NULL CHECK(max_track_seconds>0),
 state TEXT NOT NULL CHECK(state IN ('reserved','starting','active','stop_requested','reconciling','complete','failed')),
 created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS angel_capture_v142_one_active
 ON angel_capture_v142_jobs(room) WHERE state NOT IN ('complete','failed');
CREATE TABLE IF NOT EXISTS angel_capture_v142_segments(
 key TEXT PRIMARY KEY,
 job TEXT NOT NULL REFERENCES angel_capture_v142_jobs(id),
 source TEXT NOT NULL CHECK(source IN ('cam1','cam2','cam3','cam4','master')),
 provider_room TEXT NOT NULL,
 track_id TEXT NOT NULL,
 deadline_ms INTEGER NOT NULL,
 estimated_bytes INTEGER NOT NULL CHECK(estimated_bytes>0),
 egress_id TEXT UNIQUE,
 state TEXT NOT NULL CHECK(state IN ('reserved','starting','active','stop_requested','reconciling','complete','failed')),
 start_ns TEXT,
 end_ns TEXT,
 verified_bytes INTEGER CHECK(verified_bytes>=0),
 verified INTEGER NOT NULL DEFAULT 0 CHECK(verified IN (0,1)),
 CHECK(verified=0 OR (state='complete' AND start_ns IS NOT NULL AND end_ns IS NOT NULL AND verified_bytes IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS angel_capture_v142_acl(
 segment TEXT NOT NULL REFERENCES angel_capture_v142_segments(key),
 account TEXT NOT NULL,
 grant_revision INTEGER NOT NULL,
 expires_at INTEGER NOT NULL,
 download INTEGER NOT NULL CHECK(download IN (0,1)),
 share INTEGER NOT NULL CHECK(share IN (0,1)),
 PRIMARY KEY(segment,account)
);
CREATE TABLE IF NOT EXISTS angel_capture_v142_consent(
 room TEXT NOT NULL,
 account TEXT NOT NULL,
 source TEXT NOT NULL CHECK(source IN ('cam1','cam2','cam3','cam4','master')),
 revision INTEGER NOT NULL CHECK(revision>0),
 accepted INTEGER NOT NULL CHECK(accepted IN (0,1)),
 expires_at INTEGER NOT NULL,
 PRIMARY KEY(room,account,source)
);
CREATE INDEX IF NOT EXISTS angel_capture_v142_stop ON angel_capture_v142_jobs(state,deadline_ms);
CREATE TRIGGER IF NOT EXISTS angel_capture_v142_on_close AFTER UPDATE OF ended ON private_lives
WHEN OLD.ended=0 AND NEW.ended=1
BEGIN
 UPDATE angel_capture_v142_jobs SET state='stop_requested' WHERE room=NEW.room AND state IN ('reserved','starting','active','reconciling');
END;
-- Requires a durable reconciler; setting stop_requested is NOT proof of provider shutdown.
CREATE TRIGGER IF NOT EXISTS angel_capture_v142_on_consent AFTER UPDATE ON angel_capture_v142_consent
WHEN OLD.revision<>NEW.revision OR NEW.accepted=0 OR NEW.expires_at<OLD.expires_at
BEGIN
 UPDATE angel_capture_v142_jobs SET state='stop_requested' WHERE room=NEW.room AND state IN ('reserved','starting','active','reconciling');
END;
CREATE TRIGGER IF NOT EXISTS angel_capture_v142_owner_change AFTER UPDATE ON angel_recording_v141_grants
WHEN NEW.account_id=NEW.owner_id AND (NEW.revision<>OLD.revision OR NEW.state<>'accepted')
BEGIN
 UPDATE angel_capture_v142_jobs SET state='stop_requested' WHERE room=NEW.room AND state IN ('reserved','starting','active','reconciling');
END;
