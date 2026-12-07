CREATE TABLE account_contact_nicknames (
  owner_id TEXT NOT NULL,
  peer_id TEXT NOT NULL,
  nickname TEXT NOT NULL CHECK (length(nickname) BETWEEN 1 AND 60),
  PRIMARY KEY (owner_id, peer_id),
  CHECK (owner_id <> peer_id)
);
