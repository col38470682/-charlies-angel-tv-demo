ALTER TABLE statuses ADD COLUMN sound_source_id TEXT REFERENCES publications(id) ON DELETE SET NULL;
