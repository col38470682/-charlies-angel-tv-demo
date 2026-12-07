ALTER TABLE private_lives ADD COLUMN public_capacity INTEGER CHECK (public_capacity IN (0,2,4,6,8));
--> statement-breakpoint
ALTER TABLE live_invitations ADD COLUMN stage_seat INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE INDEX public_lives_active ON private_lives(started, ended, expires_at) WHERE public_capacity IS NOT NULL;
