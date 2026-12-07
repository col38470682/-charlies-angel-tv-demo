CREATE TABLE safety_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL,
  nonce TEXT NOT NULL,
  surface TEXT NOT NULL CHECK (surface IN ('publication','status','live','group')),
  target TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('minor','coercion','intimate','explicit')),
  moment TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','reviewing','reported','closed')),
  reviewer_id TEXT,
  cybertip_receipt TEXT,
  CHECK (state <> 'reported' OR cybertip_receipt IS NOT NULL),
  UNIQUE(reporter_id,nonce)
);
--> statement-breakpoint
CREATE INDEX safety_reports_queue ON safety_reports(state,category,created_at);
