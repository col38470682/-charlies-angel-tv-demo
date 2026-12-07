ALTER TABLE publications ADD COLUMN starter_sound_id TEXT
  CHECK (starter_sound_id IS NULL OR sound_source_id IS NULL);
--> statement-breakpoint
ALTER TABLE statuses ADD COLUMN starter_sound_id TEXT
  CHECK (starter_sound_id IS NULL OR sound_source_id IS NULL);
