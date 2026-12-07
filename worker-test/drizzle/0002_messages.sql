CREATE TABLE message_contacts (
  account_id TEXT PRIMARY KEY NOT NULL,
  code TEXT NOT NULL UNIQUE
);
--> statement-breakpoint
CREATE TABLE messages (
  id TEXT PRIMARY KEY NOT NULL,
  sender TEXT NOT NULL REFERENCES message_contacts(account_id),
  recipient TEXT NOT NULL REFERENCES message_contacts(account_id),
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX messages_sender ON messages(sender, created_at DESC);
--> statement-breakpoint
CREATE INDEX messages_recipient ON messages(recipient, created_at DESC);
