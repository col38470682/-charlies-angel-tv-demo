ALTER TABLE private_lives ADD COLUMN audience_limit INTEGER CHECK (audience_limit BETWEEN 1 AND 300);
ALTER TABLE private_lives ADD COLUMN stage_limit INTEGER CHECK (stage_limit BETWEEN 0 AND 16);
ALTER TABLE live_invitations ADD COLUMN admission_device TEXT;
ALTER TABLE live_invitations ADD COLUMN admission_until INTEGER NOT NULL DEFAULT 0;
ALTER TABLE live_invitations ADD COLUMN admission_token_until INTEGER NOT NULL DEFAULT 0;
CREATE INDEX live_admissions_active ON live_invitations(room,admission_until);
