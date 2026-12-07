CREATE TABLE temporary_call_proofs (
  id TEXT PRIMARY KEY NOT NULL,
  owner_id TEXT NOT NULL UNIQUE REFERENCES temporary_call_drafts(owner_id) ON DELETE CASCADE,
  draft_revision INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('housing','medical','other-aid')),
  state TEXT NOT NULL CHECK(state IN ('submitted','approved','changes-required','rejected','expired')),
  media_type TEXT,
  document BLOB,
  nonce BLOB,
  submitted_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  decision_note TEXT,
  CHECK((state='submitted' AND document IS NOT NULL AND nonce IS NOT NULL AND media_type IS NOT NULL)
    OR (state<>'submitted' AND document IS NULL AND nonce IS NULL AND media_type IS NULL))
);
--> statement-breakpoint
CREATE INDEX temporary_call_proofs_pending ON temporary_call_proofs(state,expires_at);
--> statement-breakpoint
CREATE TABLE temporary_call_proof_audit (
  id TEXT PRIMARY KEY NOT NULL,
  proof_id TEXT NOT NULL,
  reviewer_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('view','approved','changes-required','rejected')),
  occurred_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TRIGGER temporary_call_proof_draft_updated AFTER UPDATE OF details ON temporary_call_drafts
WHEN OLD.details<>NEW.details
BEGIN
  DELETE FROM temporary_call_proofs WHERE owner_id=NEW.owner_id;
END;
--> statement-breakpoint
CREATE TRIGGER temporary_call_proof_draft_deleted AFTER DELETE ON temporary_call_drafts
BEGIN
  DELETE FROM temporary_call_proofs WHERE owner_id=OLD.owner_id;
END;
