DROP TRIGGER inbox_contact_invitation_accepted;
--> statement-breakpoint
CREATE TRIGGER inbox_contact_invitation_accept_shared_code
AFTER UPDATE OF state ON inbox_contact_invitations
WHEN OLD.state='pending' AND NEW.state='accepted' AND NEW.sender_shared=1
BEGIN
  INSERT INTO saved_contacts (owner_id, contact_id)
  VALUES (NEW.recipient_id, NEW.sender_id)
  ON CONFLICT(owner_id, contact_id) DO NOTHING;
END;
--> statement-breakpoint
CREATE TRIGGER inbox_contact_invitation_save_returned_code
AFTER UPDATE OF recipient_shared ON inbox_contact_invitations
WHEN OLD.recipient_shared=0 AND NEW.recipient_shared=1
  AND NEW.state='accepted' AND NEW.sender_shared=1
BEGIN
  INSERT INTO saved_contacts (owner_id, contact_id)
  VALUES (NEW.sender_id, NEW.recipient_id)
  ON CONFLICT(owner_id, contact_id) DO NOTHING;
END;
