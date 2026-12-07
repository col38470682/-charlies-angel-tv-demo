ALTER TABLE temporary_call_drafts ADD COLUMN rules_version TEXT;
--> statement-breakpoint
ALTER TABLE temporary_call_drafts ADD COLUMN rules_accepted_at INTEGER;
--> statement-breakpoint
ALTER TABLE temporary_call_proofs ADD COLUMN notice_version TEXT;
--> statement-breakpoint
ALTER TABLE temporary_call_proofs ADD COLUMN third_party_authorized INTEGER CHECK(third_party_authorized IN (0,1));
