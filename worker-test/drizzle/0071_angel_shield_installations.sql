-- Server-issued browser installation identifiers; not physical-device identifiers.
CREATE TABLE IF NOT EXISTS angel_shield_installations (
  device_key TEXT PRIMARY KEY,
  issued_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER,
  CHECK (expires_at > issued_at)
);
