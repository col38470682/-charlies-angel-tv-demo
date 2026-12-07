ALTER TABLE publications ADD COLUMN allow_sound_reuse INTEGER NOT NULL DEFAULT 0 CHECK (allow_sound_reuse IN (0,1));
--> statement-breakpoint
ALTER TABLE publications ADD COLUMN sound_source_id TEXT REFERENCES publications(id) ON DELETE SET NULL;
