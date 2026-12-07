ALTER TABLE inbox_contact_invitations ADD COLUMN sender_shared INTEGER NOT NULL DEFAULT 0 CHECK(sender_shared IN (0,1));
--> statement-breakpoint
ALTER TABLE inbox_contact_invitations ADD COLUMN recipient_shared INTEGER NOT NULL DEFAULT 0 CHECK(recipient_shared IN (0,1));
--> statement-breakpoint
CREATE TRIGGER inbox_contact_invitation_confirm_both_codes
AFTER UPDATE OF recipient_shared ON inbox_contact_invitations
WHEN OLD.recipient_shared=0 AND NEW.recipient_shared=1
  AND NEW.state='accepted' AND NEW.sender_shared=1
BEGIN
  INSERT INTO temporary_call_contact_confirmations (owner_id, peer_id)
  VALUES (NEW.sender_id, NEW.recipient_id), (NEW.recipient_id, NEW.sender_id)
  ON CONFLICT(owner_id, peer_id) DO NOTHING;
END;
