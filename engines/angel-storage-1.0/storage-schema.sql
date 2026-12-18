-- Additive, not applied to the Worker. No payment, capture or storage calls.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS angel_storage_accounts(
 id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('individual','institution')),
 active INTEGER NOT NULL CHECK(active IN (0,1)),
 cloud_bytes_limit INTEGER NOT NULL CHECK(cloud_bytes_limit BETWEEN 0 AND 9007199254740991),
 monthly_track_seconds_limit INTEGER NOT NULL CHECK(monthly_track_seconds_limit BETWEEN 0 AND 9007199254740991),
 retention_days INTEGER NOT NULL CHECK(retention_days BETWEEN 1 AND 365),
 cloud_enabled INTEGER NOT NULL CHECK(cloud_enabled IN (0,1))
);
CREATE TABLE IF NOT EXISTS angel_storage_members(
 account_id TEXT NOT NULL REFERENCES angel_storage_accounts(id), user_id TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('admin','teacher','student')), active INTEGER NOT NULL CHECK(active IN (0,1)),
 PRIMARY KEY(account_id,user_id)
);
CREATE TABLE IF NOT EXISTS angel_storage_reservations(
 id TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES angel_storage_accounts(id), actor_id TEXT NOT NULL,
 month TEXT NOT NULL CHECK(length(month)=7 AND month GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]' AND substr(month,6,2) BETWEEN '01' AND '12'),
 mode TEXT NOT NULL CHECK(mode IN ('cloud','hybrid')),
 bytes INTEGER NOT NULL CHECK(bytes BETWEEN 1 AND 9007199254740991),
 track_seconds INTEGER NOT NULL CHECK(track_seconds BETWEEN 0 AND 9007199254740991),
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL CHECK(expires_at>created_at),
 state TEXT NOT NULL DEFAULT 'held' CHECK(state IN ('held','released','consumed')),
 CHECK(mode!='hybrid' OR track_seconds=0)
);
CREATE TABLE IF NOT EXISTS angel_storage_assets(
 id TEXT PRIMARY KEY, reservation_id TEXT NOT NULL UNIQUE REFERENCES angel_storage_reservations(id),
 object_key TEXT NOT NULL UNIQUE, bytes INTEGER NOT NULL CHECK(bytes>0),
 created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL CHECK(expires_at>created_at),
 state TEXT NOT NULL CHECK(state IN ('private','delete_pending','deleted'))
);
CREATE TABLE IF NOT EXISTS angel_storage_acl(
 asset_id TEXT NOT NULL REFERENCES angel_storage_assets(id), user_id TEXT NOT NULL,
 expires_at INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN (0,1)),
 PRIMARY KEY(asset_id,user_id)
);
-- Atomic reservation: no check-then-write race between professors.
CREATE TRIGGER IF NOT EXISTS angel_storage_reserve BEFORE INSERT ON angel_storage_reservations BEGIN
 SELECT CASE WHEN NEW.state!='held' OR NOT EXISTS(
 SELECT 1 FROM angel_storage_accounts a JOIN angel_storage_members m ON a.id=m.account_id
 WHERE a.id=NEW.account_id AND a.active=1 AND a.cloud_enabled=1 AND m.user_id=NEW.actor_id AND m.active=1 AND m.role IN ('admin','teacher')
 AND NEW.expires_at-NEW.created_at<=a.retention_days*86400000
 ) THEN RAISE(ABORT,'storage permission or retention denied') END;
 SELECT CASE WHEN NEW.bytes > (SELECT cloud_bytes_limit FROM angel_storage_accounts WHERE id=NEW.account_id)
 - COALESCE((SELECT SUM(bytes) FROM angel_storage_reservations WHERE account_id=NEW.account_id AND state='held'),0)
 - COALESCE((SELECT SUM(s.bytes) FROM angel_storage_assets s JOIN angel_storage_reservations r ON s.reservation_id=r.id WHERE r.account_id=NEW.account_id AND s.state!='deleted'),0)
 THEN RAISE(ABORT,'storage quota exceeded') END;
 SELECT CASE WHEN NEW.track_seconds > (SELECT monthly_track_seconds_limit FROM angel_storage_accounts WHERE id=NEW.account_id)
 - COALESCE((SELECT SUM(track_seconds) FROM angel_storage_reservations WHERE account_id=NEW.account_id AND month=NEW.month AND state!='released'),0)
 THEN RAISE(ABORT,'track quota exceeded') END;
