-- Authorization policy only. No recording, storage upload or media access is activated.
CREATE TABLE IF NOT EXISTS angel_recording_v141_grants(
 room TEXT NOT NULL REFERENCES private_lives(room) ON DELETE CASCADE,
 account_id TEXT NOT NULL,
 owner_id TEXT NOT NULL,
 sources TEXT NOT NULL CHECK(json_valid(sources) AND json_type(sources)='array'),
 mode TEXT NOT NULL CHECK(mode IN ('personal','program','selected','separate')),
 audio INTEGER NOT NULL CHECK(audio IN (0,1)),
 download INTEGER NOT NULL CHECK(download IN (0,1)),
 share INTEGER NOT NULL CHECK(share IN (0,1)),
 retention_days INTEGER NOT NULL CHECK(retention_days IN (1,7,30,90)),
 revision INTEGER NOT NULL CHECK(revision>=1),
 state TEXT NOT NULL CHECK(state IN ('pending','accepted','declined','revoked','ended')),
 updated_at INTEGER NOT NULL,
 accepted_at INTEGER,
 PRIMARY KEY(room,account_id)
);
CREATE INDEX IF NOT EXISTS angel_recording_v141_recipient ON angel_recording_v141_grants(account_id,room);
CREATE TABLE IF NOT EXISTS angel_recording_v141_audit(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 room TEXT NOT NULL REFERENCES private_lives(room) ON DELETE CASCADE,
 account_id TEXT NOT NULL,
 revision INTEGER NOT NULL,
 state TEXT NOT NULL,
 changed_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS angel_recording_v141_audit_room ON angel_recording_v141_audit(room,id);
CREATE TRIGGER IF NOT EXISTS angel_recording_v141_audit_insert AFTER INSERT ON angel_recording_v141_grants
BEGIN
 INSERT INTO angel_recording_v141_audit(room,account_id,revision,state,changed_at) VALUES(NEW.room,NEW.account_id,NEW.revision,NEW.state,NEW.updated_at);
END;
CREATE TRIGGER IF NOT EXISTS angel_recording_v141_audit_update AFTER UPDATE ON angel_recording_v141_grants
WHEN NEW.revision<>OLD.revision OR NEW.state<>OLD.state
BEGIN
 INSERT INTO angel_recording_v141_audit(room,account_id,revision,state,changed_at) VALUES(NEW.room,NEW.account_id,NEW.revision,NEW.state,NEW.updated_at);
END;
CREATE TRIGGER IF NOT EXISTS angel_recording_v141_live_end AFTER UPDATE OF ended ON private_lives
WHEN OLD.ended=0 AND NEW.ended=1
BEGIN
 UPDATE angel_recording_v141_grants SET state='ended',updated_at=CAST(strftime('%s','now') AS INTEGER)*1000
 WHERE room=NEW.room AND state IN ('pending','accepted');
END;
CREATE TRIGGER IF NOT EXISTS angel_recording_v141_invite_revoked AFTER UPDATE OF revoked ON live_invitations
WHEN OLD.revoked=0 AND NEW.revoked=1
BEGIN
 UPDATE angel_recording_v141_grants SET state='revoked',revision=revision+1,accepted_at=NULL,updated_at=CAST(strftime('%s','now') AS INTEGER)*1000
 WHERE room=NEW.room AND account_id=NEW.account_id AND state IN ('pending','accepted');
END;
