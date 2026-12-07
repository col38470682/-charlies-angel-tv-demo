CREATE TABLE publication_copy_reports (
  id TEXT PRIMARY KEY NOT NULL,
  reporter_id TEXT NOT NULL,
  target_id TEXT NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
  source_id TEXT NOT NULL REFERENCES publications(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('sound','image','both')),
  start_seconds REAL,
  end_seconds REAL,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','resolved','dismissed')),
  created_at INTEGER NOT NULL,
  CHECK (target_id <> source_id),
  CHECK ((start_seconds IS NULL AND end_seconds IS NULL) OR
    (start_seconds IS NOT NULL AND start_seconds >= 0 AND end_seconds IS NOT NULL AND end_seconds > start_seconds)),
  UNIQUE (reporter_id,target_id,source_id,kind)
);
--> statement-breakpoint
CREATE INDEX publication_copy_reports_queue ON publication_copy_reports(status,created_at);
