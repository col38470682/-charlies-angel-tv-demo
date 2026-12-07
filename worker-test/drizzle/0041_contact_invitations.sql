CREATE TABLE inbox_contact_invitations (
  id TEXT PRIMARY KEY NOT NULL,
  sender_id TEXT NOT NULL REFERENCES message_contacts(account_id),
  recipient_id TEXT NOT NULL REFERENCES message_contacts(account_id),
  expires_at INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','declined')),
  UNIQUE(sender_id, recipient_id),
  CHECK(sender_id <> recipient_id)
);
--> statement-breakpoint
CREATE INDEX inbox_contact_invitations_received ON inbox_contact_invitations(recipient_id, state, expires_at);
--> statement-breakpoint
CREATE TRIGGER inbox_contact_invitation_accepted
AFTER UPDATE OF state ON inbox_contact_invitations
WHEN OLD.state='pending' AND NEW.state='accepted'
BEGIN
  INSERT INTO saved_contacts (owner_id, contact_id)
  VALUES (NEW.sender_id, NEW.recipient_id), (NEW.recipient_id, NEW.sender_id)
  ON CONFLICT(owner_id, contact_id) DO NOTHING;
END;