END;
CREATE TRIGGER IF NOT EXISTS angel_storage_reservation_immutable BEFORE UPDATE ON angel_storage_reservations
WHEN NEW.id!=OLD.id OR NEW.account_id!=OLD.account_id OR NEW.actor_id!=OLD.actor_id OR NEW.month!=OLD.month OR NEW.mode!=OLD.mode OR NEW.bytes!=OLD.bytes OR NEW.track_seconds!=OLD.track_seconds OR NEW.created_at!=OLD.created_at OR NEW.expires_at!=OLD.expires_at OR OLD.state!='held' OR NEW.state NOT IN ('released','consumed')
BEGIN SELECT RAISE(ABORT,'invalid reservation transition'); END;
CREATE TRIGGER IF NOT EXISTS angel_storage_asset_guard BEFORE INSERT ON angel_storage_assets BEGIN
 SELECT CASE WHEN NEW.state!='private' OR NOT EXISTS(SELECT 1 FROM angel_storage_reservations r WHERE r.id=NEW.reservation_id AND r.state='held' AND NEW.bytes<=r.bytes AND NEW.created_at>=r.created_at AND NEW.expires_at<=r.expires_at) THEN RAISE(ABORT,'asset requires held reservation') END;
END;
CREATE TRIGGER IF NOT EXISTS angel_storage_asset_consume AFTER INSERT ON angel_storage_assets BEGIN
 UPDATE angel_storage_reservations SET state='consumed' WHERE id=NEW.reservation_id;
END;
CREATE TRIGGER IF NOT EXISTS angel_storage_no_fake_consume BEFORE UPDATE ON angel_storage_reservations
WHEN NEW.state='consumed' AND NOT EXISTS(SELECT 1 FROM angel_storage_assets WHERE reservation_id=NEW.id)
BEGIN SELECT RAISE(ABORT,'asset missing'); END;
CREATE TRIGGER IF NOT EXISTS angel_storage_asset_immutable BEFORE UPDATE ON angel_storage_assets
WHEN NEW.id!=OLD.id OR NEW.reservation_id!=OLD.reservation_id OR NEW.object_key!=OLD.object_key OR NEW.bytes!=OLD.bytes OR NEW.created_at!=OLD.created_at OR NEW.expires_at!=OLD.expires_at OR NOT ((OLD.state='private' AND NEW.state='delete_pending') OR (OLD.state='delete_pending' AND NEW.state='deleted'))
BEGIN SELECT RAISE(ABORT,'invalid asset transition'); END;
CREATE VIEW IF NOT EXISTS angel_storage_access AS
 SELECT s.id AS asset_id, acl.user_id, MIN(s.expires_at,acl.expires_at) AS expires_at
 FROM angel_storage_assets s JOIN angel_storage_reservations r ON r.id=s.reservation_id
 JOIN angel_storage_accounts a ON a.id=r.account_id JOIN angel_storage_acl acl ON acl.asset_id=s.id
 JOIN angel_storage_members m ON m.account_id=r.account_id AND m.user_id=acl.user_id
 WHERE a.active=1 AND m.active=1 AND s.state='private' AND acl.revoked=0;
-- Consumers MUST enforce expires_at > server time, verify current consent/Shield,
-- and use a private, authenticated download route. No object key exposed by view.
-- Only verified object deletion may transition delete_pending -> deleted.
-- Release only if no provider capture was started; uncertain operations stay held.
