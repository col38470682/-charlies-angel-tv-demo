-- Live identities established by the authenticated token issuer only.
CREATE TABLE IF NOT EXISTS angel_shield_live_identities (
  room TEXT NOT NULL,
  identity TEXT NOT NULL,
  account_id TEXT NOT NULL,
  installation_key TEXT NOT NULL DEFAULT '',
  registered_at INTEGER NOT NULL,
  PRIMARY KEY(room, identity, installation_key)
);
CREATE INDEX IF NOT EXISTS angel_shield_live_identity_account
ON angel_shield_live_identities(room, account_id);
