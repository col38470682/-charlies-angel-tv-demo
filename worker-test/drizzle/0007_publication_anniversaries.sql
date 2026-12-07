CREATE TABLE publication_anniversary_actions (
  post_id TEXT NOT NULL REFERENCES publications(id),
  cycle INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('featured','status')),
  selected_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, cycle)
);
