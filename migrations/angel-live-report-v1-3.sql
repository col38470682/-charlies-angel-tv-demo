-- Additive, no historical estimates: only sessions started after this migration have full audience coverage.
CREATE TABLE IF NOT EXISTS angel_live_v13_metrics(
 room TEXT PRIMARY KEY NOT NULL REFERENCES private_lives(room) ON DELETE CASCADE,
 tracking_started_at INTEGER NOT NULL, peak_observed INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS angel_live_v13_viewers(
 room TEXT NOT NULL REFERENCES private_lives(room) ON DELETE CASCADE,
 account_id TEXT NOT NULL, first_seen INTEGER NOT NULL,last_seen INTEGER NOT NULL,
 present INTEGER NOT NULL DEFAULT 1,
 PRIMARY KEY(room,account_id)
);
CREATE INDEX IF NOT EXISTS angel_live_v13_presence ON angel_live_v13_viewers(room,present,last_seen);
CREATE TABLE IF NOT EXISTS angel_live_v13_follows(
 room TEXT NOT NULL REFERENCES private_lives(room) ON DELETE CASCADE,
 account_id TEXT NOT NULL, followed_at INTEGER NOT NULL, PRIMARY KEY(room,account_id)
);
CREATE TRIGGER IF NOT EXISTS angel_live_v13_start AFTER UPDATE OF started ON private_lives
WHEN OLD.started=0 AND NEW.started=1 AND NEW.ended=0 AND NEW.call_created_at IS NULL AND json_extract(NEW.interaction_options,'$.call') IS NULL
BEGIN
 INSERT OR IGNORE INTO angel_live_v13_metrics(room,tracking_started_at)
 VALUES(NEW.room,CAST(strftime('%s','now') AS INTEGER)*1000);
END;
-- The join acknowledgement normally follows SDK connection. Renewal extends the admission but not the token.
CREATE TRIGGER IF NOT EXISTS angel_live_v13_presence_join AFTER UPDATE OF state ON live_invitations
WHEN NEW.state='joined' AND NEW.revoked=0 AND NEW.admission_device IS NOT NULL
 AND NEW.admission_until>CAST(strftime('%s','now') AS INTEGER)*1000

 AND EXISTS(SELECT 1 FROM angel_live_v13_metrics m JOIN private_lives l ON l.room=m.room
 WHERE l.room=NEW.room AND l.ended=0 AND l.started=1 AND l.host_id<>NEW.account_id AND l.expires_at>CAST(strftime('%s','now') AS INTEGER)*1000)
BEGIN
 INSERT INTO angel_live_v13_viewers(room,account_id,first_seen,last_seen,present)
 VALUES(NEW.room,NEW.account_id,CAST(strftime('%s','now') AS INTEGER)*1000,CAST(strftime('%s','now') AS INTEGER)*1000,1)
 ON CONFLICT(room,account_id) DO UPDATE SET last_seen=excluded.last_seen,present=1;
 UPDATE angel_live_v13_metrics SET peak_observed=max(peak_observed,
 (SELECT count(*) FROM angel_live_v13_viewers v JOIN live_invitations i ON i.room=v.room AND i.account_id=v.account_id
 WHERE v.room=NEW.room AND v.present=1 AND v.last_seen>=CAST(strftime('%s','now') AS INTEGER)*1000-45000 AND i.revoked=0 AND i.admission_until>CAST(strftime('%s','now') AS INTEGER)*1000))
 WHERE room=NEW.room;
END;
CREATE TRIGGER IF NOT EXISTS angel_live_v13_presence_renew AFTER UPDATE OF admission_until ON live_invitations
WHEN NEW.state='joined' AND NEW.revoked=0 AND NEW.admission_device IS NOT NULL
 AND NEW.admission_until>CAST(strftime('%s','now') AS INTEGER)*1000
 AND NEW.admission_until>OLD.admission_until AND NEW.admission_token_until=OLD.admission_token_until
 AND EXISTS(SELECT 1 FROM angel_live_v13_metrics m JOIN private_lives l ON l.room=m.room
 WHERE l.room=NEW.room AND l.ended=0 AND l.started=1 AND l.host_id<>NEW.account_id AND l.expires_at>CAST(strftime('%s','now') AS INTEGER)*1000)
BEGIN
 INSERT INTO angel_live_v13_viewers(room,account_id,first_seen,last_seen,present)
 VALUES(NEW.room,NEW.account_id,CAST(strftime('%s','now') AS INTEGER)*1000,CAST(strftime('%s','now') AS INTEGER)*1000,1)
 ON CONFLICT(room,account_id) DO UPDATE SET last_seen=excluded.last_seen,present=1;
 UPDATE angel_live_v13_metrics SET peak_observed=max(peak_observed,
 (SELECT count(*) FROM angel_live_v13_viewers v JOIN live_invitations i ON i.room=v.room AND i.account_id=v.account_id
 WHERE v.room=NEW.room AND v.present=1 AND v.last_seen>=CAST(strftime('%s','now') AS INTEGER)*1000-45000 AND i.revoked=0 AND i.admission_until>CAST(strftime('%s','now') AS INTEGER)*1000))
 WHERE room=NEW.room;
END;
CREATE TRIGGER IF NOT EXISTS angel_live_v13_presence_leave AFTER UPDATE OF admission_until,revoked,state ON live_invitations
WHEN NEW.revoked=1 OR NEW.state<>'joined' OR NEW.admission_until<OLD.admission_until
BEGIN
 UPDATE angel_live_v13_viewers SET present=0 WHERE room=NEW.room AND account_id=NEW.account_id;
END;
-- Distinct confirmed relationship insertions during an observed presence; not causal attribution.
CREATE TRIGGER IF NOT EXISTS angel_live_v13_follow AFTER INSERT ON account_follows
BEGIN
 INSERT OR IGNORE INTO angel_live_v13_follows(room,account_id,followed_at)
 SELECT l.room,NEW.follower_id,CAST(strftime('%s','now') AS INTEGER)*1000
 FROM private_lives l JOIN angel_live_v13_viewers v ON v.room=l.room AND v.account_id=NEW.follower_id
 JOIN live_invitations i ON i.room=l.room AND i.account_id=v.account_id
 WHERE l.host_id=NEW.followed_id AND l.started=1 AND l.ended=0 AND l.expires_at>CAST(strftime('%s','now') AS INTEGER)*1000
 AND v.present=1 AND i.revoked=0 AND i.admission_until>CAST(strftime('%s','now') AS INTEGER)*1000
 AND v.last_seen>=CAST(strftime('%s','now') AS INTEGER)*1000-45000;
END;
CREATE INDEX IF NOT EXISTS angel_live_v13_history ON private_lives(host_id,ended,expires_at,room);
CREATE INDEX IF NOT EXISTS angel_live_v13_wallet ON test_wallet_entries(target,recipient_id,context);
