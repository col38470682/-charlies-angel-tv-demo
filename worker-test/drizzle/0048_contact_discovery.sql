ALTER TABLE profiles ADD COLUMN contact_name_key TEXT;
CREATE INDEX profiles_contact_name_key ON profiles(contact_name_key);

CREATE TABLE contact_discovery (
  account_id TEXT PRIMARY KEY NOT NULL,
  private INTEGER NOT NULL CHECK(private IN (0,1)),
  by_name INTEGER NOT NULL CHECK(by_name IN (0,1)),
  pseudonym TEXT,
  pseudonym_key TEXT,
  phone TEXT,
  email_key TEXT
);
CREATE INDEX contact_discovery_pseudonym ON contact_discovery(pseudonym_key);
CREATE INDEX contact_discovery_phone ON contact_discovery(phone);
CREATE INDEX contact_discovery_email ON contact_discovery(email_key);

CREATE TABLE contact_discovery_limits (
  account_id TEXT PRIMARY KEY NOT NULL,
  window INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);
