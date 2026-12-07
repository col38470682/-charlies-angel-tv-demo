CREATE TABLE saved_contacts (
  owner_id TEXT NOT NULL REFERENCES message_contacts(account_id),
  contact_id TEXT NOT NULL REFERENCES message_contacts(account_id),
  PRIMARY KEY (owner_id, contact_id),
  CHECK (owner_id <> contact_id)
);
