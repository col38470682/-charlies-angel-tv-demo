-- Internal policy primitives. Device identities must originate from a trusted server registrar.
ALTER TABLE direct_message_options ADD COLUMN shield_live_visible INTEGER NOT NULL DEFAULT 0 CHECK (shield_live_visible IN (0,1));

CREATE VIEW angel_shield_directional_pairs AS
WITH roots AS (
 SELECT d.account_id AS blocker_id, d.peer_id AS original_peer_id,
        COALESCE(p.owner_id,d.peer_id) AS blocked_owner, d.shield_live_visible
 FROM direct_message_options d LEFT JOIN account_pages p ON p.actor_id=d.peer_id
 WHERE d.blocked=1
), expanded AS (
 SELECT blocker_id,original_peer_id,original_peer_id AS blocked_id,shield_live_visible FROM roots
 UNION SELECT blocker_id,original_peer_id,blocked_owner,shield_live_visible FROM roots
 UNION SELECT r.blocker_id,r.original_peer_id,p.actor_id,r.shield_live_visible FROM roots r JOIN account_pages p ON p.owner_id=r.blocked_owner
)
SELECT * FROM expanded WHERE blocker_id<>blocked_id;

CREATE TABLE angel_shield_verified_devices (
 owner_id TEXT NOT NULL,
 device_key TEXT NOT NULL,
 verified_at INTEGER NOT NULL,
 revoked_at INTEGER,
 PRIMARY KEY(owner_id,device_key)
);
CREATE INDEX angel_shield_device_lookup ON angel_shield_verified_devices(device_key);
CREATE TABLE angel_shield_device_restrictions (
 blocker_id TEXT NOT NULL,
 original_peer_id TEXT NOT NULL,
 device_key TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 expires_at INTEGER NOT NULL CHECK(expires_at=created_at+2592000),
 PRIMARY KEY(blocker_id,original_peer_id,device_key)
);
CREATE INDEX angel_shield_restriction_lookup ON angel_shield_device_restrictions(device_key,expires_at);
CREATE VIEW angel_shield_active_device_restrictions AS
 SELECT r.* FROM angel_shield_device_restrictions r
 JOIN direct_message_options d ON d.account_id=r.blocker_id AND d.peer_id=r.original_peer_id
 WHERE d.blocked=1 AND r.expires_at>unixepoch();

CREATE TRIGGER angel_shield_capture_device_insert AFTER INSERT ON direct_message_options WHEN NEW.blocked=1
BEGIN
 INSERT OR IGNORE INTO angel_shield_device_restrictions
 SELECT NEW.account_id,NEW.peer_id,v.device_key,unixepoch(),unixepoch()+2592000
 FROM angel_shield_verified_devices v
 WHERE v.revoked_at IS NULL AND v.verified_at<=unixepoch()
 AND v.owner_id=COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=NEW.peer_id),NEW.peer_id);
END;
CREATE TRIGGER angel_shield_capture_device_update AFTER UPDATE OF blocked ON direct_message_options WHEN NEW.blocked=1 AND OLD.blocked<>1
BEGIN
 INSERT OR IGNORE INTO angel_shield_device_restrictions
 SELECT NEW.account_id,NEW.peer_id,v.device_key,unixepoch(),unixepoch()+2592000
 FROM angel_shield_verified_devices v
 WHERE v.revoked_at IS NULL AND v.verified_at<=unixepoch()
 AND v.owner_id=COALESCE((SELECT owner_id FROM account_pages WHERE actor_id=NEW.peer_id),NEW.peer_id);
END;
CREATE TRIGGER angel_shield_release_device AFTER UPDATE OF blocked ON direct_message_options WHEN OLD.blocked=1 AND NEW.blocked<>1
BEGIN
 DELETE FROM angel_shield_device_restrictions WHERE blocker_id=OLD.account_id AND original_peer_id=OLD.peer_id;
 UPDATE direct_message_options SET shield_live_visible=0 WHERE account_id=OLD.account_id AND peer_id=OLD.peer_id;
END;
CREATE TRIGGER angel_shield_release_device_delete AFTER DELETE ON direct_message_options
BEGIN
 DELETE FROM angel_shield_device_restrictions WHERE blocker_id=OLD.account_id AND original_peer_id=OLD.peer_id;
END;
