ALTER TABLE messages ADD COLUMN ttl_seconds INTEGER NOT NULL DEFAULT 0 CHECK(ttl_seconds IN (0, 3600, 86400, 604800));
ALTER TABLE group_messages ADD COLUMN ttl_seconds INTEGER NOT NULL DEFAULT 0 CHECK(ttl_seconds IN (0, 3600, 86400, 604800));

CREATE VIEW visible_messages AS
SELECT m.*, CASE WHEN ttl_seconds>0 THEN created_at+ttl_seconds*1000 END AS expires_at
FROM messages m
WHERE ttl_seconds=0 OR created_at+ttl_seconds*1000>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER);

CREATE VIEW visible_group_messages AS
SELECT m.rowid AS rowid, m.*, CASE WHEN ttl_seconds>0 THEN created_at+ttl_seconds*1000 END AS expires_at
FROM group_messages m
WHERE ttl_seconds=0 OR created_at+ttl_seconds*1000>CAST((julianday('now')-2440587.5)*86400000 AS INTEGER);
